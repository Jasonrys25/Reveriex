const { Router } = require('express');
const axios = require('axios');
const { getSubtitles } = require('youtube-captions-scraper');

const router = Router();

const LRCLIB = 'https://lrclib.net';
const USER_AGENT = 'ReverieMusicApp/1.0 (https://github.com/Jasonrys25/Reveriex)';

const lyricsCache = new Map();

function getCached(key) {
  const item = lyricsCache.get(key);
  if (item && item.expires > Date.now()) return item.value;
  if (item) lyricsCache.delete(key);
  return null;
}

function setCached(key, value) {
  lyricsCache.set(key, { value, expires: Date.now() + 60 * 60 * 1000 });
  if (lyricsCache.size > 150) {
    const firstKey = lyricsCache.keys().next().value;
    lyricsCache.delete(firstKey);
  }
}

function parseLRC(lrc) {
  if (!lrc) return [];
  const out = [];

  for (const raw of lrc.split('\n')) {
    const line = raw.trim();
    if (!line) continue;

    const times = [...line.matchAll(/\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g)];
    if (!times.length) continue;

    const text = line
      .replace(/\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g, '')
      .trim();

    if (!text) continue;

    for (const m of times) {
      const min = Number(m[1]);
      const sec = Number(m[2]);
      const ms = Number((m[3] || '0').padEnd(3, '0'));

      out.push({
        time: min * 60 + sec + ms / 1000,
        text,
      });
    }
  }

  out.sort((a, b) => a.time - b.time);
  return out;
}

