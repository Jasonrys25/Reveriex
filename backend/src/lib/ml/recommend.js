const prisma = require('../prisma');
const { DIM, buildEmbedding, cosine } = require('./embedding');

const REC_TTL_MS = 15 * 60 * 1000;
const NEIGHBOR_MAX_AGE_MS = 30 * 60 * 1000;

function normalizeVec(vec) {
  let norm = 0;
  for (let i = 0; i < vec.length; i += 1) norm += vec[i] * vec[i];
  norm = Math.sqrt(norm) || 1;
  for (let i = 0; i < vec.length; i += 1) vec[i] /= norm;
  return vec;
}

function truncate(str, len = 22) {
  const s = String(str || '').trim();
  if (s.length <= len) return s;
  return `${s.slice(0, len - 1)}…`;
}

// Compute embeddings for tracks that don't have one yet
async function syncTrackEmbeddings({ limit = 150 } = {}) {
  const missing = await prisma.track.findMany({
    where: { embedding: { is: null } },
    take: limit,
    orderBy: { createdAt: 'desc' },
    select: { id: true, title: true, artist: true },
  });

  if (!missing.length) return 0;

  const rows = missing.map((t) => {
    const { vector, mood } = buildEmbedding(t.title, t.artist);
    return { trackId: t.id, vector, mood };
  });

  try {
    await prisma.trackEmbedding.createMany({
      data: rows,
      skipDuplicates: true,
    });
  } catch (err) {
    console.warn('syncTrackEmbeddings error:', err.message);
    return 0;
  }

  return rows.length;
}

// Build item-to-item co-occurrence neighbors from real user interactions
async function rebuildNeighborsIfStale({
  force = false,
  maxAgeMs = NEIGHBOR_MAX_AGE_MS,
} = {}) {
  if (!force) {
    const latest = await prisma.trackNeighbor.findFirst({
      orderBy: { updatedAt: 'desc' },
      select: { updatedAt: true },
    });
    if (latest && Date.now() - new Date(latest.updatedAt).getTime() < maxAgeMs) {
      return { skipped: true };
    }
  }

  const [favorites, history, playlistItems] = await Promise.all([
    prisma.favorite.findMany({
      orderBy: { createdAt: 'desc' },
      take: 1500,
      select: { userId: true, trackId: true },
    }),
    prisma.playHistory.findMany({
      orderBy: { playedAt: 'desc' },
      take: 1500,
      select: { userId: true, trackId: true },
    }),
    prisma.playlistTrack.findMany({
      orderBy: { addedAt: 'desc' },
      take: 1000,
      select: {
        trackId: true,
        playlist: { select: { userId: true } },
      },
    }),
  ]);

  const userMap = new Map(); // userId -> Map(trackId -> weight)

  function addInteraction(userId, trackId, weight) {
    if (!userId || !trackId) return;
    let m = userMap.get(userId);
    if (!m) {
      m = new Map();
      userMap.set(userId, m);
    }
    m.set(trackId, (m.get(trackId) || 0) + weight);
  }

  for (const f of favorites) addInteraction(f.userId, f.trackId, 2);
  for (const h of history) addInteraction(h.userId, h.trackId, 1);
  for (const p of playlistItems) {
    addInteraction(p.playlist?.userId, p.trackId, 1.5);
  }

  const pairCounts = new Map(); // "a|b" -> count
  const popCounts = new Map(); // trackId -> unique user count

  for (const m of userMap.values()) {
    const entries = [...m.entries()]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 45);

    for (const [trackId] of entries) {
      popCounts.set(trackId, (popCounts.get(trackId) || 0) + 1);
    }

    for (let i = 0; i < entries.length; i += 1) {
      for (let j = i + 1; j < entries.length; j += 1) {
        const a = entries[i][0];
        const b = entries[j][0];
        if (a === b) continue;
        const [x, y] = a < b ? [a, b] : [b, a];
        const key = `${x}|${y}`;
        pairCounts.set(key, (pairCounts.get(key) || 0) + 1);
      }
    }
  }

  const topMap = new Map(); // trackId -> [{ neighborId, score }]

  function pushNeighbor(trackId, neighborId, score) {
    let list = topMap.get(trackId);
    if (!list) {
      list = [];
      topMap.set(trackId, list);
    }
    list.push({ neighborId, score });
  }

  for (const [key, count] of pairCounts.entries()) {
    const [a, b] = key.split('|');
    const pa = popCounts.get(a) || 1;
    const pb = popCounts.get(b) || 1;
    const score = count / Math.sqrt(pa * pb);
    pushNeighbor(a, b, score);
    pushNeighbor(b, a, score);
  }

  const neighborRows = [];
  for (const [trackId, list] of topMap.entries()) {
    list.sort((a, b) => b.score - a.score);
    for (const item of list.slice(0, 18)) {
      neighborRows.push({
        trackId,
        neighborId: item.neighborId,
        score: Number(item.score.toFixed(4)),
      });
    }
  }

  if (neighborRows.length) {
    await prisma.$transaction([
      prisma.trackNeighbor.deleteMany({}),
      prisma.trackNeighbor.createMany({
        data: neighborRows,
        skipDuplicates: true,
      }),
    ]);
  } else {
    await prisma.trackNeighbor.deleteMany({});
  }

  return { neighbors: neighborRows.length };
}

