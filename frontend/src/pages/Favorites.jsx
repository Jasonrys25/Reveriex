import { useEffect, useState } from 'react';
import api from '../api/client';
import TrackRow from '../components/TrackRow';

export default function Favorites() {
  const [favs, setFavs] = useState([]);

  function load() {
    api.get('/favorites').then(({ data }) => setFavs(data.data));
  }

  useEffect(() => {
    load();
  }, []);

  async function remove(track) {
    await api.delete(`/favorites/${track.audiusId}`);
    load();
  }

  const tracks = favs.map((f) => f.track);

  return (
    <section>
      <h1>❤️ Favorites</h1>
      <div className="track-list">
        {tracks.map((t, idx) => (
          <TrackRow
            key={t.audiusId}
            index={idx + 1}
            track={t}
            queue={tracks}
            onRemoved={remove}
          />
        ))}
      </div>
    </section>
  );
}