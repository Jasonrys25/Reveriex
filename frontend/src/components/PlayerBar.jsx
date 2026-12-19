import { useEffect } from 'react';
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

export default function PlayerBar() {
  const {
    currentTrack,
    isPlaying,
    progress,
    duration,
    volume,
    shuffle,
    repeat,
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

  const isYouTube = currentTrack?.source === 'youtube';

  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    el.volume = volume;

    if (!currentTrack || isYouTube) {
      el.pause();
      return;
    }

    if (isPlaying) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, [currentTrack, isPlaying, isYouTube, audioRef, volume]);

  async function favoriteCurrent() {
    if (!user || !currentTrack) return;
    try {
      await api.post('/favorites', currentTrack);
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
              <img className="player-art" src={currentTrack.artworkUrl} alt={currentTrack.title} />
            )}
            <div className="player-meta">
              <div className="player-title">{currentTrack.title}</div>
              <div className="player-artist">{currentTrack.artist}</div>
            </div>
            {user && (
              <button className="icon-btn subtle" onClick={favoriteCurrent} title="Add to favorites">
                ♡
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
            className={`ctrl-btn ${shuffle ? 'active' : ''}`}
            onClick={toggleShuffle}
            title="Shuffle"
          >
            ⤨
          </button>
          <button className="ctrl-btn" onClick={playPrev} disabled={!currentTrack} title="Previous">
            ⏮
          </button>
          <button className="play-circle" onClick={togglePlay} disabled={!currentTrack}>
            {isPlaying ? '⏸' : '▶'}
          </button>
          <button className="ctrl-btn" onClick={playNext} disabled={!currentTrack} title="Next">
            ⏭
          </button>
          <button
            className={`ctrl-btn ${repeat !== 'off' ? 'active' : ''}`}
            onClick={cycleRepeat}
            title={`Repeat: ${repeat}`}
          >
            {repeat === 'one' ? '🔂' : '🔁'}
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
        <span className="icon-btn subtle">🎤</span>
        <span className="icon-btn subtle">☰</span>
        <span className="volume-icon">🔊</span>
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