const { Router } = require('express');
const axios = require('axios');
const prisma = require('../lib/prisma');
const { authRequired } = require('../middleware/auth');
const { ensureTrack, ensureTracksBatch } = require('../lib/trackService');
const { getRelatedTracks } = require('../lib/youtube');
const feedCache = require('../lib/feedCache');
const { getRecommendationsForUser } = require('../lib/ml/recommend');

const router = Router();
router.use(authRequired);

const YT_API = 'https://www.googleapis.com/youtube/v3';

const MAX_PLAYLISTS = 4;
const MAX_ITEMS_PER_PLAYLIST = 15;

const MUSIC_KEYWORDS = [
  'official',
  'music',
  'lyric',
  'lyrics',
  'audio',
  'remix',
  'mix',
  'mv',
  'vevo',
  'topic',
  'ft.',
  'ft ',
  'feat',
  'song',
  'album',
  'opm',
  'rap',
  'battle',
  'hip hop',
  'hip-hop',
  'rnb',
  'pop',
  'rock',
  'love song',
  'cover',
  'performance',
  'live',
  'karaoke',
  'instrumental',
  'beat',
  'bass',
];

const NON_MUSIC_KEYWORDS = [
  'gameplay',
  'funny',
  'prank',
  'vlog',
  'reaction',
  'tifu',
  'reddit',
  'podcast',
  'news',
  'tutorial',
  'unboxing',
  'challenge',
  'meme',
  'shorts',
];

function parseISODuration(iso) {
  const m = (iso || '').match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return 0;
  const [, h, min, s] = m;
  return parseInt(h || 0) * 3600 + parseInt(min || 0) * 60 + parseInt(s || 0);
}

function cleanArtist(name = '') {
  return (
    String(name)
      .replace(/\s*-\s*Topic$/i, '')
      .replace(/VEVO$/i, '')
      .trim() || 'Unknown Artist'
  );
}

function cleanPlaylistTitle(ytp) {
  if (ytp.id && String(ytp.id).startsWith('LL')) {
    return 'YouTube Liked Music';
  }
  const raw = String(ytp.snippet?.title || 'YouTube Playlist').trim();
  return (raw || 'YouTube Playlist').slice(0, 90);
}

function isMusicVideo(v) {
  const sn = v.snippet || {};
  const cat = String(sn.categoryId || '');
  const title = String(sn.title || '').toLowerCase();
  const channel = String(sn.channelTitle || '').toLowerCase();
  const dur = parseISODuration(v.contentDetails?.duration || 'PT0S');

  // Exclude Shorts / very short clips
  if (dur > 0 && dur < 65) return false;

  // Official YouTube Music category
  if (cat === '10') return true;

  // Label / auto-generated music channels
  if (
    channel.includes('vevo') ||
    channel.endsWith('- topic') ||
    channel.includes('topic')
  ) {
    return true;
  }

  // Explicit non-music / meme signals
  if (NON_MUSIC_KEYWORDS.some((b) => title.includes(b))) {
    return false;
  }

  // Music keywords in title or channel
  if (MUSIC_KEYWORDS.some((k) => title.includes(k) || channel.includes(k))) {
    return true;
  }

  return false;
}

function normalizeVideoItem(v) {
  const vid = v.id;
  const sn = v.snippet || {};
  const thumbs = sn.thumbnails || {};

  return {
    audiusId: `youtube:${vid}`,
    source: 'youtube',
    youtubeId: vid,
    title: sn.title || 'Untitled',
    artist: cleanArtist(sn.channelTitle || 'Unknown Artist'),
    duration: parseISODuration(v.contentDetails?.duration || 'PT0S'),
    artworkUrl:
      thumbs.high?.url ||
      thumbs.medium?.url ||
      thumbs.default?.url ||
      `https://i.ytimg.com/vi/${vid}/hqdefault.jpg`,
    streamUrl: null,
  };
}

function mapDbTrack(t) {
  if (!t) return null;
  const audiusId = String(t.audiusId || '');
  return {
    audiusId: t.audiusId,
    source: t.source || (audiusId.startsWith('youtube:') ? 'youtube' : 'audius'),
    youtubeId:
      t.youtubeId ||
      (audiusId.startsWith('youtube:')
        ? audiusId.replace(/^youtube:/, '')
        : null),
    title: t.title,
    artist: t.artist,
    duration: t.duration || 0,
    artworkUrl: t.artworkUrl || null,
    streamUrl: t.streamUrl || null,
  };
}

