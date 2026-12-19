import { useState } from 'react';
import api from '../api/client';
import { usePlayer } from '../context/PlayerContext';
import { useAuth } from '../context/AuthContext';

function fmt(sec) {
  const m = Math.floor((sec || 0) / 60);
  const s = Math.floor((sec || 0) % 60)
    .toString()
    .padStart(2, '0');
  return `${m}:${s}`;
}

export default function TrackRow({ track, queue = [track], index, onRemoved }) {
  const { playTrack, currentTrack, isPlaying, togglePlay } = usePlayer();
  const { user } = useAuth();
  const [fav, setFav] = useState(false);
  const [playlists, setPlaylists] = useState(null);
  const [showPicker, setShowPicker] = useState(false);

  const isCurrent = currentTrack?.audiusId === track.audiusId;

  function handlePlay() {
    if (isCurrent) {
      togglePlay();
    } else {
      playTrack(track, queue);
    }
  }

  async function toggleFavorite() {
    if (!user) return;
    try {
      if (fav) {
        await api.delete(`/favorites/${track.audiusId}`);
        setFav(false);
      } else {
        await api.post('/favorites', track);
        setFav(true);
      }
    } catch (err) {
      console.error(err);
    }
  }

  async function openPlaylistPicker() {
    if (!user) return;
    if (showPicker) {
      setShowPicker(false);
      return;
    }
    try {
      const { data } = await api.get('/playlists');
      setPlaylists(data.data);
      setShowPicker(true);
    } catch (err) {
      console.error(err);
    }
  }

  async function addToPlaylist(playlistId) {
    try {
      await api.post(`/playlists/${playlistId}/tracks`, track);
      setShowPicker(false);
    } catch (err) {
      console.error(err);
    }
  }

  return (
    <div className={`track-row ${isCurrent ? 'active' : ''}`}>
      <div className="track-index">
        {index ? <span>{index}</span> : null}
        <button className="row-play-btn" onClick={handlePlay}>
          {isCurrent && isPlaying ? '⏸' : '▶'}
        </button>
      </div>

      {track.artworkUrl ? (
        <img className="track-art" src={track.artworkUrl} alt={track.title} />
      ) : (
        <div className="track-art placeholder">🎵</div>
      )}

      <div className="track-info">
        <div className="track-title">{track.title}</div>
        <div className="track-artist">{track.artist}</div>
      </div>

      <span className="track-duration">{fmt(track.duration)}</span>

      {user && (
        <button className="icon-btn" onClick={toggleFavorite} title="Favorite">
          {fav ? '♥' : '♡'}
        </button>
      )}

      {user && !onRemoved && (
        <div className="playlist-picker-wrap">
          <button className="icon-btn" onClick={openPlaylistPicker} title="Add to playlist">
            ＋
          </button>
          {showPicker && (
            <div className="playlist-picker">
              {playlists && playlists.length > 0 ? (
                playlists.map((p) => (
                  <button key={p.id} onClick={() => addToPlaylist(p.id)}>
                    {p.name}
                  </button>
                ))
              ) : (
                <span className="muted">No playlists yet</span>
              )}
            </div>
          )}
        </div>
      )}

      {onRemoved && (
        <button className="icon-btn" onClick={() => onRemoved(track)} title="Remove">
          ✕
        </button>
      )}
    </div>
  );
}