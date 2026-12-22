import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/client';
import { usePlayer } from '../context/PlayerContext';
import { useAuth } from '../context/AuthContext';
import { useFavorites } from '../context/FavoritesContext';
import { useToast } from './ToastContext';
import {
  IconPlay,
  IconPause,
  IconHeart,
  IconPlus,
  IconClose,
  IconMusic,
  IconMore,
  IconNext,
  IconSearch,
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
  const {
    playTrack,
    currentTrack,
    isPlaying,
    togglePlay,
    addToQueue,
  } = usePlayer();
  const { user } = useAuth();
  const { isFavorite, toggleFavorite } = useFavorites();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [playlists, setPlaylists] = useState([]);
  const [showPicker, setShowPicker] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [creating, setCreating] = useState(false);
  const [msg, setMsg] = useState('');

  const pickerWrapRef = useRef(null);
  const moreWrapRef = useRef(null);

  const fallbackArt = track.youtubeId
    ? `https://i.ytimg.com/vi/${track.youtubeId}/hqdefault.jpg`
    : '';

  const [imgSrc, setImgSrc] = useState(track.artworkUrl || fallbackArt || '');

  useEffect(() => {
    setImgSrc(track.artworkUrl || fallbackArt || '');
  }, [track.audiusId, track.artworkUrl, fallbackArt]);

  useEffect(() => {
    function onDown(e) {
      if (pickerWrapRef.current && !pickerWrapRef.current.contains(e.target)) {
        setShowPicker(false);
      }
      if (moreWrapRef.current && !moreWrapRef.current.contains(e.target)) {
        setShowMore(false);
      }
    }
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  const isCurrent = currentTrack?.audiusId === track.audiusId;
  const liked = isFavorite(track.audiusId);

  function showLocalToast(text) {
    setMsg(text);
    setTimeout(() => setMsg(''), 1800);
  }

  function handlePlay() {
    if (isCurrent) {
      togglePlay();
    } else {
      playTrack(track, queue, contextQuery);
    }
  }

  async function handleLike() {
    if (!user) {
      navigate('/auth');
      return;
    }
    try {
      const nowLiked = await toggleFavorite(track);
      showLocalToast(nowLiked ? 'Liked' : 'Unliked');
    } catch (err) {
      toast(err?.response?.data?.error || err.message || 'Could not update favorite', 'error');
    }
  }

  async function openPlaylistPicker() {
    if (!user) {
      navigate('/auth');
      return;
    }
    setShowMore(false);
    if (showPicker) {
      setShowPicker(false);
      return;
    }
    try {
      const { data } = await api.get('/playlists');
      setPlaylists(Array.isArray(data?.data) ? data.data : []);
      setShowPicker(true);
    } catch (err) {
      toast(err?.response?.data?.error || 'Could not load playlists', 'error');
    }
  }

  async function addToPlaylist(playlistId, playlistName) {
    try {
      await api.post(`/playlists/${playlistId}/tracks`, track);
      setShowPicker(false);
      window.dispatchEvent(new Event('playlists-updated'));
      showLocalToast(`Added to ${playlistName}`);
    } catch (err) {
      toast(err?.response?.data?.error || 'Could not add to playlist', 'error');
    }
  }

  async function createAndAdd(e) {
    e.preventDefault();
    const name = newPlaylistName.trim();
    if (!name || creating) return;

    setCreating(true);
    try {
      const { data } = await api.post('/playlists', { name });
      const playlist = data.data;
      await api.post(`/playlists/${playlist.id}/tracks`, track);
      setPlaylists((prev) => [playlist, ...prev]);
      setNewPlaylistName('');
      setShowPicker(false);
      window.dispatchEvent(new Event('playlists-updated'));
      showLocalToast(`Added to "${playlist.name}"`);
    } catch (err) {
      toast(err?.response?.data?.error || 'Could not create playlist', 'error');
    } finally {
      setCreating(false);
    }
  }

  function queueAction(position) {
    const res = addToQueue(track, position);
    if (res?.started) {
      showLocalToast(position === 'next' ? 'Playing next' : 'Added to queue');
    } else if (res?.duplicate) {
      showLocalToast('Already in queue');
    } else if (position === 'next') {
      showLocalToast('Playing next');
    } else {
      showLocalToast('Added to queue');
    }
    setShowMore(false);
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
          className="track-art"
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

      {msg && <span className="added-toast">{msg}</span>}

      <span className="track-duration">{fmt(track.duration)}</span>

      <div className="track-actions">
        {user && (
          <button
            type="button"
            className={`row-action-btn heart-btn ${liked ? 'liked' : ''}`}
            onClick={handleLike}
            title={liked ? 'Remove from Liked Songs' : 'Like song'}
          >
            <IconHeart size={15} filled={liked} />
            <span>{liked ? 'Liked' : 'Like'}</span>
          </button>
        )}

        {user && !onRemoved && (
          <div className="playlist-picker-wrap" ref={pickerWrapRef}>
            <button
              type="button"
              className="row-action-btn"
              onClick={openPlaylistPicker}
              title="Add to playlist"
            >
              <IconPlus size={15} />
              <span>Playlist</span>
            </button>

            {showPicker && (
              <div className="playlist-picker">
                {playlists.length > 0 ? (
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
                  <span className="muted picker-empty">No playlists yet</span>
                )}

                <form onSubmit={createAndAdd} className="picker-create-form">
                  <input
                    value={newPlaylistName}
                    onChange={(e) => setNewPlaylistName(e.target.value)}
                    placeholder="New playlist..."
                  />
                  <button type="submit" disabled={creating}>
                    {creating ? '...' : 'Add'}
                  </button>
                </form>
              </div>
            )}
          </div>
        )}

        <div className="more-menu-wrap" ref={moreWrapRef}>
          <button
            type="button"
            className="icon-btn more-btn"
            onClick={() => {
              setShowMore((v) => !v);
              setShowPicker(false);
            }}
            title="More options"
          >
            <IconMore size={18} />
          </button>

          {showMore && (
            <div className="more-menu">
              <button type="button" onClick={() => queueAction('next')}>
                <IconNext size={15} />
                <span>Play Next</span>
              </button>
              <button type="button" onClick={() => queueAction('end')}>
                <IconPlus size={15} />
                <span>Add to Queue</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowMore(false);
                  navigate(
                    `/search?q=${encodeURIComponent(
                      track.artist || track.title || ''
                    )}`
                  );
                }}
              >
                <IconSearch size={15} />
                <span>Find Artist</span>
              </button>
            </div>
          )}
        </div>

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
    </div>
  );
}