async function verifyGoogleToken(accessToken) {
  const [ti, ui] = await Promise.all([
    axios.get('https://oauth2.googleapis.com/tokeninfo', {
      params: { access_token: accessToken },
      timeout: 8000,
    }),
    axios.get('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${accessToken}` },
      timeout: 8000,
    }),
  ]);

  const tokenInfo = ti.data;
  const info = ui.data;

  const expectedAud = process.env.GOOGLE_CLIENT_ID;
  if (expectedAud && tokenInfo.aud && tokenInfo.aud !== expectedAud) {
    const err = new Error('Google token audience mismatch');
    err.status = 401;
    throw err;
  }

  return { tokenInfo, info };
}

router.post('/connect', async (req, res, next) => {
  try {
    const accessToken = String(req.body?.accessToken || '').trim();
    const expiresIn = Number(req.body?.expiresIn) || 3600;

    if (!accessToken) {
      return res.status(400).json({ error: 'Missing Google access token' });
    }

    let info;
    try {
      const verified = await verifyGoogleToken(accessToken);
      info = verified.info;
    } catch (err) {
      return res
        .status(err.status || 401)
        .json({ error: err.message || 'Invalid Google token' });
    }

    await prisma.user.update({
      where: { id: req.user.id },
      data: {
        googleAccessToken: accessToken,
        googleTokenExpiresAt: new Date(Date.now() + expiresIn * 1000),
        ...(info.sub ? { googleId: info.sub } : {}),
      },
    });

    feedCache.remove(req.user.id);

    res.json({ ok: true, youtubeConnected: true });
  } catch (err) {
    next(err);
  }
});

