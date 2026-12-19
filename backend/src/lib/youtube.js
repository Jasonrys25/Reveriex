const axios = require('axios');

const YT_BASE = 'https://www.googleapis.com/youtube/v3';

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
  const key = process.env.YOUTUBE_API_KEY;
  if (!key) throw new Error('YOUTUBE_API_KEY is missing in .env');

  const searchRes = await axios.get(`${YT_BASE}/search`, {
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

  const detailsRes = await axios.get(`${YT_BASE}/videos`, {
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

module.exports = { searchYouTube, normalizeYouTubeTrack };