function cleanArtist(raw = '') {
  return String(raw || '')
    .replace(/^@/, '')
    .replace(/VEVO$/i, '')
    .replace(/\s*-\s*Topic$/i, '')
    .replace(/\bOfficial\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripVideoDecorations(input = '') {
  return String(input || '')
    .replace(
      /\((?:official|lyrics?|audio|video|music video|hd|hq|4k|visualizer|live|performance|mv|m\/v|explicit|clean|color coded|with lyrics|prod\.?[^)]*)[^)]*\)/gi,
      ' '
    )
    .replace(
      /\[(?:official|lyrics?|audio|video|music video|hd|hq|4k|visualizer|live|performance|mv|m\/v|explicit|clean|color coded|with lyrics|prod\.?[^\]]*)[^\]]*\]/gi,
      ' '
    )
    .replace(/\b(official\s+)?(music\s+)?video\b/gi, ' ')
    .replace(/\bofficial\s+audio\b/gi, ' ')
    .replace(/\blyrics?\s+video\b/gi, ' ')
    .replace(/\bwith\s+lyrics\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseTrackInfo(rawTitle = '', rawArtist = '') {
  let artist = cleanArtist(rawArtist);
  let title = stripVideoDecorations(rawTitle);

  const dashMatch = title.match(/^(.+?)\s*[-–—]\s*(.+)$/);
  if (dashMatch) {
    const left = dashMatch[1].trim();
    const right = dashMatch[2].trim();
    const genericLeft = /^(official|music|video|audio|lyrics?|topic|hd|4k)$/i.test(left);

    if (left && !genericLeft && left.length <= 60 && right) {
      if (!artist || artist.toLowerCase() !== left.toLowerCase()) {
        artist = left;
      }
      title = right;
    }
  }

  title = stripVideoDecorations(title);

  const featMatch = title.match(/\s*(?:feat\.?|ft\.?|featuring)\s+(.+)$/i);
  const featuredArtist = featMatch ? featMatch[1].trim() : '';

  const titleNoFeat = title
    .replace(/\s*(?:feat\.?|ft\.?|featuring)\s+.+$/i, '')
    .trim();

  let finalTitle = titleNoFeat || title;

  const secondDash = finalTitle.match(/^(.+?)\s*[-–—]\s*(.+)$/);
  if (secondDash) {
    const left = secondDash[1].trim();
    const right = secondDash[2].trim();
    if (left && right && left.length <= 50 && !/^(official|music|video|audio)$/i.test(left)) {
      if (!artist) artist = left;
      finalTitle = right;
    }
  }

  return {
    artist: artist.trim(),
    title: title.trim(),
    titleNoFeat: finalTitle.trim(),
    featuredArtist,
  };
}

function normText(s = '') {
  return String(s)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function scoreRecord(rec, title, artist) {
  let score = 0;
  if (rec.syncedLyrics) score += 120;
  else if (rec.plainLyrics) score += 45;
  if (rec.instrumental) score -= 100;

  const rt = normText(rec.trackName || rec.name || '');
  const ra = normText(rec.artistName || '');
  const nt = normText(title);
  const na = normText(artist);

  if (rt && nt) {
    if (rt === nt) score += 80;
    else if (rt.includes(nt) || nt.includes(rt)) score += 45;
    else {
      const tw = new Set(nt.split(' ').filter(Boolean));
      const rw = new Set(rt.split(' ').filter(Boolean));
      let common = 0;
      tw.forEach((w) => {
        if (rw.has(w)) common++;
      });
      score += common * 7;
    }
  }

  if (ra && na) {
    if (ra === na) score += 55;
    else if (ra.includes(na) || na.includes(ra)) score += 35;
    else {
      const aw = na.split(' ')[0];
      if (aw && ra.includes(aw)) score += 20;
    }
  }

  return score;
}

// Build synced lines + word timings from YouTube captions
async function getYouTubeCaptions(youtubeId) {
  let events = [];

  for (const lang of ['en', 'en-US', 'fil', 'tl', 'auto-generated']) {
    try {
      const res = await getSubtitles({ videoID: youtubeId, lang });
      if (Array.isArray(res) && res.length) {
        events = res;
        break;
      }
    } catch (_) {}
  }

  if (!events.length) return null;

  const lines = [];

  for (const ev of events) {
    const start = Number(ev.start || 0);
    const dur = Number(ev.dur || 2);
    const text = String(ev.text || '')
      .replace(/<[^>]+>/g, '')
      .replace(/\r?\n/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (!text) continue;
    if (lines.length && lines[lines.length - 1].text === text) continue;

    const words = text.split(/\s+/).filter(Boolean);
    const wordDur = dur / Math.max(1, words.length);

    const wordTokens = words.map((w, i) => ({
      text: w,
      start: start + i * wordDur,
      end: start + (i + 1) * wordDur,
    }));

    lines.push({
      time: start,
      end: start + dur,
      text,
      words: wordTokens,
    });
  }

  if (!lines.length) return null;

  return {
    found: true,
    source: 'youtube-captions',
    instrumental: false,
    synced: lines,
    plain: lines.map((l) => l.text).join('\n'),
  };
}

// GET /api/lyrics?artist=...&title=...&youtubeId=...&duration=...&q=...
router.get('/', async (req, res, next) => {
  try {
    const rawArtist = String(req.query.artist || '').trim();
    const rawTitle = String(req.query.title || '').trim();
    const youtubeId = String(req.query.youtubeId || '').trim();
    const q = String(req.query.q || '').trim();

    // 1. YouTube captions first for YouTube tracks
    if (youtubeId) {
      const ytCacheKey = `yt:${youtubeId}`;
      const cachedYt = getCached(ytCacheKey);
      if (cachedYt) return res.json(cachedYt);

      const ytLyrics = await getYouTubeCaptions(youtubeId);
      if (ytLyrics) {
        setCached(ytCacheKey, ytLyrics);
        return res.json(ytLyrics);
      }
    }

    // 2. Fallback to LRCLIB
    const parsed = parseTrackInfo(rawTitle, rawArtist);
    const cacheKey = `${normText(parsed.artist)}|${normText(parsed.title)}|${normText(parsed.titleNoFeat)}`;
    const cached = getCached(cacheKey);
    if (cached) return res.json(cached);

    const headers = { 'User-Agent': USER_AGENT, Accept: 'application/json' };

    let record = null;

    const tryGet = async (artist_name, track_name) => {
      if (!artist_name || !track_name) return null;
      try {
        const { data } = await axios.get(`${LRCLIB}/api/get`, {
          params: { artist_name, track_name },
          headers,
          timeout: 4500,
        });
        if (data && (data.syncedLyrics || data.plainLyrics || data.instrumental)) {
          return data;
        }
      } catch (_) {}
      return null;
    };

    record =
      (await tryGet(parsed.artist, parsed.titleNoFeat)) ||
      (await tryGet(parsed.artist, parsed.title)) ||
      null;

    if (!record) {
      const queries = [];
      if (parsed.artist && parsed.titleNoFeat) {
        queries.push({ artist_name: parsed.artist, track_name: parsed.titleNoFeat });
      }
      if (parsed.titleNoFeat && parsed.artist) {
        queries.push({ q: `${parsed.titleNoFeat} ${parsed.artist}` });
      }
      if (parsed.artist && parsed.title) {
        queries.push({ q: `${parsed.title} ${parsed.artist}` });
      }
      if (parsed.titleNoFeat) queries.push({ q: parsed.titleNoFeat });
      if (parsed.title) queries.push({ q: parsed.title });
      if (q) queries.push({ q });

      for (const params of queries) {
        try {
          const { data } = await axios.get(`${LRCLIB}/api/search`, {
            params,
            headers,
            timeout: 4500,
          });
          const list = Array.isArray(data) ? data : [];
          if (!list.length) continue;

          const sorted = list
            .slice()
            .sort(
              (a, b) =>
                scoreRecord(b, parsed.titleNoFeat || parsed.title, parsed.artist) -
                scoreRecord(a, parsed.titleNoFeat || parsed.title, parsed.artist)
            );

          const best =
            sorted.find((r) => (r.syncedLyrics || r.plainLyrics) && !r.instrumental) ||
            sorted[0];

          if (best && (best.syncedLyrics || best.plainLyrics || best.instrumental)) {
            record = best;
            break;
          }
        } catch (_) {}
      }
    }

    if (record) {
      const payload = {
        found: true,
        title: record.trackName || record.name || parsed.titleNoFeat || parsed.title,
        artist: record.artistName || parsed.artist,
        instrumental: !!record.instrumental,
        synced: parseLRC(record.syncedLyrics),
        plain: record.plainLyrics || '',
        source: 'lrclib',
      };
      setCached(cacheKey, payload);
      return res.json(payload);
    }

    // 3. Fallback: Lyrics.ovh
    const ovhAttempts = [
      [parsed.artist, parsed.titleNoFeat],
      [parsed.artist, parsed.title],
    ].filter(([a, t]) => a && t);

    for (const [a, t] of ovhAttempts) {
      try {
        const { data } = await axios.get(
          `https://api.lyrics.ovh/v1/${encodeURIComponent(a)}/${encodeURIComponent(t)}`,
          { timeout: 4500 }
        );
        if (data?.lyrics) {
          const payload = {
            found: true,
            title: t,
            artist: a,
            instrumental: false,
            synced: [],
            plain: data.lyrics.replace(/\r\n/g, '\n').trim(),
            source: 'lyrics.ovh',
          };
          setCached(cacheKey, payload);
          return res.json(payload);
        }
      } catch (_) {}
    }

    const empty = {
      found: false,
      title: parsed.titleNoFeat || parsed.title,
      artist: parsed.artist,
      instrumental: false,
      synced: [],
      plain: '',
      source: 'none',
    };
    setCached(cacheKey, empty);
    return res.json(empty);
  } catch (err) {
    next(err);
  }
});

module.exports = router;