import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { usePlayer } from '../context/PlayerContext';
import { useAuth } from '../context/AuthContext';
import { useFavorites } from '../context/FavoritesContext';
import {
  IconShuffle,
  IconPrev,
  IconNext,
  IconPlay,
  IconPause,
  IconRepeat,
  IconMic,
  IconVolume,
  IconHeart,
  IconVideo,
} from './Icons';

function fmt(sec) {
  if (!sec || Number.isNaN(sec)) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60)
    .toString()
    .padStart(2, '0');
  return `${m}:${s}`;
}

export default function PlayerBar() {
  const {
    currentTrack,
    isPlaying,
    progress,
    duration,
    volume,
    shuffle,
    repeat,
    lyricsOpen,
    lyricsFullscreen,
    setLyricsFullscreen,
    setLyricsOpen,
    videoMode,
    setVideoMode,
    audioRef,
    togglePlay,
    playNext,
    playPrev,
    seek,
    setVolume,
    setProgress,
    setDuration,
    toggleShuffle,
    cycleRepeat,
  } = usePlayer();

  const { user } = useAuth();
  const { isFavorite, toggleFavorite } = useFavorites();
  const navigate = useNavigate();

  const isYouTube = currentTrack?.source === 'youtube';
  const liked = currentTrack ? isFavorite(currentTrack.audiusId) : false;
  const isCenterVideo = isYouTube && videoMode === 'center';

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.volume = volume;

    if (!currentTrack || isYouTube) {
      el.pause();
      return;
    }

    if (isPlaying) el.play().catch(() => {});
    else el.pause();
  }, [currentTrack, isPlaying, isYouTube, audioRef, volume]);

  // Hide the entire player bar until a song is actually chosen
  if (!currentTrack) return null;

  async function handleLike() {
    if (!currentTrack) return;
    if (!user) {
      navigate('/auth');
      return;
    }
    try {
      await toggleFavorite(currentTrack);
    } catch (err) {
      alert(err?.response?.data?.error || err.message || 'Could not update favorite');
    }
  }

  function handleLyricsClick() {
    if (!currentTrack) return;
    setLyricsFullscreen(!lyricsFullscreen);
    if (lyricsOpen) setLyricsOpen(false);
    if (isCenterVideo) setVideoMode('sidebar');
  }

  function handleVideoClick() {
    if (!isYouTube) return;
    setVideoMode(isCenterVideo ? 'sidebar' : 'center');
  }

  const pct =
    duration > 0 ? Math.min(100, Math.max(0, (progress / duration) * 100)) : 0;

  return (
    <footer className="player-bar">
      <audio
        ref={audioRef}
        src={!isYouTube && currentTrack?.streamUrl ? currentTrack.streamUrl : undefined}
        onTimeUpdate={(e) => {
          if (!isYouTube) setProgress(e.currentTarget.currentTime);
        }}
        onLoadedMetadata={(e) => {
          if (!isYouTube) setDuration(e.currentTarget.duration);
        }}
        onEnded={() => {
          if (!isYouTube) playNext();
        }}
      />

      <div className="player-left">
        {currentTrack.artworkUrl ? (
          <img
            className={`player-art pixel-art ${isPlaying ? 'playing-art' : ''}`}
            src={currentTrack.artworkUrl}
            alt={currentTrack.title}
          />
        ) : (
          <div className="player-art placeholder pixel-art">♪</div>
        )}

        <div className="player-meta">
          <div className="player-title-row">
            {isPlaying && (
              <span className="mini-equalizer" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
            )}
            <div className="player-title">{currentTrack.title}</div>
          </div>
          <div className="player-artist">{currentTrack.artist}</div>
        </div>

        {user && (
          <button
            type="button"
            className={`row-action-btn heart-btn ${liked ? 'liked' : ''}`}
            onClick={handleLike}
            title={liked ? 'Remove from Liked Songs' : 'Like song'}
          >
            <IconHeart size={16} filled={liked} />
            <span>{liked ? 'Liked' : 'Like'}</span>
          </button>
        )}
      </div>

      <div className="player-center">
        <div className="player-buttons">
          <button
            className={`ctrl-btn svg-btn ${shuffle ? 'active' : ''}`}
            onClick={toggleShuffle}
            title="Shuffle"
            aria-label="Shuffle"
          >
            <IconShuffle size={19} />
          </button>

          <button
            className="ctrl-btn svg-btn"
            onClick={playPrev}
            title="Previous"
            aria-label="Previous"
          >
            <IconPrev size={20} />
          </button>

          <button
            className={`play-circle ${isPlaying ? 'playing' : ''}`}
            onClick={togglePlay}
            title={isPlaying ? 'Pause' : 'Play'}
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? <IconPause size={22} /> : <IconPlay size={22} />}
          </button>

          <button
            className="ctrl-btn svg-btn"
            onClick={playNext}
            title="Next"
            aria-label="Next"
          >
            <IconNext size={20} />
          </button>

          <button
            className={`ctrl-btn svg-btn ${repeat !== 'off' ? 'active' : ''}`}
            onClick={cycleRepeat}
            title={`Repeat: ${repeat}`}
            aria-label="Repeat"
          >
            <IconRepeat size={19} />
            {repeat === 'one' && <span className="repeat-one-badge">1</span>}
          </button>
        </div>

        <div className="progress-row">
          <span className="time">{fmt(progress)}</span>
          <div className="xp-slider-wrap">
            <div className="xp-slider-fill" style={{ width: `${pct}%` }} />
            <input
              className="progress-slider xp-slider-input"
              type="range"
              min={0}
              max={duration || 0}
              value={progress}
              onChange={(e) => seek(Number(e.target.value))}
            />
          </div>
          <span className="time">{fmt(duration)}</span>
        </div>
      </div>

      <div className="player-right">
        {isYouTube && (
          <button
            type="button"
            className={`lyrics-pill-btn video-pill-btn ${
              isCenterVideo ? 'active' : ''
            }`}
            onClick={handleVideoClick}
            title={isCenterVideo ? 'Move video to sidebar' : 'Show video in center'}
            aria-label="Toggle Center Video"
          >
            <IconVideo size={16} />
            <span>Video</span>
          </button>
        )}

        <button
          type="button"
          className={`lyrics-pill-btn ${lyricsFullscreen || lyricsOpen ? 'active' : ''}`}
          onClick={handleLyricsClick}
          title="Full screen lyrics"
          aria-label="Toggle Full Screen Lyrics"
        >
          <IconMic size={16} />
          <span>Lyrics</span>
        </button>

        <button
          type="button"
          className="ctrl-btn svg-btn volume-btn"
          onClick={() => setVolume(volume > 0 ? 0 : 1)}
          title={volume > 0 ? 'Mute' : 'Unmute'}
          aria-label="Toggle Mute"
        >
          <IconVolume size={20} />
        </button>

        <input
          className="volume-slider"
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={volume}
          onChange={(e) => setVolume(Number(e.target.value))}
        />
      </div>
    </footer>
  );
}