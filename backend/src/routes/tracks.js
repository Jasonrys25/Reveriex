const { Router } = require('express');
const prisma = require('../lib/prisma');
const { authRequired } = require('../middleware/auth');
const {
  searchTracks,
  getTrendingTracks,
  getTrackById,
  normalizeTrack,
} = require('../lib/audius');
const {
  searchYouTube,
  getTrendingMusic,
  getRelatedTracks,
} = require('../lib/youtube');
const { ensureTracksBatch } = require('../lib/trackService');

const router = Router();

function mapDbTrack(t) {
  if (!t) return null;
  const audiusId = String(t.audiusId || '');
  const source =
    t.source || (audiusId.startsWith('youtube:') ? 'youtube' : 'audius');
  const youtubeId =
    t.youtubeId ||
    (audiusId.startsWith('youtube:')
      ? audiusId.replace(/^youtube:/, '')
      : null);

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
    reason: 'From people you follow',
  };
}

router.get('/youtube/trending', async (req, res, next) => {
  try {
    const region = String(req.query.region || 'PH').toUpperCase();
    const limit = Math.min(Number(req.query.limit) || 30, 50);
    const data = await getTrendingMusic(region, limit);
    await ensureTracksBatch(data);
    res.json({ data });
  } catch (err) {
    next(err);
  }
});

router.get('/youtube/related', async (req, res, next) => {
  try {
    const { videoId = '', q = '', artist = '' } = req.query;
    const limit = Math.min(Number(req.query.limit) || 15, 25);

    const data = await getRelatedTracks({
      videoId: String(videoId),
      query: String(q),
      artist: String(artist),
      limit,
    });

    await ensureTracksBatch(data);
    res.json({ data });
  } catch (err) {
    next(err);
  }
});

router.get('/youtube/search', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    const limit = Math.min(Number(req.query.limit) || 10, 25);
    if (!q) return res.json({ data: [] });

    const data = await searchYouTube(q, limit);
    await ensureTracksBatch(data);
    res.json({ data });
  } catch (err) {
    next(err);
  }
});

router.get('/search', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    const limit = Math.min(Number(req.query.limit) || 10, 50);
    if (!q) return res.json({ data: [] });

    const raw = await searchTracks(q, limit);
    res.json({ data: raw.map(normalizeTrack) });
  } catch (err) {
    next(err);
  }
});

router.get('/trending', async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 20, 50);
    const raw = await getTrendingTracks(limit);
    res.json({ data: raw.map(normalizeTrack) });
  } catch (err) {
    next(err);
  }
});

// Tracks from people the current user follows (public playlists, favorites, history)
router.get('/following', authRequired, async (req, res, next) => {
  try {
    const follows = await prisma.follow.findMany({
      where: { followerId: req.user.id },
      select: { followingId: true },
      take: 100,
    });
    const followingIds = follows.map((f) => f.followingId);

    if (!followingIds.length) {
      return res.json({ data: [] });
    }

    const [playlistItems, favorites, history] = await Promise.all([
      prisma.playlistTrack.findMany({
        where: {
          playlist: {
            userId: { in: followingIds },
            isPublic: true,
          },
        },
        orderBy: { addedAt: 'desc' },
        take: 80,
        include: { track: true },
      }),
      prisma.favorite.findMany({
        where: { userId: { in: followingIds } },
        orderBy: { createdAt: 'desc' },
        take: 80,
        include: { track: true },
      }),
      prisma.playHistory.findMany({
        where: { userId: { in: followingIds } },
        orderBy: { playedAt: 'desc' },
        take: 80,
        include: { track: true },
      }),
    ]);

    const seen = new Set();
    const out = [];

    function pushTrack(track) {
      const mapped = mapDbTrack(track);
      if (!mapped || seen.has(mapped.audiusId)) return;
      seen.add(mapped.audiusId);
      out.push(mapped);
    }

    playlistItems.forEach((p) => pushTrack(p.track));
    favorites.forEach((f) => pushTrack(f.track));
    history.forEach((h) => pushTrack(h.track));

    res.json({ data: out.slice(0, 30) });
  } catch (err) {
    next(err);
  }
});

router.get('/:audiusId', async (req, res, next) => {
  try {
    const raw = await getTrackById(req.params.audiusId);
    if (!raw) return res.status(404).json({ error: 'Track not found' });
    res.json({ data: normalizeTrack(raw) });
  } catch (err) {
    next(err);
  }
});

module.exports = router;