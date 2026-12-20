const { Router } = require('express');
const axios = require('axios');

const router = Router();

const LRCLIB = 'https://lrclib.net';
const USER_AGENT = 'ReverieMusicApp/1.0 (https://github.com/Jasonrys25/Reveriex)';

function parseLRC(lrc) {
  if (!lrc) return [];
  const lines = [];

  for (const raw of lrc.split('\n')) {
    const m = raw.match(/\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)/);
    if (!m) continue;

    const min = Number(m[1]);
    const sec = Number(m[2]);
    const ms = Number((m[3] || '0').padEnd(3, '0'));
    const text = m[4].trim();

    if (text) {
      lines.push({
        time: min * 60 + sec + ms / 1000,
        text,
      });
    }
  }

  return lines;
}

function cleanTitle(title = '') {
  return String(title)
    .replace(/\((official|lyrics?|audio|video|music video|hd|4k|visualizer)[^)]*\)/gi, '')
    .replace(/\[(official|lyrics?|audio|video|music video|hd|4k|visualizer)[^\]]*\]/gi, '')
    .replace(/official\s+(music\s+)?video/gi, '')
    .replace(/official\s+audio/gi, '')
    .replace(/lyric(s)?\s+video/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

// GET /api/lyrics?artist=...&title=...&duration=...&q=...
router.get('/', async (req, res, next) => {
  try {
    const rawArtist = String(req.query.artist || '').trim();
    const rawTitle = String(req.query.title || '').trim();
    const duration = Number(req.query.duration) || 0;
    const q = String(req.query.q || '').trim();

    const artist = rawArtist.replace(/^@/, '').trim();
    const title = cleanTitle(rawTitle);

    const headers = { 'User-Agent': USER_AGENT };

    let record = null;

    // 1. Exact match attempt
    if (artist && title) {
      try {
        const params = {
          artist_name: artist,
          track_name: title,
        };
        if (duration > 0) params.duration = duration;

        const { data } = await axios.get(`${LRCLIB}/api/get`, {
          params,
          headers,
          timeout: 8000,
        });
        record = data;
      } catch (_) {
        // fallback to search
      }
    }

    // 2. Search fallback
    if (!record) {
      const searchQ = q || [artist, title].filter(Boolean).join(' ');
      if (searchQ) {
        const { data } = await axios.get(`${LRCLIB}/api/search`, {
          params: { q: searchQ },
          headers,
          timeout: 8000,
        });

        const list = Array.isArray(data) ? data : [];
        record =
          list.find((r) => r.syncedLyrics && !r.instrumental) ||
          list.find((r) => r.plainLyrics) ||
          list[0] ||
          null;
      }
    }

    if (!record) {
      return res.json({
        found: false,
        synced: [],
        plain: '',
      });
    }

    res.json({
      found: true,
      title: record.trackName || record.name || rawTitle,
      artist: record.artistName || rawArtist,
      instrumental: !!record.instrumental,
      synced: parseLRC(record.syncedLyrics),
      plain: record.plainLyrics || '',
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;