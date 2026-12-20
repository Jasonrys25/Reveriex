const prisma = require('./prisma');

function cleanUrl(val) {
  if (!val) return null;
  const s = String(val).trim();
  if (!s) return null;
  if (s.startsWith('http://') || s.startsWith('https://') || s.startsWith('/')) {
    return s;
  }
  return null;
}

async function ensureTrack(input) {
  const raw = input || {};

  const audiusId =
    raw.audiusId ||
    (raw.youtubeId ? `youtube:${raw.youtubeId}` : null);

  if (!audiusId) {
    const err = new Error('Missing audiusId/youtubeId');
    err.status = 400;
    throw err;
  }

  const idStr = String(audiusId);
  const source =
    raw.source || (idStr.startsWith('youtube:') ? 'youtube' : 'audius');

  const youtubeId =
    raw.youtubeId ||
    (source === 'youtube' ? idStr.replace(/^youtube:/, '') : null);

  const artworkUrl = cleanUrl(raw.artworkUrl);
  const streamUrl = cleanUrl(raw.streamUrl);

  const payload = {
    source,
    youtubeId: youtubeId ? String(youtubeId) : null,
    title: String(raw.title || 'Untitled').trim() || 'Untitled',
    artist: String(raw.artist || 'Unknown Artist').trim() || 'Unknown Artist',
    duration: Math.max(0, Math.floor(Number(raw.duration) || 0)),
    artworkUrl,
    streamUrl,
  };

  return prisma.track.upsert({
    where: { audiusId: idStr },
    update: payload,
    create: {
      audiusId: idStr,
      ...payload,
    },
  });
}

module.exports = { ensureTrack };