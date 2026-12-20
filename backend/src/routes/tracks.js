const { Router } = require('express');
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

const router = Router();

// GET /api/tracks/youtube/trending?region=US&limit=25
router.get('/youtube/trending', async (req, res, next) => {
  try {
    const region = String(req.query.region || 'US').toUpperCase();
    const limit = Math.min(Number(req.query.limit) || 25, 50);
    const data = await getTrendingMusic(region, limit);
    res.json({ data });
  } catch (err) {
    next(err);
  }
});

// GET /api/tracks/youtube/related?videoId=...&q=...&artist=...&limit=15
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

    res.json({ data });
  } catch (err) {
    next(err);
  }
});

// GET /api/tracks/youtube/search?q=bruno+mars
router.get('/youtube/search', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    const limit = Math.min(Number(req.query.limit) || 10, 25);
    if (!q) return res.json({ data: [] });

    const data = await searchYouTube(q, limit);
    res.json({ data });
  } catch (err) {
    next(err);
  }
});

// GET /api/tracks/search?q=lofi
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

// GET /api/tracks/trending
router.get('/trending', async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 20, 50);
    const raw = await getTrendingTracks(limit);
    res.json({ data: raw.map(normalizeTrack) });
  } catch (err) {
    next(err);
  }
});

// GET /api/tracks/:audiusId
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