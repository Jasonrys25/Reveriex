const { Router } = require('express');
const { z } = require('zod');
const prisma = require('../lib/prisma');
const { authRequired } = require('../middleware/auth');

const router = Router();
router.use(authRequired);

function publicUser(u, extra = {}) {
  return {
    id: u.id,
    username: u.username,
    avatarUrl: u.avatarUrl || null,
    bio: u.bio || '',
    createdAt: u.createdAt,
    ...extra,
  };
}

// Search users
router.get('/search', async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();

    const users = await prisma.user.findMany({
      where: q
        ? { username: { contains: q, mode: 'insensitive' } }
        : { id: { not: req.user.id } },
      take: 30,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        username: true,
        avatarUrl: true,
        bio: true,
        createdAt: true,
      },
    });

    const ids = users.map((u) => u.id);
    const follows = await prisma.follow.findMany({
      where: { followerId: req.user.id, followingId: { in: ids } },
      select: { followingId: true },
    });
    const followedSet = new Set(follows.map((f) => f.followingId));

    res.json({
      data: users.map((u) =>
        publicUser(u, {
          isFollowing: followedSet.has(u.id),
          isSelf: u.id === req.user.id,
        })
      ),
    });
  } catch (err) {
    next(err);
  }
});

// Suggestions
router.get('/suggestions', async (req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      where: { id: { not: req.user.id } },
      take: 20,
      orderBy: { followers: { _count: 'desc' } },
      select: {
        id: true,
        username: true,
        avatarUrl: true,
        bio: true,
        createdAt: true,
        _count: { select: { followers: true, following: true } },
      },
    });

    const ids = users.map((u) => u.id);
    const follows = await prisma.follow.findMany({
      where: { followerId: req.user.id, followingId: { in: ids } },
      select: { followingId: true },
    });
    const followedSet = new Set(follows.map((f) => f.followingId));

    res.json({
      data: users.map((u) =>
        publicUser(u, {
          isFollowing: followedSet.has(u.id),
          isSelf: false,
          followersCount: u._count.followers,
          followingCount: u._count.following,
        })
      ),
    });
  } catch (err) {
    next(err);
  }
});

const updateMeSchema = z.object({
  avatarUrl: z.string().max(10000000).nullable().optional(),
  bio: z.string().max(200).nullable().optional(),
});

// Update own profile (avatar / bio)
router.patch('/me', async (req, res, next) => {
  try {
    const parsed = updateMeSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Invalid input',
        details: parsed.error.flatten(),
      });
    }

    const data = {};
    if (parsed.data.avatarUrl !== undefined) {
      data.avatarUrl = parsed.data.avatarUrl ? parsed.data.avatarUrl : null;
    }
    if (parsed.data.bio !== undefined) {
      data.bio = parsed.data.bio ? parsed.data.bio.trim() || null : null;
    }

    const updated = await prisma.user.update({
      where: { id: req.user.id },
      data,
    });

    res.json({
      user: {
        id: updated.id,
        email: updated.email,
        username: updated.username,
        role: updated.role,
        avatarUrl: updated.avatarUrl || null,
        bio: updated.bio || '',
        createdAt: updated.createdAt,
      },
    });
  } catch (err) {
    next(err);
  }
});

// Dedicated avatar endpoint (accepts { avatarUrl } or { image })
router.post('/me/avatar', async (req, res, next) => {
  try {
    const avatarUrl = req.body?.avatarUrl || req.body?.image || null;
    const updated = await prisma.user.update({
      where: { id: req.user.id },
      data: { avatarUrl: avatarUrl ? String(avatarUrl) : null },
    });

    res.json({
      user: {
        id: updated.id,
        email: updated.email,
        username: updated.username,
        role: updated.role,
        avatarUrl: updated.avatarUrl || null,
        bio: updated.bio || '',
        createdAt: updated.createdAt,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:username', async (req, res, next) => {
  try {
    const target = await prisma.user.findUnique({
      where: { username: req.params.username },
    });
    if (!target) return res.status(404).json({ error: 'User not found' });

    const isSelf = target.id === req.user.id;

    const [playlists, followersCount, followingCount, followRow] =
      await Promise.all([
        prisma.playlist.findMany({
          where: {
            userId: target.id,
            ...(isSelf ? {} : { isPublic: true }),
          },
          include: { _count: { select: { items: true } } },
          orderBy: { createdAt: 'desc' },
        }),
        prisma.follow.count({ where: { followingId: target.id } }),
        prisma.follow.count({ where: { followerId: target.id } }),
        prisma.follow.findUnique({
          where: {
            followerId_followingId: {
              followerId: req.user.id,
              followingId: target.id,
            },
          },
        }),
      ]);

    res.json({
      data: {
        user: publicUser(target, { isSelf }),
        playlists,
        followersCount,
        followingCount,
        isFollowing: !!followRow,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.post('/:username/follow', async (req, res, next) => {
  try {
    const target = await prisma.user.findUnique({
      where: { username: req.params.username },
    });
    if (!target) return res.status(404).json({ error: 'User not found' });
    if (target.id === req.user.id) {
      return res.status(400).json({ error: 'You cannot follow yourself' });
    }

    await prisma.follow.upsert({
      where: {
        followerId_followingId: {
          followerId: req.user.id,
          followingId: target.id,
        },
      },
      update: {},
      create: {
        followerId: req.user.id,
        followingId: target.id,
      },
    });

    res.json({ ok: true, isFollowing: true });
  } catch (err) {
    next(err);
  }
});

router.delete('/:username/follow', async (req, res, next) => {
  try {
    const target = await prisma.user.findUnique({
      where: { username: req.params.username },
    });
    if (!target) return res.status(404).json({ error: 'User not found' });

    await prisma.follow.deleteMany({
      where: {
        followerId: req.user.id,
        followingId: target.id,
      },
    });

    res.json({ ok: true, isFollowing: false });
  } catch (err) {
    next(err);
  }
});

router.get('/:username/followers', async (req, res, next) => {
  try {
    const target = await prisma.user.findUnique({
      where: { username: req.params.username },
    });
    if (!target) return res.status(404).json({ error: 'User not found' });

    const rows = await prisma.follow.findMany({
      where: { followingId: target.id },
      orderBy: { createdAt: 'desc' },
      include: {
        follower: {
          select: {
            id: true,
            username: true,
            avatarUrl: true,
            bio: true,
            createdAt: true,
          },
        },
      },
    });

    res.json({
      data: rows.map((r) =>
        publicUser(r.follower, { isSelf: r.follower.id === req.user.id })
      ),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:username/following', async (req, res, next) => {
  try {
    const target = await prisma.user.findUnique({
      where: { username: req.params.username },
    });
    if (!target) return res.status(404).json({ error: 'User not found' });

    const rows = await prisma.follow.findMany({
      where: { followerId: target.id },
      orderBy: { createdAt: 'desc' },
      include: {
        following: {
          select: {
            id: true,
            username: true,
            avatarUrl: true,
            bio: true,
            createdAt: true,
          },
        },
      },
    });

    res.json({
      data: rows.map((r) =>
        publicUser(r.following, { isSelf: r.following.id === req.user.id })
      ),
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;