import { useEffect, useState } from 'react';
import { usePlayer } from '../context/PlayerContext';
import { useAuth } from '../context/AuthContext';
import api from '../api/client';

function fmt(sec) {
  if (!sec || Number.isNaN(sec)) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60)
    .toString()
    .padStart(2, '0');
  return `${m}:${s}`;
}

const IconShuffle = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
    <path d="M10.59 9.17 5.41 4 4 5.41l5.17 5.17 1.42-1.41zM14.5 4l2.04 2.04L4 18.59 5.41 20 17.96 7.46 20 9.5V4h-5.5zm.33 9.41-1.41 1.41 3.13 3.13L14.5 20H20v-5.5l-2.04 2.04-3.13-3.13z" />
  </svg>
);

const IconPrev = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
    <path d="M6 6h2v12H6zm3.5 6 8.5 6V6z" />
  </svg>
);

const IconNext = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
    <path d="M6 18l8.5-6L6 6v12zM16 6v12h2V6h-2z" />
  </svg>
);

const IconPlay = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
    <path d="M8 5v14l11-7z" />
  </svg>
);

const IconPause = () => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">
    <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
  </svg>
);

const IconRepeat = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
    <path d="M7 7h10v3l4-4-4-4v3H5v6h2V7zm10 10H7v-3l-4 4 4 4v-3h12v-6h-2v4z" />
  </svg>
);

const IconMic = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
    <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.49 6-3.31 6-6.72h-1.7z" />
  </svg>
);

const IconVolume = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
    <path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 7.97v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z" />
  </svg>
);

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
    toggleLyrics,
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
  const [liked, setLiked] = useState(false);

  const isYouTube = currentTrack?.source === 'youtube';

  useEffect(() => {
    setLiked(false);
  }, [currentTrack?.audiusId]);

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

  async function toggleFavorite() {
    if (!user || !currentTrack) return;
    try {
      if (liked) {
        await api.delete(`/favorites/${currentTrack.audiusId}`);
        setLiked(false);
      } else {
        await api.post('/favorites', currentTrack);
        setLiked(true);
      }
    } catch (_) {}
  }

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

      {/* Left: Track Info */}
      <div className="player-left">
        {currentTrack ? (
          <>
            {currentTrack.artworkUrl && (
              <img
                className={`player-art ${isPlaying ? 'playing-art' : ''}`}
                src={currentTrack.artworkUrl}
                alt={currentTrack.title}
              />
            )}

            <div className="player-meta">
              <div className="player-title-row">
                {isPlaying && (
                  <span className="mini-equalizer">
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
                className={`icon-btn heart-btn ${liked ? 'liked' : ''}`}
                onClick={toggleFavorite}
                title={liked ? 'Remove from favorites' : 'Add to favorites'}
              >
                {liked ? '❤️' : '♡'}
              </button>
            )}
          </>
        ) : (
          <span className="muted">Pick a track to start listening</span>
        )}
      </div>

      {/* Center: Controls + Progress */}
      <div className="player-center">
        <div className="player-buttons">
          <button
            className={`ctrl-btn svg-btn ${shuffle ? 'active' : ''}`}
            onClick={toggleShuffle}
            title="Shuffle"
            aria-label="Shuffle"
          >
            <IconShuffle />
          </button>

          <button
            className="ctrl-btn svg-btn"
            onClick={playPrev}
            disabled={!currentTrack}
            title="Previous"
            aria-label="Previous"
          >
            <IconPrev />
          </button>

          <button
            className={`play-circle ${isPlaying ? 'playing' : ''}`}
            onClick={togglePlay}
            disabled={!currentTrack}
            title={isPlaying ? 'Pause' : 'Play'}
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? <IconPause /> : <IconPlay />}
          </button>

          <button
            className="ctrl-btn svg-btn"
            onClick={playNext}
            disabled={!currentTrack}
            title="Next"
            aria-label="Next"
          >
            <IconNext />
          </button>

          <button
            className={`ctrl-btn svg-btn ${repeat !== 'off' ? 'active' : ''}`}
            onClick={cycleRepeat}
            title={`Repeat: ${repeat}`}
            aria-label="Repeat"
          >
            <IconRepeat />
            {repeat === 'one' && <span className="repeat-one-badge">1</span>}
          </button>
        </div>

        <div className="progress-row">
          <span className="time">{fmt(progress)}</span>
          <input
            className="progress-slider"
            type="range"
            min={0}
            max={duration || 0}
            value={progress}
            onChange={(e) => seek(Number(e.target.value))}
          />
          <span className="time">{fmt(duration)}</span>
        </div>
      </div>

      {/* Right: Lyrics button + Volume */}
      <div className="player-right">
        <button
          type="button"
          className={`lyrics-pill-btn ${lyricsOpen ? 'active' : ''}`}
          onClick={toggleLyrics}
          title="Show lyrics"
          aria-label="Toggle Lyrics"
        >
          <IconMic />
          <span>Lyrics</span>
        </button>

        <button
          type="button"
          className="ctrl-btn svg-btn volume-btn"
          onClick={() => setVolume(volume > 0 ? 0 : 1)}
          title={volume > 0 ? 'Mute' : 'Unmute'}
          aria-label="Toggle Mute"
        >
          <IconVolume />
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