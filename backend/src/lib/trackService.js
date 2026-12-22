const prisma = require('./prisma');

function cleanUrl(val) {
  if (!val) return null;
  const s = String(val).trim();
  if (!s) return null;
  if (s.startsWith('http://') || s.startsWith('https://') || s.startsWith('/')) {
    return s;
  }
  return null;
}

function normalizeInput(raw) {
  const audiusId =
    raw.audiusId || (raw.youtubeId ? `youtube:${raw.youtubeId}` : null);

  if (!audiusId) {
    const err = new Error('Missing audiusId/youtubeId');
    err.status = 400;
    throw err;
  }

  const idStr = String(audiusId);
  const source =
    raw.source || (idStr.startsWith('youtube:') ? 'youtube' : 'audius');

  const youtubeId =
    raw.youtubeId ||
    (source === 'youtube' ? idStr.replace(/^youtube:/, '') : null);

  return {
    audiusId: idStr,
    source,
    youtubeId: youtubeId ? String(youtubeId) : null,
    title: String(raw.title || 'Untitled').trim() || 'Untitled',
    artist: String(raw.artist || 'Unknown Artist').trim() || 'Unknown Artist',
    duration: Math.max(0, Math.floor(Number(raw.duration) || 0)),
    artworkUrl: cleanUrl(raw.artworkUrl),
    streamUrl: cleanUrl(raw.streamUrl),
  };
}

async function ensureTrack(input) {
  const data = normalizeInput(input || {});
  const { audiusId, ...payload } = data;

  return prisma.track.upsert({
    where: { audiusId },
    update: payload,
    create: { audiusId, ...payload },
  });
}

async function ensureTracksBatch(tracks = []) {
  if (!Array.isArray(tracks) || !tracks.length) return;
  const rows = [];
  const seen = new Set();

  for (const raw of tracks) {
    if (!raw) continue;
    try {
      const d = normalizeInput(raw);
      if (seen.has(d.audiusId)) continue;
      seen.add(d.audiusId);
      rows.push(d);
    } catch (_) {}
  }

  if (!rows.length) return;

  try {
    await prisma.track.createMany({
      data: rows,
      skipDuplicates: true,
    });
  } catch (err) {
    console.warn('ensureTracksBatch:', err.message);
  }
}

module.exports = { ensureTrack, ensureTracksBatch };