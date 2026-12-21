const { Router } = require('express');
const axios = require('axios');
const prisma = require('../lib/prisma');
const { authRequired } = require('../middleware/auth');
const { ensureTrack } = require('../lib/trackService');

const router = Router();
router.use(authRequired);

const YT_API = 'https://www.googleapis.com/youtube/v3';

const MAX_PLAYLISTS = 4;
const MAX_ITEMS_PER_PLAYLIST = 15;

function parseISODuration(iso) {
  const m = (iso || '').match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return 0;
  const [, h, min, s] = m;
  return parseInt(h || 0) * 3600 + parseInt(min || 0) * 60 + parseInt(s || 0);
}

function cleanArtist(name = '') {
  return (
    String(name)
      .replace(/\s*-\s*Topic$/i, '')
      .replace(/VEVO$/i, '')
      .trim() || 'Unknown Artist'
  );
}

function cleanPlaylistTitle(ytp) {
  if (ytp.id && String(ytp.id).startsWith('LL')) {
    return 'YouTube Liked Music';
  }
  const raw = String(ytp.snippet?.title || 'YouTube Playlist').trim();
  return (raw || 'YouTube Playlist').slice(0, 90);
}

// POST /api/youtube/import-playlists  { accessToken }
router.post('/import-playlists', async (req, res, next) => {
  try {
    const accessToken = String(req.body?.accessToken || '').trim();
    if (!accessToken) {
      return res.status(400).json({ error: 'Missing Google access token' });
    }

    let tokenInfo;
    let info;
    try {
      const [ti, ui] = await Promise.all([
        axios.get('https://oauth2.googleapis.com/tokeninfo', {
          params: { access_token: accessToken },
          timeout: 8000,
        }),
        axios.get('https://www.googleapis.com/oauth2/v3/userinfo', {
          headers: { Authorization: `Bearer ${accessToken}` },
          timeout: 8000,
        }),
      ]);
      tokenInfo = ti.data;
      info = ui.data;
    } catch (_) {
      return res.status(401).json({ error: 'Invalid or expired Google token' });
    }

    const expectedAud = process.env.GOOGLE_CLIENT_ID;
    if (expectedAud && tokenInfo.aud && tokenInfo.aud !== expectedAud) {
      return res.status(401).json({ error: 'Google token audience mismatch' });
    }

    const dbUser = await prisma.user.findUnique({
      where: { id: req.user.id },
    });
    if (!dbUser) return res.status(404).json({ error: 'User not found' });

    const sameGoogle = dbUser.googleId && dbUser.googleId === String(info.sub || '');
    const sameEmail =
      dbUser.email &&
      dbUser.email.toLowerCase() === String(info.email || '').toLowerCase();

    if (!sameGoogle && !sameEmail) {
      return res.status(403).json({
        error: 'Google account does not match the logged-in user',
      });
    }

    const key = process.env.YOUTUBE_API_KEY;

    const plRes = await axios.get(`${YT_API}/playlists`, {
      params: {
        part: 'snippet',
        mine: 'true',
        maxResults: 12,
        key,
      },
      headers: { Authorization: `Bearer ${accessToken}` },
      timeout: 8000,
    });

    const ytPlaylists = (plRes.data.items || [])
      .filter((p) => p.id !== 'WL')
      .slice(0, MAX_PLAYLISTS);

    if (!ytPlaylists.length) {
      return res.json({
        data: { playlists: [], totalTracks: 0, playlistsFound: 0 },
      });
    }

    const itemsResults = await Promise.all(
      ytPlaylists.map((ytp) =>
        axios
          .get(`${YT_API}/playlistItems`, {
            params: {
              part: 'snippet,contentDetails',
              playlistId: ytp.id,
              maxResults: MAX_ITEMS_PER_PLAYLIST,
              key,
            },
            headers: { Authorization: `Bearer ${accessToken}` },
            timeout: 8000,
          })
          .then((r) => r.data.items || [])
          .catch(() => [])
      )
    );

    const videosResults = await Promise.all(
      itemsResults.map((items) => {
        const ids = items
          .map(
            (it) =>
              it.contentDetails?.videoId || it.snippet?.resourceId?.videoId
          )
          .filter(Boolean)
          .slice(0, 50);

        if (!ids.length) return Promise.resolve([]);

        return axios
          .get(`${YT_API}/videos`, {
            params: {
              part: 'contentDetails,snippet,status',
              id: ids.join(','),
              key,
            },
            timeout: 8000,
          })
          .then((r) => r.data.items || [])
          .catch(() => []);
      })
    );

    const imported = [];
    let totalTracks = 0;

    for (let p = 0; p < ytPlaylists.length; p += 1) {
      const ytp = ytPlaylists[p];
      const items = itemsResults[p] || [];
      const details = videosResults[p] || [];

      const detailMap = Object.fromEntries(details.map((d) => [d.id, d]));
      const itemMap = {};
      for (const it of items) {
        const vid =
          it.contentDetails?.videoId || it.snippet?.resourceId?.videoId;
        if (vid) itemMap[vid] = it.snippet || {};
      }

      const validIds = Object.keys(detailMap).filter(
        (vid) => detailMap[vid]?.status?.embeddable !== false
      );
      if (!validIds.length) continue;

      const title = cleanPlaylistTitle(ytp);

      let playlist = await prisma.playlist.findFirst({
        where: { userId: dbUser.id, name: title },
      });
      const existed = !!playlist;

      if (!playlist) {
        playlist = await prisma.playlist.create({
          data: {
            name: title,
            description: 'Imported from YouTube Music',
            isPublic: false,
            userId: dbUser.id,
          },
        });
      }

      const trackInputs = validIds.map((vid) => {
        const detail = detailMap[vid];
        const sn = itemMap[vid] || {};
        const thumbs = detail.snippet?.thumbnails || sn.thumbnails || {};
        return {
          audiusId: `youtube:${vid}`,
          source: 'youtube',
          youtubeId: vid,
          title: detail.snippet?.title || sn.title || 'Untitled',
          artist: cleanArtist(
            detail.snippet?.channelTitle ||
              sn.videoOwnerChannelTitle ||
              'Unknown Artist'
          ),
          duration: parseISODuration(
            detail.contentDetails?.duration || 'PT0S'
          ),
          artworkUrl:
            thumbs.high?.url ||
            thumbs.medium?.url ||
            thumbs.default?.url ||
            null,
        };
      });

      const trackRecords = (
        await Promise.all(
          trackInputs.map((inp) => ensureTrack(inp).catch(() => null))
        )
      ).filter(Boolean);

      const last = await prisma.playlistTrack.findFirst({
        where: { playlistId: playlist.id },
        orderBy: { position: 'desc' },
      });
      const basePosition = last ? last.position + 1 : 0;

      let added = 0;
      if (trackRecords.length) {
        const createRes = await prisma.playlistTrack.createMany({
          data: trackRecords.map((t, idx) => ({
            playlistId: playlist.id,
            trackId: t.id,
            position: basePosition + idx,
          })),
          skipDuplicates: true,
        });
        added = createRes.count || 0;
      }

      if (!existed && added === 0) {
        await prisma.playlist
          .delete({ where: { id: playlist.id } })
          .catch(() => {});
        continue;
      }

      imported.push({ id: playlist.id, name: playlist.name, added });
      totalTracks += added;
    }

    res.json({
      data: {
        playlists: imported,
        totalTracks,
        playlistsFound: ytPlaylists.length,
      },
    });
  } catch (err) {
    if (err?.response?.status === 401 || err?.response?.status === 403) {
      return res.status(401).json({
        error: 'Google token invalid or missing YouTube permission',
      });
    }
    next(err);
  }
});

module.exports = router;