const { Router } = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const axios = require('axios');
const { z } = require('zod');
const prisma = require('../lib/prisma');
const { authRequired } = require('../middleware/auth');
const feedCache = require('../lib/feedCache');

const router = Router();

const registerSchema = z.object({
  email: z.string().email(),
  username: z.string().min(3).max(30),
  password: z.string().min(6).max(100),
});

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

function isAdminEmail(email) {
  const list = (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return list.includes(String(email || '').toLowerCase());
}

function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      username: user.username,
      role: user.role,
    },
    process.env.JWT_SECRET,
    { expiresIn: '7d' }
  );
}

function publicUser(user) {
  const tokenValid = !!(
    user.googleAccessToken &&
    user.googleTokenExpiresAt &&
    new Date(user.googleTokenExpiresAt) > new Date()
  );

  return {
    id: user.id,
    email: user.email,
    username: user.username,
    role: user.role,
    avatarUrl: user.avatarUrl || null,
    bio: user.bio || '',
    hasPassword: !!user.password,
    googleConnected: !!user.googleId,
    youtubeTokenValid: tokenValid,
    createdAt: user.createdAt,
  };
}

router.post('/register', async (req, res, next) => {
  try {
    const parsed = registerSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Invalid input',
        details: parsed.error.flatten(),
      });
    }

    const { email, username, password } = parsed.data;
    const emailLower = email.toLowerCase();

    const existing = await prisma.user.findFirst({
      where: {
        OR: [{ email: emailLower }, { email }, { username }],
      },
    });
    if (existing) {
      return res.status(409).json({ error: 'Email or username already in use' });
    }

    const hashed = await bcrypt.hash(password, 10);
    const role = isAdminEmail(emailLower) ? 'ADMIN' : 'USER';

    const user = await prisma.user.create({
      data: { email: emailLower, username, password: hashed, role },
    });

    const token = signToken(user);
    res.status(201).json({ token, user: publicUser(user) });
  } catch (err) {
    next(err);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        error: 'Invalid input',
        details: parsed.error.flatten(),
      });
    }

    const { email, password } = parsed.data;
    const user = await prisma.user.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
    });

    if (!user) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    if (!user.password) {
      return res.status(400).json({
        error: 'This account uses Google Sign-In. Please continue with Google.',
      });
    }

    const ok = await bcrypt.compare(password, user.password);
    if (!ok) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    let finalUser = user;
    if (isAdminEmail(user.email) && user.role !== 'ADMIN') {
      finalUser = await prisma.user.update({
        where: { id: user.id },
        data: { role: 'ADMIN' },
      });
    }

    const token = signToken(finalUser);
    res.json({ token, user: publicUser(finalUser) });
  } catch (err) {
    next(err);
  }
});

router.post('/google', async (req, res, next) => {
  try {
    const accessToken = String(req.body?.accessToken || '').trim();
    const expiresIn = Number(req.body?.expiresIn) || 3600;

    if (!accessToken) {
      return res.status(400).json({ error: 'Missing Google access token' });
    }

    let tokenInfo;
    try {
      const { data } = await axios.get(
        'https://oauth2.googleapis.com/tokeninfo',
        {
          params: { access_token: accessToken },
          timeout: 8000,
        }
      );
      tokenInfo = data;
    } catch (_) {
      return res.status(401).json({ error: 'Invalid or expired Google token' });
    }

    const expectedAud = process.env.GOOGLE_CLIENT_ID;
    if (expectedAud && tokenInfo.aud && tokenInfo.aud !== expectedAud) {
      return res.status(401).json({ error: 'Google token audience mismatch' });
    }

    let info;
    try {
      const { data } = await axios.get(
        'https://www.googleapis.com/oauth2/v3/userinfo',
        {
          headers: { Authorization: `Bearer ${accessToken}` },
          timeout: 8000,
        }
      );
      info = data;
    } catch (_) {
      return res.status(401).json({ error: 'Could not read Google account info' });
    }

    const sub = String(info.sub || '');
    const email = String(info.email || '').toLowerCase();
    if (!sub || !email) {
      return res.status(401).json({ error: 'Google account is missing email' });
    }

    const expiryDate = new Date(Date.now() + expiresIn * 1000);

    let user = await prisma.user.findFirst({
      where: { OR: [{ googleId: sub }, { email }] },
    });

    if (user) {
      const updates = {
        googleAccessToken: accessToken,
        googleTokenExpiresAt: expiryDate,
      };
      if (!user.googleId) updates.googleId = sub;
      if (!user.avatarUrl && info.picture) updates.avatarUrl = info.picture;
      if (isAdminEmail(email) && user.role !== 'ADMIN') updates.role = 'ADMIN';

      user = await prisma.user.update({
        where: { id: user.id },
        data: updates,
      });
    } else {
      const rawBase = (info.given_name || info.name || email.split('@')[0] || 'user')
        .toLowerCase()
        .replace(/[^a-z0-9._]/g, '')
        .slice(0, 24);
      const base = rawBase || 'user';

      let username = base;
      let suffix = 1;
      while (await prisma.user.findUnique({ where: { username } })) {
        username = `${base}${suffix}`.slice(0, 30);
        suffix += 1;
      }

      user = await prisma.user.create({
        data: {
          email,
          username,
          password: null,
          googleId: sub,
          avatarUrl: info.picture || null,
          role: isAdminEmail(email) ? 'ADMIN' : 'USER',
          googleAccessToken: accessToken,
          googleTokenExpiresAt: expiryDate,
        },
      });
    }

    feedCache.remove(user.id);

    const token = signToken(user);
    res.json({ token, user: publicUser(user) });
  } catch (err) {
    next(err);
  }
});

router.get('/me', authRequired, async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ user: publicUser(user) });
  } catch (err) {
    next(err);
  }
});

module.exports = router;