const axios = require('axios');
const ytSearch = require('yt-search');
const youtubeSearchApi = require('youtube-search-api');
const { ApifyClient } = require('apify-client');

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
  if (memoryCache.size > 200) {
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

function parseTimestamp(str) {
  if (!str) return 0;
  const parts = String(str).split(':').map(Number);
  if (parts.some(Number.isNaN)) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return parts[0] || 0;
}

function normalizeYouTubeTrack({ id, snippet, duration }) {
  const fallbackThumb = id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null;
  return {
    audiusId: `youtube:${id}`,
    source: 'youtube',
    youtubeId: id,
    title: snippet.title || 'Untitled',
    artist: snippet.channelTitle || 'Unknown Artist',
    duration: duration || 0,
    artworkUrl:
      snippet.thumbnails?.high?.url ||
      snippet.thumbnails?.medium?.url ||
      snippet.thumbnails?.default?.url ||
      fallbackThumb,
    streamUrl: null,
  };
}

// 1) Official YouTube Data API
async function searchViaOfficialApi(query, limit) {
  const key = getKey();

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
      timeout: 8000,
    });
    return data.items || [];
  }

  let items = await runSearch(true);
  if (!items.length) items = await runSearch(false);

  const ids = items.map((i) => i.id?.videoId).filter(Boolean);
  if (!ids.length) return [];

  const detailsRes = await axios.get(`${YT_API}/videos`, {
    params: {
      part: 'contentDetails,snippet,status',
      id: ids.join(','),
      key,
    },
    timeout: 8000,
  });

  const detailMap = Object.fromEntries(
    (detailsRes.data.items || []).map((d) => [d.id, d])
  );

  return items
    .map((item) => {
      const id = item.id?.videoId;
      const detail = detailMap[id];
      if (!detail || detail.status?.embeddable === false) return null;

      return normalizeYouTubeTrack({
        id,
        snippet: detail.snippet || item.snippet,
        duration: parseISODuration(detail.contentDetails?.duration || 'PT0S'),
      });
    })
    .filter(Boolean)
    .slice(0, limit);
}

// 2) youtube-search-api scraper
async function searchViaYoutubeSearchApi(query, limit) {
  const res = await youtubeSearchApi.GetListByKeyword(query, false, limit);
  const items = res?.items || [];

  return items
    .filter((v) => v.id)
    .map((v) => ({
      audiusId: `youtube:${v.id}`,
      source: 'youtube',
      youtubeId: v.id,
      title: v.title || 'Untitled',
      artist: v.channelTitle || 'Unknown Artist',
      duration: v.length?.simpleText ? parseTimestamp(v.length.simpleText) : 0,
      artworkUrl: `https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`,
      streamUrl: null,
    }))
    .slice(0, limit);
}

// 3) yt-search scraper
async function searchViaYtSearch(query, limit) {
  const r = await ytSearch(query);
  const videos = (r.videos || []).slice(0, limit);

  return videos.map((v) => ({
    audiusId: `youtube:${v.videoId}`,
    source: 'youtube',
    youtubeId: v.videoId,
    title: v.title || 'Untitled',
    artist: v.author?.name || 'Unknown Artist',
    duration: v.seconds || parseTimestamp(v.timestamp),
    artworkUrl: v.thumbnail || `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`,
    streamUrl: null,
  }));
}

// 4) Apify actor fallback
async function searchViaApify(query, limit) {
  const token = process.env.APIFY_TOKEN;
  if (!token) throw new Error('APIFY_TOKEN not configured');

  const client = new ApifyClient({ token });
  const actorId = process.env.APIFY_ACTOR_ID || 'apify/youtube-scraper';

  const run = await client.actor(actorId).call({
    searchQueries: [query],
    searchKeywords: [query],
    maxResults: limit,
    maxVideos: limit,
  });

  const { items } = await client.dataset(run.defaultDatasetId).listItems();

  return (items || [])
    .slice(0, limit)
    .map((item) => {
      const videoId =
        item.videoId ||
        item.id ||
        (item.url ? String(item.url).split('v=')[1]?.split('&')[0] : null);

      if (!videoId) return null;

      return {
        audiusId: `youtube:${videoId}`,
        source: 'youtube',
        youtubeId: videoId,
        title: item.title || 'Untitled',
        artist: item.channelName || item.channel || item.author || 'Unknown Artist',
        duration: item.durationSeconds || item.duration || 0,
        artworkUrl:
          item.thumbnailUrl ||
          `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        streamUrl: null,
      };
    })
    .filter(Boolean);
}

async function searchYouTube(query, limit = 10) {
  const normalizedQuery = query.trim().toLowerCase();
  const cacheKey = `search:${normalizedQuery}:${limit}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const strategies = [
    { name: 'official', fn: () => searchViaOfficialApi(query, limit) },
    { name: 'youtube-search-api', fn: () => searchViaYoutubeSearchApi(query, limit) },
    { name: 'yt-search', fn: () => searchViaYtSearch(query, limit) },
    { name: 'apify', fn: () => searchViaApify(query, limit) },
  ];

  for (const strategy of strategies) {
    try {
      const results = await strategy.fn();
      if (results && results.length) {
        setCached(cacheKey, results, 24 * 60 * 60 * 1000);
        return results;
      }
    } catch (err) {
      console.warn(`[search:${strategy.name}] failed:`, err.message);
    }
  }

  setCached(cacheKey, [], 5 * 60 * 1000);
  return [];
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
      timeout: 8000,
    });
    items = data.items || [];
  } catch (_) {
    try {
      const { data } = await axios.get(`${YT_API}/videos`, {
        params: {
          part: 'snippet,contentDetails,statistics,status',
          chart: 'mostPopular',
          regionCode: region,
          maxResults: Math.min(limit, 50),
          key,
        },
        timeout: 8000,
      });
      items = data.items || [];
    } catch (_) {}
  }

  if (!items.length) {
    try {
      const fallback = await searchYouTube(`top music hits ${region}`, limit);
      setCached(cacheKey, fallback, 24 * 60 * 60 * 1000);
      return fallback;
    } catch (_) {}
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

  setCached(cacheKey, result, 24 * 60 * 60 * 1000);
  return result;
}

async function getRelatedTracks({ videoId, query = '', artist = '', limit = 15 }) {
  const cacheKey = `related:${videoId}:${query}:${limit}`;
  const cached = getCached(cacheKey);
  if (cached) return cached;

  const searchQuery = [query, artist].filter(Boolean).join(' ') || 'popular music hits';

  for (const fn of [searchViaYoutubeSearchApi, searchViaYtSearch, searchViaApify, searchViaOfficialApi]) {
    try {
      const results = await fn(searchQuery, limit + 1);
      const filtered = (results || []).filter((t) => t.youtubeId !== videoId).slice(0, limit);
      if (filtered.length) {
        setCached(cacheKey, filtered, 12 * 60 * 60 * 1000);
        return filtered;
      }
    } catch (_) {}
  }

  return [];
}

module.exports = {
  searchYouTube,
  normalizeYouTubeTrack,
  getTrendingMusic,
  getRelatedTracks,
};