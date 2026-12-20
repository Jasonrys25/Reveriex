const axios = require('axios');

const YT_API = 'https://www.googleapis.com/youtube/v3';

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
      null,
    streamUrl: null,
  };
}

async function searchYouTube(query, limit = 10) {
  const key = getKey();

  const searchRes = await axios.get(`${YT_API}/search`, {
    params: {
      part: 'snippet',
      q: query,
      type: 'video',
      videoCategoryId: '10',
      maxResults: Math.min(limit, 25),
      key,
    },
    timeout: 10000,
  });

  const items = searchRes.data.items || [];
  const ids = items.map((i) => i.id?.videoId).filter(Boolean);
  if (!ids.length) return [];

  const detailsRes = await axios.get(`${YT_API}/videos`, {
    params: {
      part: 'contentDetails,snippet,status',
      id: ids.join(','),
      key,
    },
    timeout: 10000,
  });

  const details = detailsRes.data.items || [];
  const detailMap = Object.fromEntries(details.map((d) => [d.id, d]));

  return items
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
    .filter(Boolean);
}

// Live trending music for a country (default US)
async function getTrendingMusic(regionCode = 'US', limit = 25) {
  const key = getKey();

  const { data } = await axios.get(`${YT_API}/videos`, {
    params: {
      part: 'snippet,contentDetails,statistics,status',
      chart: 'mostPopular',
      videoCategoryId: '10',
      regionCode,
      maxResults: Math.min(limit, 50),
      key,
    },
    timeout: 10000,
  });

  return (data.items || [])
    .filter((v) => v.status?.embeddable !== false)
    .map((v) =>
      normalizeYouTubeTrack({
        id: v.id,
        snippet: v.snippet,
        duration: parseISODuration(v.contentDetails?.duration || 'PT0S'),
      })
    );
}

// Similar tracks / auto-radio based on video tags + channel/artist + query
async function getRelatedTracks({ videoId, query = '', artist = '', limit = 15 }) {
  const key = getKey();

  let tags = [];
  let channelTitle = artist || '';

  if (videoId) {
    const { data } = await axios.get(`${YT_API}/videos`, {
      params: {
        part: 'snippet',
        id: videoId,
        key,
      },
      timeout: 10000,
    });
    const sn = data.items?.[0]?.snippet;
    if (sn) {
      tags = sn.tags || [];
      channelTitle = sn.channelTitle || channelTitle;
    }
  }

  const seedParts = [
    channelTitle,
    ...tags.slice(0, 4),
    query,
  ]
    .map((s) => String(s || '').trim())
    .filter(Boolean);

  const searchQuery = seedParts.join(' ') || 'popular music mix';

  const searchRes = await axios.get(`${YT_API}/search`, {
    params: {
      part: 'snippet',
      type: 'video',
      videoCategoryId: '10',
      q: searchQuery,
      maxResults: Math.min(limit + 2, 25),
      key,
    },
    timeout: 10000,
  });

  const items = (searchRes.data.items || []).filter(
    (i) => i.id?.videoId && i.id.videoId !== videoId
  );

  const ids = items.map((i) => i.id.videoId);
  if (!ids.length) return [];

  const detailsRes = await axios.get(`${YT_API}/videos`, {
    params: {
      part: 'contentDetails,snippet,status',
      id: ids.join(','),
      key,
    },
    timeout: 10000,
  });

  const detailMap = Object.fromEntries(
    (detailsRes.data.items || []).map((d) => [d.id, d])
  );

  return items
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
}

module.exports = {
  searchYouTube,
  normalizeYouTubeTrack,
  getTrendingMusic,
  getRelatedTracks,
};