const axios = require('axios');

const audius = axios.create({
  baseURL: 'https://api.audius.co/v1',
  timeout: 8000,
  params: {
    app_name: 'MusicPlatform',
  },
});

async function searchTracks(query, limit = 10) {
  const { data } = await audius.get('/tracks/search', {
    params: { query, limit },
  });
  return data.data || [];
}

async function getTrendingTracks(limit = 20) {
  const { data } = await audius.get('/tracks/trending', {
    params: { limit, time: 'week' },
  });
  return data.data || [];
}

async function getTrackById(id) {
  const { data } = await audius.get(`/tracks/${id}`);
  return data.data;
}

function normalizeTrack(t) {
  const artist = t.user?.name || t.user?.handle || 'Unknown Artist';
  const artwork =
    t.artwork?.['480x480'] ||
    t.artwork?.['150x150'] ||
    t.artwork?.['1000x1000'] ||
    null;

  return {
    audiusId: String(t.id),
    title: t.title,
    artist,
    duration: t.duration || 0,
    artworkUrl: artwork,
    streamUrl: `https://api.audius.co/v1/tracks/${t.id}/stream?app_name=MusicPlatform`,
  };
}

module.exports = {
  searchTracks,
  getTrendingTracks,
  getTrackById,
  normalizeTrack,
};