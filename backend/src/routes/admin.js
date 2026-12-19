const { Router } = require('express');
const prisma = require('../lib/prisma');
const { authRequired, adminRequired } = require('../middleware/auth');

const router = Router();
router.use(authRequired, adminRequired);

router.get('/stats', async (req, res, next) => {
  try {
    const [users, tracks, playlists, favorites, history] = await Promise.all([
      prisma.user.count(),
      prisma.track.count(),
      prisma.playlist.count(),
      prisma.favorite.count(),
      prisma.playHistory.count(),
    ]);
    res.json({ data: { users, tracks, playlists, favorites, history } });
  } catch (err) {
    next(err);
  }
});

router.get('/users', async (req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        email: true,
        username: true,
        role: true,
        createdAt: true,
        _count: { select: { playlists: true, favorites: true, history: true } },
      },
    });
    res.json({ data: users });
  } catch (err) {
    next(err);
  }
});

router.patch('/users/:id/role', async (req, res, next) => {
  try {
    const { role } = req.body;
    if (!['USER', 'ADMIN'].includes(role)) {
      return res.status(400).json({ error: 'Role must be USER or ADMIN' });
    }
    if (req.params.id === req.user.id && role !== 'ADMIN') {
      return res.status(400).json({ error: 'You cannot demote yourself' });
    }

    const updated = await prisma.user.update({
      where: { id: req.params.id },
      data: { role },
      select: { id: true, email: true, username: true, role: true },
    });
    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});

router.delete('/users/:id', async (req, res, next) => {
  try {
    if (req.params.id === req.user.id) {
      return res.status(400).json({ error: 'You cannot delete yourself' });
    }
    await prisma.user.delete({ where: { id: req.params.id } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;