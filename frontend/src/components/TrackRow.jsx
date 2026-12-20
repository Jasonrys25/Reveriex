import { useEffect, useState } from 'react';
import api from '../api/client';
import { usePlayer } from '../context/PlayerContext';
import { useAuth } from '../context/AuthContext';
import {
  IconPlay,
  IconPause,
  IconHeart,
  IconPlus,
  IconClose,
  IconMusic,
} from './Icons';

function fmt(sec) {
  const m = Math.floor((sec || 0) / 60);
  const s = Math.floor((sec || 0) % 60)
    .toString()
    .padStart(2, '0');
  return `${m}:${s}`;
}

export default function TrackRow({
  track,
  queue = [track],
  index,
  onRemoved,
  contextQuery = '',
}) {
  const { playTrack, currentTrack, isPlaying, togglePlay } = usePlayer();
  const { user } = useAuth();

  const [fav, setFav] = useState(false);
  const [busyFav, setBusyFav] = useState(false);
  const [playlists, setPlaylists] = useState(null);
  const [showPicker, setShowPicker] = useState(false);
  const [addMsg, setAddMsg] = useState('');

  const fallbackArt = track.youtubeId
    ? `https://i.ytimg.com/vi/${track.youtubeId}/hqdefault.jpg`
    : '';

  const [imgSrc, setImgSrc] = useState(track.artworkUrl || fallbackArt || '');

  useEffect(() => {
    setImgSrc(track.artworkUrl || fallbackArt || '');
  }, [track.audiusId, track.artworkUrl, fallbackArt]);

  const isCurrent = currentTrack?.audiusId === track.audiusId;

  function handlePlay() {
    if (isCurrent) {
      togglePlay();
    } else {
      playTrack(track, queue, contextQuery);
    }
  }

  async function toggleFavorite() {
    if (!user || busyFav) return;

    setBusyFav(true);
    const next = !fav;
    setFav(next); // optimistic UI

    try {
      if (next) {
        await api.post('/favorites', track);
      } else {
        await api.delete(`/favorites/${encodeURIComponent(track.audiusId)}`);
      }
    } catch (err) {
      console.error('Favorite failed:', err?.response?.data || err);
      setFav(!next); // revert on failure
    } finally {
      setBusyFav(false);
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
      setPlaylists(data.data || []);
      setShowPicker(true);
    } catch (err) {
      console.error('Load playlists failed:', err?.response?.data || err);
    }
  }

  async function addToPlaylist(playlistId, playlistName) {
    try {
      await api.post(`/playlists/${playlistId}/tracks`, track);
      setShowPicker(false);
      setAddMsg(`Added to ${playlistName}`);
      setTimeout(() => setAddMsg(''), 2000);
    } catch (err) {
      console.error('Add to playlist failed:', err?.response?.data || err);
      alert(err?.response?.data?.error || 'Could not add to playlist');
    }
  }

  return (
    <div className={`track-row ${isCurrent ? 'active' : ''}`}>
      <div className="track-index">
        {isCurrent && isPlaying ? (
          <div className="equalizer" title="Now playing">
            <span />
            <span />
            <span />
          </div>
        ) : (
          <span className="index-num">{index}</span>
        )}

        <button className="row-play-btn" onClick={handlePlay} title="Play">
          {isCurrent && isPlaying ? (
            <IconPause size={16} />
          ) : (
            <IconPlay size={16} />
          )}
        </button>
      </div>

      {imgSrc ? (
        <img
          className={`track-art ${isCurrent && isPlaying ? 'spin-soft' : ''}`}
          src={imgSrc}
          alt={track.title}
          onError={() => {
            if (imgSrc !== fallbackArt) setImgSrc(fallbackArt);
            else setImgSrc('');
          }}
        />
      ) : (
        <div className="track-art placeholder">
          <IconMusic size={18} />
        </div>
      )}

      <div className="track-info">
        <div className="track-title">{track.title}</div>
        <div className="track-artist">{track.artist}</div>
      </div>

      {addMsg && <span className="added-toast">{addMsg}</span>}

      <span className="track-duration">{fmt(track.duration)}</span>

      {user && (
        <button
          type="button"
          className={`icon-btn heart-btn ${fav ? 'liked' : ''}`}
          onClick={toggleFavorite}
          disabled={busyFav}
          title={fav ? 'Remove from favorites' : 'Add to favorites'}
        >
          <IconHeart size={18} filled={fav} />
        </button>
      )}

      {user && !onRemoved && (
        <div className="playlist-picker-wrap">
          <button
            type="button"
            className="icon-btn plus-btn"
            onClick={openPlaylistPicker}
            title="Add to playlist"
          >
            <IconPlus size={18} />
          </button>

          {showPicker && (
            <div className="playlist-picker">
              {playlists && playlists.length > 0 ? (
                playlists.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => addToPlaylist(p.id, p.name)}
                  >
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
        <button
          type="button"
          className="icon-btn remove-btn"
          onClick={() => onRemoved(track)}
          title="Remove"
        >
          <IconClose size={16} />
        </button>
      )}
    </div>
  );
}