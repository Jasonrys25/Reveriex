const axios = require('axios');

const YT_API = 'https://www.googleapis.com/youtube/v3';
const memoryCache = new Map();

function getCached(key) {
  const item = memoryCache.get(key);
  if (item && item.expires > Date.now()) return item.value;
  if (item) memoryCache.delete(key);
  return null;
}

function setCached(key, value, ttlMs = 15 * 60 * 1000) {
  memoryCache.set(key, { value, expires: Date.now() + ttlMs });
  if (memoryCache.size > 150) {
    const firstKey = memoryCache.keys().next().value;
    memoryCache.delete(firstKey);
  }
}

function getKey() {
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) throw new Error('YOUTUBE_API_KEY is missing in .env');
  return key;
}

function parseISODuration(iso) {
  const m = (iso || '').match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return 0;
  const [, h, min, s] = m;
  return parseInt(h || 0) * 3600 + parseInt(min || 0) * 60 + parseInt(s || 0);
}

function normalizeYouTubeTrack({ id, snippet, duration }) {
  const fallbackThumb = id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null;
  return {
    audiusId: `youtube:${id}`,
    source: 'youtube',
    youtubeId: id,
    title: snippet.title,
    artist: snippet.channelTitle,
    duration,
    artworkUrl:
      snippet.thumbnails?.high?.url ||
      snippet.thumbnails?.medium?.url ||
      snippet.thumbnails?.default?.url ||
      fallbackThumb,
    streamUrl: null,
  };
}

async function fetchVideoDetails(ids, key) {
  if (!ids.length) return [];
  const detailsRes = await axios.get(`${YT_API}/videos`, {
    params: {
      part: 'contentDetails,snippet,status',
      id: ids.join(','),
      key,
    },
    timeout: 10000,
  });
  return detailsRes.data.items || [];
}

async function searchYouTube(query, limit = 10) {
  const key = getKey();
  const normalizedQuery = query.trim().toLowerCase();
  const cacheKey = `search:${normalizedQuery}:${limit}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  async function runSearch(withCategory) {
    const params = {
      part: 'snippet',
      q: query,
      type: 'video',
      maxResults: Math.min(limit, 25),
      key,
    };
    if (withCategory) params.videoCategoryId = '10';

    const { data } = await axios.get(`${YT_API}/search`, {
      params,
      timeout: 10000,
    });
    return data.items || [];
  }

  // First try Music category; if empty, retry without category filter
  let items = await runSearch(true);
  if (!items.length) {
    items = await runSearch(false);
  }

  const ids = items.map((i) => i.id?.videoId).filter(Boolean);
  if (!ids.length) {
    setCached(cacheKey, [], 2 * 60 * 1000);
    return [];
  }

  const details = await fetchVideoDetails(ids, key);
  const detailMap = Object.fromEntries(details.map((d) => [d.id, d]));

  const result = items
    .map((item) => {
      const id = item.id?.videoId;
      const detail = detailMap[id];
      if (!detail) return null;
      if (detail.status?.embeddable === false) return null;

      return normalizeYouTubeTrack({
        id,
        snippet: detail.snippet || item.snippet,
        duration: parseISODuration(detail.contentDetails?.duration || 'PT0S'),
      });
    })
    .filter(Boolean)
    .slice(0, limit);

  setCached(cacheKey, result, 10 * 60 * 1000);
  return result;
}

async function getTrendingMusic(regionCode = 'PH', limit = 25) {
  const key = getKey();
  const region = String(regionCode || 'PH').toUpperCase();
  const cacheKey = `trending:${region}:${limit}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  let items = [];
  try {
    const { data } = await axios.get(`${YT_API}/videos`, {
      params: {
        part: 'snippet,contentDetails,statistics,status',
        chart: 'mostPopular',
        videoCategoryId: '10',
        regionCode: region,
        maxResults: Math.min(limit, 50),
        key,
      },
      timeout: 10000,
    });
    items = data.items || [];
  } catch (_) {
    const { data } = await axios.get(`${YT_API}/videos`, {
      params: {
        part: 'snippet,contentDetails,statistics,status',
        chart: 'mostPopular',
        regionCode: region,
        maxResults: Math.min(limit, 50),
        key,
      },
      timeout: 10000,
    });
    items = data.items || [];
  }

  const result = items
    .filter((v) => v.status?.embeddable !== false)
    .map((v) =>
      normalizeYouTubeTrack({
        id: v.id,
        snippet: v.snippet,
        duration: parseISODuration(v.contentDetails?.duration || 'PT0S'),
      })
    )
    .slice(0, limit);

  setCached(cacheKey, result, 30 * 60 * 1000);
  return result;
}

async function getRelatedTracks({ videoId, query = '', artist = '', limit = 15 }) {
  const key = getKey();
  const cacheKey = `related:${videoId}:${query}:${limit}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  let tags = [];
  let channelTitle = artist || '';

  if (videoId) {
    try {
      const { data } = await axios.get(`${YT_API}/videos`, {
        params: { part: 'snippet', id: videoId, key },
        timeout: 10000,
      });
      const sn = data.items?.[0]?.snippet;
      if (sn) {
        tags = sn.tags || [];
        channelTitle = sn.channelTitle || channelTitle;
      }
    } catch (_) {}
  }

  const seedParts = [String(query || '').trim(), channelTitle, ...tags.slice(0, 4)]
    .map((s) => String(s || '').trim())
    .filter(Boolean);

  const searchQuery = seedParts.join(' ') || 'popular music hits';

  let searchRes;
  try {
    searchRes = await axios.get(`${YT_API}/search`, {
      params: {
        part: 'snippet',
        type: 'video',
        videoCategoryId: '10',
        q: searchQuery,
        maxResults: Math.min(limit + 3, 25),
        key,
      },
      timeout: 10000,
    });
  } catch (_) {
    searchRes = await axios.get(`${YT_API}/search`, {
      params: {
        part: 'snippet',
        type: 'video',
        q: searchQuery,
        maxResults: Math.min(limit + 3, 25),
        key,
      },
      timeout: 10000,
    });
  }

  const items = (searchRes.data.items || []).filter(
    (i) => i.id?.videoId && i.id.videoId !== videoId
  );

  const ids = items.map((i) => i.id.videoId);
  if (!ids.length) return [];

  const details = await fetchVideoDetails(ids, key);
  const detailMap = Object.fromEntries(details.map((d) => [d.id, d]));

  const result = items
    .map((item) => {
      const id = item.id.videoId;
      const detail = detailMap[id];
      if (!detail) return null;
      if (detail.status?.embeddable === false) return null;

      return normalizeYouTubeTrack({
        id,
        snippet: detail.snippet || item.snippet,
        duration: parseISODuration(detail.contentDetails?.duration || 'PT0S'),
      });
    })
    .filter(Boolean)
    .slice(0, limit);

  setCached(cacheKey, result, 2 * 60 * 60 * 1000);
  return result;
}

module.exports = {
  searchYouTube,
  normalizeYouTubeTrack,
  getTrendingMusic,
  getRelatedTracks,
};