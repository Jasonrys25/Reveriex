const { Router } = require('express');
const { z } = require('zod');
const prisma = require('../lib/prisma');
const { authRequired } = require('../middleware/auth');
const { ensureTrack } = require('../lib/trackService');

const router = Router();
router.use(authRequired);

const createSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  isPublic: z.boolean().optional(),
});

const updateSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).nullable().optional(),
  isPublic: z.boolean().optional(),
});

router.get('/', async (req, res, next) => {
  try {
    const playlists = await prisma.playlist.findMany({
      where: { userId: req.user.id },
      include: { _count: { select: { items: true } } },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ data: playlists });
  } catch (err) {
    next(err);
  }
});

router.post('/', async (req, res, next) => {
  try {
    const parsed = createSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Invalid input',
        details: parsed.error.flatten(),
      });
    }

    const playlist = await prisma.playlist.create({
      data: {
        name: parsed.data.name.trim(),
        description: parsed.data.description ?? null,
        isPublic: parsed.data.isPublic ?? false,
        userId: req.user.id,
      },
    });

    res.status(201).json({ data: playlist });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const playlist = await prisma.playlist.findFirst({
      where: {
        id: req.params.id,
        OR: [{ userId: req.user.id }, { isPublic: true }],
      },
      include: {
        user: {
          select: { id: true, username: true, avatarUrl: true },
        },
        items: {
          orderBy: { position: 'asc' },
          include: { track: true },
        },
      },
    });

    if (!playlist) {
      return res.status(404).json({ error: 'Playlist not found' });
    }
    res.json({ data: playlist });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', async (req, res, next) => {
  try {
    const parsed = updateSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Invalid input',
        details: parsed.error.flatten(),
      });
    }

    const existing = await prisma.playlist.findFirst({
      where: { id: req.params.id, userId: req.user.id },
    });
    if (!existing) return res.status(404).json({ error: 'Playlist not found' });

    const updated = await prisma.playlist.update({
      where: { id: existing.id },
      data: parsed.data,
    });

    res.json({ data: updated });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const existing = await prisma.playlist.findFirst({
      where: { id: req.params.id, userId: req.user.id },
    });
    if (!existing) return res.status(404).json({ error: 'Playlist not found' });

    await prisma.playlist.delete({ where: { id: existing.id } });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/tracks', async (req, res, next) => {
  try {
    const playlist = await prisma.playlist.findFirst({
      where: { id: req.params.id, userId: req.user.id },
    });
    if (!playlist) return res.status(404).json({ error: 'Playlist not found' });

    let track;
    try {
      track = await ensureTrack(req.body);
    } catch (err) {
      return res.status(400).json({
        error: 'Invalid track payload',
        details: err.message,
      });
    }

    const last = await prisma.playlistTrack.findFirst({
      where: { playlistId: playlist.id },
      orderBy: { position: 'desc' },
    });

    const nextPosition = last ? last.position + 1 : 0;

    const item = await prisma.playlistTrack.upsert({
      where: {
        playlistId_trackId: {
          playlistId: playlist.id,
          trackId: track.id,
        },
      },
      update: {},
      create: {
        playlistId: playlist.id,
        trackId: track.id,
        position: nextPosition,
      },
      include: { track: true },
    });

    res.status(201).json({ data: item });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id/tracks/:audiusId', async (req, res, next) => {
  try {
    const playlist = await prisma.playlist.findFirst({
      where: { id: req.params.id, userId: req.user.id },
    });
    if (!playlist) return res.status(404).json({ error: 'Playlist not found' });

    const audiusId = decodeURIComponent(req.params.audiusId);
    const track = await prisma.track.findUnique({
      where: { audiusId },
    });
    if (!track) return res.status(404).json({ error: 'Track not found' });

    await prisma.playlistTrack.deleteMany({
      where: { playlistId: playlist.id, trackId: track.id },
    });

    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;