router.get('/personalized', async (req, res, next) => {
  try {
    const refresh = req.query.refresh === '1';
    if (!refresh) {
      const cached = feedCache.get(req.user.id);
      if (cached) return res.json({ data: cached });
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: req.user.id },
    });
    if (!dbUser) return res.status(404).json({ error: 'User not found' });

    const tokenValid = !!(
      dbUser.googleAccessToken &&
      dbUser.googleTokenExpiresAt &&
      new Date(dbUser.googleTokenExpiresAt) > new Date()
    );

    let ytLiked = [];
    let youtubeError = '';

    if (tokenValid) {
      try {
        const { data } = await axios.get(`${YT_API}/videos`, {
          params: {
            part: 'snippet,contentDetails,status',
            myRating: 'like',
            maxResults: 50,
          },
          headers: { Authorization: `Bearer ${dbUser.googleAccessToken}` },
          timeout: 8000,
        });

        const embeddable = (data.items || []).filter(
          (v) => v.status?.embeddable !== false
        );
        const musicLiked = embeddable.filter(isMusicVideo);
        const chosen = musicLiked.length ? musicLiked : embeddable;

        ytLiked = chosen.slice(0, 25).map(normalizeVideoItem);

        if (ytLiked.length) {
          await ensureTracksBatch(ytLiked);
        }
      } catch (err) {
        youtubeError =
          err?.response?.data?.error?.message ||
          'Could not fetch YouTube liked videos';
      }
    }

    const [favorites, history] = await Promise.all([
      prisma.favorite.findMany({
        where: { userId: dbUser.id },
        include: { track: true },
        orderBy: { createdAt: 'desc' },
        take: 20,
      }),
      prisma.playHistory.findMany({
        where: { userId: dbUser.id },
        include: { track: true },
        orderBy: { playedAt: 'desc' },
        take: 40,
      }),
    ]);

    const favoriteTracks = favorites
      .map((f) => mapDbTrack(f.track))
      .filter(Boolean);

    const seenHist = new Set();
    const recentlyPlayed = [];
    for (const h of history) {
      const t = mapDbTrack(h.track);
      if (!t || seenHist.has(t.audiusId)) continue;
      seenHist.add(t.audiusId);
      recentlyPlayed.push(t);
      if (recentlyPlayed.length >= 12) break;
    }

    const seenLiked = new Set();
    const likedCombined = [];
    for (const t of [...ytLiked, ...favoriteTracks]) {
      if (!t || seenLiked.has(t.audiusId)) continue;
      seenLiked.add(t.audiusId);
      likedCombined.push(t);
    }
    const likedPreview = likedCombined.slice(0, 16);

    // Prefer a music YouTube like, then favorite, then recently played
    let seed = ytLiked[0] || favoriteTracks[0] || recentlyPlayed[0] || null;

    if (!seed) {
      const plTrack = await prisma.playlistTrack.findFirst({
        where: { playlist: { userId: dbUser.id } },
        orderBy: { addedAt: 'desc' },
        include: { track: true },
      });
      if (plTrack?.track) seed = mapDbTrack(plTrack.track);
    }

    let recommendations = [];
    let becauseSeed = null;
    let youtubeRecommended = [];

    // Actual YouTube video recommendations seeded from your music/YouTube activity
    const recSeed = ytLiked[0] || favoriteTracks[0] || recentlyPlayed[0] || seed;
    if (recSeed) {
      try {
        const related = await getRelatedTracks({
          videoId: recSeed.youtubeId || '',
          query: recSeed.title || '',
          artist: recSeed.artist || '',
          limit: 18,
        });

        const exclude = new Set([
          ...ytLiked.map((t) => t.audiusId),
          ...favoriteTracks.map((t) => t.audiusId),
          ...recentlyPlayed.map((t) => t.audiusId),
        ]);

        youtubeRecommended = (related || [])
          .filter((t) => t && !exclude.has(t.audiusId))
          .slice(0, 14);

        if (youtubeRecommended.length) {
          await ensureTracksBatch(youtubeRecommended);
        }
      } catch (_) {}
    }

    if (seed && !refresh) {
      becauseSeed = seed;
      try {
        const related = await getRelatedTracks({
          videoId: seed.youtubeId || '',
          query: seed.title || '',
          artist: seed.artist || '',
          limit: 14,
        });

        const exclude = new Set(likedCombined.map((t) => t.audiusId));
        recommendations = (related || [])
          .filter((t) => t && !exclude.has(t.audiusId))
          .slice(0, 12);
      } catch (_) {}
    }

    let ml = null;
    try {
      ml = await getRecommendationsForUser(dbUser.id, {
        limit: 14,
        refresh,
        extraSeedAudiusIds: ytLiked.map((t) => t.audiusId),
      });
    } catch (err) {
      console.error('ML recommend failed:', err.message);
    }

    const payload = {
      youtubeConnected: tokenValid,
      youtubeError,
      youtubeLiked: ytLiked.slice(0, 14),
      youtubeRecommended,
      likedCombined: likedPreview,
      recommendations,
      becauseSeed,
      recentlyPlayed,
      ml,
    };

    feedCache.set(dbUser.id, payload);
    res.json({ data: payload });
  } catch (err) {
    next(err);
  }
});

