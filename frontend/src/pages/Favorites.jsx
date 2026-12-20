import { useEffect, useState } from 'react';
import api from '../api/client';
import TrackRow from '../components/TrackRow';
import { IconHeart } from '../components/Icons';

export default function Favorites() {
  const [favs, setFavs] = useState([]);
  const [loading, setLoading] = useState(true);

  function load() {
    setLoading(true);
    api
      .get('/favorites')
      .then(({ data }) => setFavs(Array.isArray(data?.data) ? data.data : []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
  }, []);

  async function remove(track) {
    await api.delete(`/favorites/${encodeURIComponent(track.audiusId)}`);
    load();
  }

  const tracks = favs.map((f) => ({
    ...f.track,
    source: f.track.source || 'youtube',
    youtubeId:
      f.track.youtubeId ||
      (String(f.track.audiusId || '').startsWith('youtube:')
        ? String(f.track.audiusId).replace(/^youtube:/, '')
        : null),
  }));

  return (
    <section>
      <h1 className="heading-with-icon">
        <IconHeart size={24} filled />
        <span>Liked Songs</span>
      </h1>

      {loading ? (
        <p className="muted">Loading...</p>
      ) : tracks.length === 0 ? (
        <p className="muted">No liked songs yet. Click Like on any track.</p>
      ) : (
        <div className="track-list">
          {tracks.map((t, idx) => (
            <TrackRow
              key={t.audiusId}
              index={idx + 1}
              track={t}
              queue={tracks}
              onRemoved={remove}
              contextQuery="liked songs"
            />
          ))}
        </div>
      )}
    </section>
  );
}