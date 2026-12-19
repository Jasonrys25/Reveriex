const { Router } = require('express');
const prisma = require('../lib/prisma');
const { authRequired } = require('../middleware/auth');
const { ensureTrack } = require('../lib/trackService');

const router = Router();
router.use(authRequired);

router.get('/', async (req, res, next) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 50, 100);
    const history = await prisma.playHistory.findMany({
      where: { userId: req.user.id },
      include: { track: true },
      orderBy: { playedAt: 'desc' },
      take: limit,
    });
    res.json({ data: history });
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
      return res.status(400).json({ error: 'Invalid track payload', details: err.issues || err.message });
    }

    const entry = await prisma.playHistory.create({
      data: { userId: req.user.id, trackId: track.id },
      include: { track: true },
    });

    res.status(201).json({ data: entry });
  } catch (err) {
    next(err);
  }
});

module.exports = router;