router.post('/import-playlists', async (req, res, next) => {
  try {
    const accessToken = String(req.body?.accessToken || '').trim();
    if (!accessToken) {
      return res.status(400).json({ error: 'Missing Google access token' });
    }

    let info;
    try {
      const verified = await verifyGoogleToken(accessToken);
      info = verified.info;
    } catch (err) {
      return res
        .status(err.status || 401)
        .json({ error: err.message || 'Invalid or expired Google token' });
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: req.user.id },
    });
    if (!dbUser) return res.status(404).json({ error: 'User not found' });

    const sameGoogle =
      dbUser.googleId && dbUser.googleId === String(info.sub || '');
    const sameEmail =
      dbUser.email &&
      dbUser.email.toLowerCase() === String(info.email || '').toLowerCase();

    if (!sameGoogle && !sameEmail) {
      return res.status(403).json({
        error: 'Google account does not match the logged-in user',
      });
    }

    const key = process.env.YOUTUBE_API_KEY;

    const plRes = await axios.get(`${YT_API}/playlists`, {
      params: {
        part: 'snippet',
        mine: 'true',
        maxResults: 12,
        key,
      },
      headers: { Authorization: `Bearer ${accessToken}` },
      timeout: 8000,
    });

    const ytPlaylists = (plRes.data.items || [])
      .filter((p) => p.id !== 'WL')
      .slice(0, MAX_PLAYLISTS);

    if (!ytPlaylists.length) {
      return res.json({
        data: { playlists: [], totalTracks: 0, playlistsFound: 0 },
      });
    }

    const itemsResults = await Promise.all(
      ytPlaylists.map((ytp) =>
        axios
          .get(`${YT_API}/playlistItems`, {
            params: {
              part: 'snippet,contentDetails',
              playlistId: ytp.id,
              maxResults: MAX_ITEMS_PER_PLAYLIST,
              key,
            },
            headers: { Authorization: `Bearer ${accessToken}` },
            timeout: 8000,
          })
          .then((r) => r.data.items || [])
          .catch(() => [])
      )
    );

    const videosResults = await Promise.all(
      itemsResults.map((items) => {
        const ids = items
          .map(
            (it) =>
              it.contentDetails?.videoId || it.snippet?.resourceId?.videoId
          )
          .filter(Boolean)
          .slice(0, 50);

        if (!ids.length) return Promise.resolve([]);

        return axios
          .get(`${YT_API}/videos`, {
            params: {
              part: 'contentDetails,snippet,status',
              id: ids.join(','),
              key,
            },
            timeout: 8000,
          })
          .then((r) => r.data.items || [])
          .catch(() => []);
      })
    );

    const imported = [];
    let totalTracks = 0;

    for (let p = 0; p < ytPlaylists.length; p += 1) {
      const ytp = ytPlaylists[p];
      const items = itemsResults[p] || [];
      const details = videosResults[p] || [];

      const detailMap = Object.fromEntries(details.map((d) => [d.id, d]));
      const itemMap = {};
      for (const it of items) {
        const vid =
          it.contentDetails?.videoId || it.snippet?.resourceId?.videoId;
        if (vid) itemMap[vid] = it.snippet || {};
      }

      const validIds = Object.keys(detailMap).filter(
        (vid) => detailMap[vid]?.status?.embeddable !== false
      );
      if (!validIds.length) continue;

      const title = cleanPlaylistTitle(ytp);

      let playlist = await prisma.playlist.findFirst({
        where: { userId: dbUser.id, name: title },
      });
      const existed = !!playlist;

      if (!playlist) {
        playlist = await prisma.playlist.create({
          data: {
            name: title,
            description: 'Imported from YouTube Music',
            isPublic: false,
            userId: dbUser.id,
          },
        });
      }

      const trackInputs = validIds.map((vid) => {
        const detail = detailMap[vid];
        const sn = itemMap[vid] || {};
        const thumbs = detail.snippet?.thumbnails || sn.thumbnails || {};
        return {
          audiusId: `youtube:${vid}`,
          source: 'youtube',
          youtubeId: vid,
          title: detail.snippet?.title || sn.title || 'Untitled',
          artist: cleanArtist(
            detail.snippet?.channelTitle ||
              sn.videoOwnerChannelTitle ||
              'Unknown Artist'
          ),
          duration: parseISODuration(
            detail.contentDetails?.duration || 'PT0S'
          ),
          artworkUrl:
            thumbs.high?.url ||
            thumbs.medium?.url ||
            thumbs.default?.url ||
            null,
        };
      });

      const trackRecords = (
        await Promise.all(
          trackInputs.map((inp) => ensureTrack(inp).catch(() => null))
        )
      ).filter(Boolean);

      const last = await prisma.playlistTrack.findFirst({
        where: { playlistId: playlist.id },
        orderBy: { position: 'desc' },
      });
      const basePosition = last ? last.position + 1 : 0;

      let added = 0;
      if (trackRecords.length) {
        const createRes = await prisma.playlistTrack.createMany({
          data: trackRecords.map((t, idx) => ({
            playlistId: playlist.id,
            trackId: t.id,
            position: basePosition + idx,
          })),
          skipDuplicates: true,
        });
        added = createRes.count || 0;
      }

      if (!existed && added === 0) {
        await prisma.playlist
          .delete({ where: { id: playlist.id } })
          .catch(() => {});
        continue;
      }

      imported.push({ id: playlist.id, name: playlist.name, added });
      totalTracks += added;
    }

    feedCache.remove(dbUser.id);

    res.json({
      data: {
        playlists: imported,
        totalTracks,
        playlistsFound: ytPlaylists.length,
      },
    });
  } catch (err) {
    if (err?.response?.status === 401 || err?.response?.status === 403) {
      return res.status(401).json({
        error: 'Google token invalid or missing YouTube permission',
      });
    }
    next(err);
  }
});

module.exports = router;