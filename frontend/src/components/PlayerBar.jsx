import { useEffect, useState } from 'react';
import { usePlayer } from '../context/PlayerContext';
import { useAuth } from '../context/AuthContext';
import api from '../api/client';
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
        await api.delete(`/favorites/${encodeURIComponent(currentTrack.audiusId)}`);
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
                <IconHeart size={18} filled={liked} />
              </button>
            )}
          </>
        ) : (
          <span className="muted">Pick a track to start listening</span>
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
            disabled={!currentTrack}
            title="Previous"
            aria-label="Previous"
          >
            <IconPrev size={20} />
          </button>

          <button
            className={`play-circle ${isPlaying ? 'playing' : ''}`}
            onClick={togglePlay}
            disabled={!currentTrack}
            title={isPlaying ? 'Pause' : 'Play'}
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? <IconPause size={22} /> : <IconPlay size={22} />}
          </button>

          <button
            className="ctrl-btn svg-btn"
            onClick={playNext}
            disabled={!currentTrack}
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

      <div className="player-right">
        <button
          type="button"
          className={`lyrics-pill-btn ${lyricsOpen ? 'active' : ''}`}
          onClick={toggleLyrics}
          title="Show lyrics"
          aria-label="Toggle Lyrics"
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