function mapTrackForClient(t, reason = '') {
  const audiusId = String(t.audiusId);
  const source =
    t.source || (audiusId.startsWith('youtube:') ? 'youtube' : 'audius');
  const youtubeId =
    t.youtubeId ||
    (audiusId.startsWith('youtube:') ? audiusId.replace(/^youtube:/, '') : null);

  return {
    audiusId,
    source,
    youtubeId: youtubeId || null,
    title: t.title,
    artist: t.artist,
    duration: t.duration || 0,
    artworkUrl:
      t.artworkUrl ||
      (youtubeId ? `https://i.ytimg.com/vi/${youtubeId}/hqdefault.jpg` : null),
    streamUrl: t.streamUrl || null,
    reason: reason || '',
  };
}

async function getRecommendationsForUser(
  userId,
  { limit = 16, refresh = false, extraSeedAudiusIds = [] } = {}
) {
  // 1. Return cached recommendations if fresh
  if (!refresh) {
    const cached = await prisma.userRecommendation.findUnique({
      where: { userId },
    });

    if (cached && cached.payload && Array.isArray(cached.payload.tracks)) {
      const age = Date.now() - new Date(cached.updatedAt).getTime();
      if (age < REC_TTL_MS && cached.payload.tracks.length > 0) {
        return cached.payload;
      }
    }
  }

  // 2. Keep embeddings + co-occurrence fresh
  await syncTrackEmbeddings({ limit: 150 }).catch(() => {});
  await rebuildNeighborsIfStale().catch(() => {});

  // 3. Gather user's taste signals
  const extraIds = (extraSeedAudiusIds || []).filter(Boolean);

  const [favorites, history, playlistItems, extraTracks] = await Promise.all([
    prisma.favorite.findMany({
      where: { userId },
      include: { track: { include: { embedding: true } } },
      orderBy: { createdAt: 'desc' },
      take: 30,
    }),
    prisma.playHistory.findMany({
      where: { userId },
      include: { track: { include: { embedding: true } } },
      orderBy: { playedAt: 'desc' },
      take: 60,
    }),
    prisma.playlistTrack.findMany({
      where: { playlist: { userId } },
      include: { track: { include: { embedding: true } } },
      orderBy: { addedAt: 'desc' },
      take: 30,
    }),
    extraIds.length
      ? prisma.track.findMany({
          where: { audiusId: { in: extraIds } },
          include: { embedding: true },
          take: 25,
        })
      : Promise.resolve([]),
  ]);

  const signalMap = new Map(); // trackId -> { weight, track }

  function addSignal(track, weight) {
    if (!track || !track.embedding || !Array.isArray(track.embedding.vector)) {
      return;
    }
    const prev = signalMap.get(track.id);
    if (prev) prev.weight += weight;
    else signalMap.set(track.id, { weight, track });
  }

  favorites.forEach((f) => addSignal(f.track, 2.2));
  playlistItems.forEach((p) => addSignal(p.track, 1.4));
  history.forEach((h, i) => addSignal(h.track, Math.pow(0.97, i)));
  extraTracks.forEach((t) => addSignal(t, 1.6));

  if (signalMap.size === 0) {
    return {
      tracks: [],
      mood: null,
      seed: null,
      reason: 'not-enough-data',
      generatedAt: new Date().toISOString(),
    };
  }

  // 4. User taste vector + top mood + top artist
  const userVec = new Array(DIM).fill(0);
  const moodWeights = new Map();
  const artistWeights = new Map();

  for (const { weight, track } of signalMap.values()) {
    const vec = track.embedding.vector;
    for (let i = 0; i < DIM; i += 1) {
      userVec[i] += (vec[i] || 0) * weight;
    }
    if (track.embedding.mood) {
      moodWeights.set(
        track.embedding.mood,
        (moodWeights.get(track.embedding.mood) || 0) + weight
      );
    }
    if (track.artist) {
      artistWeights.set(
        track.artist,
        (artistWeights.get(track.artist) || 0) + weight
      );
    }
  }
  normalizeVec(userVec);

  let topMood = null;
  let topMoodWeight = 0;
  for (const [m, w] of moodWeights.entries()) {
    if (w > topMoodWeight) {
      topMoodWeight = w;
      topMood = m;
    }
  }

  let topArtist = null;
  let topArtistWeight = 0;
  for (const [a, w] of artistWeights.entries()) {
    if (w > topArtistWeight) {
      topArtistWeight = w;
      topArtist = a;
    }
  }

  // 5. Top seed tracks + their co-occurrence neighbors
  const topSeeds = [...signalMap.entries()]
    .sort((a, b) => b[1].weight - a[1].weight)
    .slice(0, 6)
    .map(([id, v]) => ({ id, weight: v.weight, track: v.track }));

  const seedTrack = topSeeds[0]?.track || null;
  const seedIds = topSeeds.map((s) => s.id);
  const seedWeightMap = new Map(topSeeds.map((s) => [s.id, s.weight]));

  const neighborRows = seedIds.length
    ? await prisma.trackNeighbor.findMany({
        where: { trackId: { in: seedIds } },
      })
    : [];

  const neighborScoreMap = new Map();
  for (const row of neighborRows) {
    const w = seedWeightMap.get(row.trackId) || 1;
    neighborScoreMap.set(
      row.neighborId,
      (neighborScoreMap.get(row.neighborId) || 0) + row.score * w
    );
  }

  let maxNeighbor = 1;
  for (const v of neighborScoreMap.values()) {
    if (v > maxNeighbor) maxNeighbor = v;
  }

  // 6. Global popularity (play counts)
  const popRows = await prisma.playHistory.groupBy({
    by: ['trackId'],
    _count: { trackId: true },
    take: 1000,
  });

  const popMap = new Map();
  for (const r of popRows) {
    popMap.set(r.trackId, r._count.trackId);
  }
  let maxPop = 1;
  for (const v of popMap.values()) if (v > maxPop) maxPop = v;

  // 7. Candidate pool
  const excludedIds = new Set();

  // Exclude recent plays (last 15 unique) and favorites so recommendations feel fresh
  const recentIds = [];
  for (const h of history) {
    if (h.trackId && !recentIds.includes(h.trackId)) {
      recentIds.push(h.trackId);
      if (recentIds.length >= 15) break;
    }
  }
  recentIds.forEach((id) => excludedIds.add(id));
  favorites.forEach((f) => excludedIds.add(f.trackId));
  playlistItems.slice(0, 15).forEach((p) => excludedIds.add(p.trackId));

  const pool = await prisma.track.findMany({
    where: { embedding: { isNot: null } },
    include: { embedding: true },
    orderBy: { createdAt: 'desc' },
    take: 700,
  });

  const neighborTrackIds = [...neighborScoreMap.keys()].filter(Boolean);
  const neighborTracks = neighborTrackIds.length
    ? await prisma.track.findMany({
        where: { id: { in: neighborTrackIds } },
        include: { embedding: true },
      })
    : [];

  const merged = new Map();
  for (const t of [...pool, ...neighborTracks]) {
    if (t && t.embedding) merged.set(t.id, t);
  }

  if (merged.size === 0) {
    return {
      tracks: [],
      mood: topMood,
      seed: seedTrack
        ? {
            title: seedTrack.title,
            artist: seedTrack.artist,
            audiusId: seedTrack.audiusId,
          }
        : null,
      reason: 'no-catalog',
      generatedAt: new Date().toISOString(),
    };
  }

  // 8. Score candidates
  const scored = [];
  for (const t of merged.values()) {
    const vec = t.embedding.vector;
    if (!Array.isArray(vec)) continue;

    const contentScore = Math.max(0, cosine(userVec, vec));
    const coScore = (neighborScoreMap.get(t.id) || 0) / maxNeighbor;
    const popScore = (popMap.get(t.id) || 0) / maxPop;
    const moodBonus =
      topMood && t.embedding.mood === topMood ? 0.08 : 0;

    const score =
      0.55 * contentScore +
      0.35 * coScore +
      0.10 * popScore +
      moodBonus;

    let reason = 'Recommended for you';
    if (coScore > 0.25 && seedTrack) {
      reason = `Fans of ${truncate(seedTrack.artist, 18)} also spin`;
    } else if (contentScore > 0.28 && topArtist) {
      reason = `More like ${truncate(topArtist, 18)}`;
    } else if (topMood && t.embedding.mood === topMood) {
      reason = `Matches your ${topMood} vibe`;
    }

    scored.push({
      track: t,
      score,
      reason,
      excluded: excludedIds.has(t.id),
    });
  }

  scored.sort((a, b) => b.score - a.score);

  // Prefer fresh tracks, then fall back if not enough
  const fresh = scored.filter((s) => !s.excluded);
  const rest = scored.filter((s) => s.excluded);
  const ordered = [...fresh, ...rest];

  const picked = [];
  const artistCount = new Map();

  for (const item of ordered) {
    if (picked.length >= limit) break;
    const artist = item.track.artist || '';
    const count = artistCount.get(artist) || 0;
    if (count >= 2) continue; // diversify artists
    artistCount.set(artist, count + 1);
    picked.push(item);
  }

  const tracks = picked.map((p) => mapTrackForClient(p.track, p.reason));

  const payload = {
    tracks,
    mood: topMood,
    topArtist,
    seed: seedTrack
      ? {
          title: seedTrack.title,
          artist: seedTrack.artist,
          audiusId: seedTrack.audiusId,
        }
      : null,
    generatedAt: new Date().toISOString(),
  };

  await prisma.userRecommendation
    .upsert({
      where: { userId },
      create: { userId, payload },
      update: { payload },
    })
    .catch(() => {});

  return payload;
}

async function rebuildML({ force = true } = {}) {
  const embedded = await syncTrackEmbeddings({ limit: 500 });
  const neighbors = await rebuildNeighborsIfStale({ force });
  await prisma.userRecommendation.deleteMany({}).catch(() => {});
  return { embedded, neighbors };
}

module.exports = {
  syncTrackEmbeddings,
  rebuildNeighborsIfStale,
  getRecommendationsForUser,
  rebuildML,
};