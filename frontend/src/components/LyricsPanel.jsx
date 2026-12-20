import { useEffect, useRef, useState } from 'react';
import api from '../api/client';
import { usePlayer } from '../context/PlayerContext';
import {
  IconMic,
  IconClose,
  IconMusic,
  IconArrowLeft,
  IconPlay,
  IconPause,
  IconPrev,
  IconNext,
  IconShuffle,
  IconRepeat,
  IconMaximize,
  IconMinimize,
} from './Icons';

function fmt(sec) {
  if (!sec || Number.isNaN(sec)) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60)
    .toString()
    .padStart(2, '0');
  return `${m}:${s}`;
}

export default function LyricsPanel() {
  const {
    currentTrack,
    progress,
    duration,
    isPlaying,
    shuffle,
    repeat,
    lyricsOpen,
    setLyricsOpen,
    lyricsFullscreen,
    setLyricsFullscreen,
    toggleLyricsFullscreen,
    togglePlay,
    playNext,
    playPrev,
    seek,
    toggleShuffle,
    cycleRepeat,
  } = usePlayer();

  const [cache, setCache] = useState({});
  const [loading, setLoading] = useState(false);
  const activeLineRef = useRef(null);

  const currentId = currentTrack?.audiusId || null;
  const cached = currentId ? cache[currentId] : null;

  useEffect(() => {
    if (!currentTrack || !currentId) return;
    if (cache[currentId]) return;

    let cancelled = false;
    setLoading(true);

    const artist = (currentTrack.artist || '').trim();
    const title = (currentTrack.title || '').trim();

    api
      .get('/lyrics', {
        params: {
          artist,
          title,
          duration: currentTrack.duration || 0,
          q: `${title} ${artist}`.trim(),
        },
      })
      .then(({ data }) => {
        if (!cancelled) {
          setCache((prev) => ({ ...prev, [currentId]: data }));
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setCache((prev) => ({
            ...prev,
            [currentId]: {
              found: false,
              synced: [],
              plain: '',
              error:
                err?.response?.data?.error ||
                'Could not load lyrics for this track.',
            },
          }));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [currentId, currentTrack, cache]);

  const synced = cached?.synced || [];
  const activeIndex = synced.reduce((acc, line, idx) => {
    return progress >= line.time ? idx : acc;
  }, -1);

  useEffect(() => {
    if (activeLineRef.current) {
      activeLineRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  }, [activeIndex, lyricsOpen, lyricsFullscreen]);

  // Close fullscreen on Escape
  useEffect(() => {
    if (!lyricsFullscreen) return;
    function onKey(e) {
      if (e.key === 'Escape') setLyricsFullscreen(false);
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lyricsFullscreen, setLyricsFullscreen]);

  function retry() {
    if (!currentId) return;
    setCache((prev) => {
      const next = { ...prev };
      delete next[currentId];
      return next;
    });
  }

  if (!currentTrack) return null;

  const renderLyricsContent = () => {
    if (loading && !cached) {
      return (
        <div className="lyrics-loading">
          <span className="spinner" />
          <span>Finding lyrics...</span>
        </div>
      );
    }

    if (cached?.error) {
      return (
        <div className="lyrics-empty">
          <div className="lyrics-empty-icon">
            <IconMusic size={34} />
          </div>
          <p>{cached.error}</p>
          <button className="btn-animated" onClick={retry}>
            Try again
          </button>
        </div>
      );
    }

    if (cached && !cached.error) {
      if (cached.instrumental) {
        return (
          <div className="lyrics-empty">
            <div className="lyrics-empty-icon">
              <IconMusic size={34} />
            </div>
            <p>Instrumental track — no lyrics available</p>
          </div>
        );
      }

      if (synced.length > 0) {
        return synced.map((line, idx) => (
          <p
            key={idx}
            ref={idx === activeIndex ? activeLineRef : null}
            className={`lyric-line ${idx === activeIndex ? 'active' : ''} ${
              lyricsFullscreen ? 'fullscreen-line' : ''
            }`}
            onClick={() => seek(line.time)}
            title="Jump to this timestamp"
          >
            {line.text}
          </p>
        ));
      }

      if (cached.plain) {
        return cached.plain.split('\n').map((l, idx) => (
          <p
            key={idx}
            className={`lyric-line ${lyricsFullscreen ? 'fullscreen-line' : ''}`}
          >
            {l}
          </p>
        ));
      }

      return (
        <div className="lyrics-empty">
          <div className="lyrics-empty-icon">
            <IconMusic size={34} />
          </div>
          <p>No lyrics found for this track.</p>
          <button className="btn-animated" onClick={retry}>
            Retry
          </button>
        </div>
      );
    }

    return null;
  };

  // FULLSCREEN APPLE MUSIC / SPOTIFY-STYLE LYRICS VIEW
  if (lyricsFullscreen) {
    return (
      <div className="lyrics-fullscreen">
        <div className="lyrics-fs-bg" />

        <header className="lyrics-fs-topbar">
          <button
            type="button"
            className="lyrics-fs-icon-btn"
            onClick={() => setLyricsFullscreen(false)}
            title="Exit full screen"
          >
            <IconArrowLeft size={24} />
          </button>

          <div className="lyrics-fs-title">
            <span>Lyrics</span>
          </div>

          <div className="lyrics-fs-top-right">
            <button
              type="button"
              className="lyrics-fs-icon-btn"
              onClick={() => setLyricsFullscreen(false)}
              title="Minimize"
            >
              <IconMinimize size={22} />
            </button>
          </div>
        </header>

        <main className="lyrics-fs-main">{renderLyricsContent()}</main>

        <footer className="lyrics-fs-player">
          <div className="lyrics-fs-track-info">
            {currentTrack.artworkUrl && (
              <img
                src={currentTrack.artworkUrl}
                alt={currentTrack.title}
                className="lyrics-fs-art"
              />
            )}
            <div className="lyrics-fs-meta">
              <div className="lyrics-fs-track-title">{currentTrack.title}</div>
              <div className="lyrics-fs-track-artist">{currentTrack.artist}</div>
            </div>
          </div>

          <div className="lyrics-fs-controls">
            <div className="lyrics-fs-buttons">
              <button
                type="button"
                className={`lyrics-fs-icon-btn ${shuffle ? 'active' : ''}`}
                onClick={toggleShuffle}
                title="Shuffle"
              >
                <IconShuffle size={20} />
              </button>

              <button
                type="button"
                className="lyrics-fs-icon-btn"
                onClick={playPrev}
                title="Previous"
              >
                <IconPrev size={22} />
              </button>

              <button
                type="button"
                className="lyrics-fs-play-btn"
                onClick={togglePlay}
                title={isPlaying ? 'Pause' : 'Play'}
              >
                {isPlaying ? <IconPause size={24} /> : <IconPlay size={24} />}
              </button>

              <button
                type="button"
                className="lyrics-fs-icon-btn"
                onClick={playNext}
                title="Next"
              >
                <IconNext size={22} />
              </button>

              <button
                type="button"
                className={`lyrics-fs-icon-btn ${repeat !== 'off' ? 'active' : ''}`}
                onClick={cycleRepeat}
                title="Repeat"
              >
                <IconRepeat size={20} />
              </button>
            </div>

            <div className="lyrics-fs-progress-row">
              <span>{fmt(progress)}</span>
              <input
                type="range"
                min={0}
                max={duration || 0}
                value={progress}
                onChange={(e) => seek(Number(e.target.value))}
              />
              <span>{fmt(duration)}</span>
            </div>
          </div>

          <div className="lyrics-fs-close-wrap">
            <button
              type="button"
              className="lyrics-fs-icon-btn"
              onClick={() => setLyricsFullscreen(false)}
              title="Exit fullscreen lyrics"
            >
              <IconClose size={22} />
            </button>
          </div>
        </footer>
      </div>
    );
  }

  // SIDE DRAWER MODE
  if (!lyricsOpen) return null;

  return (
    <>
      <div className="lyrics-backdrop" onClick={() => setLyricsOpen(false)} />

      <aside className="lyrics-drawer open" aria-label="Lyrics">
        <div className="lyrics-drawer-header">
          <div className="lyrics-drawer-heading">
            <div className="lyrics-drawer-title">
              <IconMic size={16} />
              <span>Live Lyrics</span>
            </div>
            <div className="lyrics-drawer-track">{currentTrack.title}</div>
            <div className="lyrics-drawer-artist">{currentTrack.artist}</div>
          </div>

          <div className="lyrics-drawer-actions">
            <button
              type="button"
              className="lyrics-close-btn"
              onClick={toggleLyricsFullscreen}
              title="Full screen lyrics"
            >
              <IconMaximize size={15} />
            </button>
            <button
              type="button"
              className="lyrics-close-btn"
              onClick={() => setLyricsOpen(false)}
              title="Close lyrics"
            >
              <IconClose size={16} />
            </button>
          </div>
        </div>

        <div className="lyrics-body">{renderLyricsContent()}</div>
      </aside>
    </>
  );
}