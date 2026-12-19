import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api from '../api/client';
import TrackRow from '../components/TrackRow';

export default function PlaylistDetail() {
  const { id } = useParams();
  const [playlist, setPlaylist] = useState(null);

  function load() {
    api.get(`/playlists/${id}`).then(({ data }) => setPlaylist(data.data));
  }

  useEffect(() => {
    load();
  }, [id]);

  async function removeTrack(track) {
    await api.delete(`/playlists/${id}/tracks/${track.audiusId}`);
    load();
  }

  if (!playlist) return <p className="muted">Loading...</p>;

  const tracks = playlist.items.map((i) => i.track);

  return (
    <section>
      <h1>{playlist.name}</h1>
      {playlist.description && <p className="muted">{playlist.description}</p>}

      <div className="track-list">
        {tracks.map((t, idx) => (
          <TrackRow
            key={t.audiusId}
            index={idx + 1}
            track={t}
            queue={tracks}
            onRemoved={removeTrack}
          />
        ))}
      </div>
    </section>
  );
}