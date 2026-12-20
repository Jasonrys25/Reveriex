import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import api from '../api/client';
import TrackRow from '../components/TrackRow';
import { IconPlay, IconMusic } from '../components/Icons';
import { usePlayer } from '../context/PlayerContext';

export default function PlaylistDetail() {
  const { id } = useParams();
  const { playTrack } = usePlayer();
  const [playlist, setPlaylist] = useState(null);

  function load() {
    api
      .get(`/playlists/${id}`)
      .then(({ data }) => setPlaylist(data.data))
      .catch(() => {});
  }

  useEffect(() => {
    load();
  }, [id]);

  async function removeTrack(track) {
    await api.delete(
      `/playlists/${id}/tracks/${encodeURIComponent(track.audiusId)}`
    );
    load();
  }

  if (!playlist) return <p className="muted">Loading...</p>;

  const tracks = playlist.items.map((i) => ({
    ...i.track,
    source: i.track.source || 'youtube',
    youtubeId:
      i.track.youtubeId ||
      (String(i.track.audiusId || '').startsWith('youtube:')
        ? String(i.track.audiusId).replace(/^youtube:/, '')
        : null),
  }));

  return (
    <section>
      <div className="section-head">
        <div>
          <div className="section-eyebrow">Playlist</div>
          <h1>{playlist.name}</h1>
          {playlist.description && (
            <p className="muted">{playlist.description}</p>
          )}
        </div>

        {tracks.length > 0 && (
          <button
            className="hero-play-btn"
            onClick={() => playTrack(tracks[0], tracks, playlist.name)}
          >
            <IconPlay size={18} />
            <span>Play All</span>
          </button>
        )}
      </div>

      {!tracks.length ? (
        <div className="np-empty">
          <div className="np-placeholder-art">
            <IconMusic size={40} />
          </div>
          <h3>No tracks yet</h3>
          <p className="muted">
            Search music and click <strong>Playlist</strong> on any song to add it here.
          </p>
        </div>
      ) : (
        <div className="track-list">
          {tracks.map((t, idx) => (
            <TrackRow
              key={t.audiusId}
              index={idx + 1}
              track={t}
              queue={tracks}
              onRemoved={removeTrack}
              contextQuery={playlist.name}
            />
          ))}
        </div>
      )}
    </section>
  );
}