const { Router } = require('express');
const prisma = require('../lib/prisma');
const { authRequired } = require('../middleware/auth');
const { ensureTrack } = require('../lib/trackService');

const router = Router();
router.use(authRequired);

router.get('/', async (req, res, next) => {
  try {
    const favorites = await prisma.favorite.findMany({
      where: { userId: req.user.id },
      include: { track: true },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ data: favorites });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    let track;
    try {
      track = await ensureTrack(req.body);
    } catch (err) {
      return res.status(400).json({
        error: err.message || 'Invalid track payload',
      });
    }

    const favorite = await prisma.favorite.upsert({
      where: {
        userId_trackId: { userId: req.user.id, trackId: track.id },
      },
      update: {},
      create: { userId: req.user.id, trackId: track.id },
      include: { track: true },
    });

    res.status(201).json({ data: favorite });
  } catch (err) {
    next(err);
  }
});

router.delete('/:audiusId', async (req, res, next) => {
  try {
    const audiusId = decodeURIComponent(req.params.audiusId);
    const track = await prisma.track.findUnique({
      where: { audiusId },
    });

    if (!track) return res.json({ ok: true });

    await prisma.favorite.deleteMany({
      where: { userId: req.user.id, trackId: track.id },
    });

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;