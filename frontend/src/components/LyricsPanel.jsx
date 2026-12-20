import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useFavorites } from '../context/FavoritesContext';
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
    togglePlay,
    playNext,
    playPrev,
    seek,
    toggleShuffle,
    cycleRepeat,
  } = usePlayer();

  const { user } = useAuth();
  const { isFavorite, toggleFavorite } = useFavorites();
  const navigate = useNavigate();

  const [cache, setCache] = useState({});
  const [loading, setLoading] = useState(false);
  const [lyricOffset, setLyricOffset] = useState(0); // seconds added to lyric timestamps

  const activeLineRef = useRef(null);

  const currentId = currentTrack?.audiusId || null;
  const cached = currentId ? cache[currentId] : null;

  useEffect(() => {
    setLyricOffset(0);
  }, [currentId]);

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

  // Account for optional user adjustment (e.g. YouTube MV intro/outro)
  const adjustedProgress = Math.max(0, progress - lyricOffset);

  let activeIndex = -1;
  for (let i = 0; i < synced.length; i += 1) {
    if (adjustedProgress >= synced[i].time - 0.15) {
      activeIndex = i;
    } else {
      break;
    }
  }

  function scrollToActive(smooth = true) {
    if (!activeLineRef.current) return;
    activeLineRef.current.scrollIntoView({
      behavior: smooth ? 'smooth' : 'auto',
      block: 'center',
    });
  }

  // When maximizing, opening drawer, changing track, or lyrics finish loading,
  // immediately jump to the current active line.
  useEffect(() => {
    if (!lyricsOpen && !lyricsFullscreen) return;

    const t1 = setTimeout(() => scrollToActive(false), 40);
    const t2 = setTimeout(() => scrollToActive(true), 220);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
    };
  }, [lyricsFullscreen, lyricsOpen, currentId, synced.length]);

  useEffect(() => {
    if (!lyricsOpen && !lyricsFullscreen) return;
    if (activeIndex < 0) return;
    scrollToActive(true);
  }, [activeIndex, lyricsOpen, lyricsFullscreen]);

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

  const artwork =
    currentTrack.artworkUrl ||
    (currentTrack.youtubeId
      ? `https://i.ytimg.com/vi/${currentTrack.youtubeId}/hqdefault.jpg`
      : '');

  const liked = isFavorite(currentTrack.audiusId);

  async function handleLike() {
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

  function handleSeekLine(lineTime) {
    // If offset > 0, lyrics are delayed by offset, so actual audio time for line is lineTime + offset
    const targetTime = Math.max(0, lineTime + lyricOffset);
    seek(targetTime);
  }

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
            onClick={() => handleSeekLine(line.time)}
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

  const syncControls = (
    <div className="lyrics-sync-controls" title="Adjust lyric timing if the video has an intro/outro">
      <button
        type="button"
        className="sync-btn"
        onClick={() => setLyricOffset((o) => +(o - 0.5).toFixed(1))}
        title="Lyrics appear earlier"
      >
        −0.5s
      </button>
      <span className="sync-value">
        {lyricOffset === 0
          ? 'Synced'
          : `${lyricOffset > 0 ? '+' : ''}${lyricOffset.toFixed(1)}s`}
      </span>
      <button
        type="button"
        className="sync-btn"
        onClick={() => setLyricOffset((o) => +(o + 0.5).toFixed(1))}
        title="Delay lyrics (use if lyrics are ahead of audio)"
      >
        +0.5s
      </button>
    </div>
  );

  // FULLSCREEN LYRICS VIEW
  if (lyricsFullscreen) {
    return (
      <div className="lyrics-fullscreen">
        <div
          className="lyrics-fs-bg"
          style={artwork ? { backgroundImage: `url("${artwork}")` } : undefined}
        />
        <div className="lyrics-fs-overlay" />

        <header className="lyrics-fs-topbar">
          <button
            type="button"
            className="lyrics-fs-icon-btn"
            onClick={() => setLyricsFullscreen(false)}
            title="Back (Esc)"
          >
            <IconArrowLeft size={24} />
          </button>

          <div className="lyrics-fs-track-pill">
            {artwork && <img src={artwork} alt={currentTrack.title} />}
            <div className="lyrics-fs-pill-meta">
              <div className="lyrics-fs-pill-title">{currentTrack.title}</div>
              <div className="lyrics-fs-pill-artist">{currentTrack.artist}</div>
            </div>
          </div>

          <div className="lyrics-fs-top-right">
            {syncControls}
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

        <main className="lyrics-fs-main">
          <div className="lyrics-fs-lines">{renderLyricsContent()}</div>
        </main>

        <footer className="lyrics-fs-player">
          <div className="lyrics-fs-track-info">
            {artwork && (
              <img
                src={artwork}
                alt={currentTrack.title}
                className="lyrics-fs-art"
              />
            )}
            <div className="lyrics-fs-meta">
              <div className="lyrics-fs-track-title">{currentTrack.title}</div>
              <div className="lyrics-fs-track-artist">{currentTrack.artist}</div>
            </div>
            {user && (
              <button
                type="button"
                className={`lyrics-fs-icon-btn heart-btn ${liked ? 'liked' : ''}`}
                onClick={handleLike}
                title={liked ? 'Unlike' : 'Like'}
              >
                <IconHeart size={20} filled={liked} />
              </button>
            )}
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
                title={`Repeat: ${repeat}`}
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

  // DRAWER MODE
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

        <div className="lyrics-drawer-sync-row">{syncControls}</div>

        <div className="lyrics-body">{renderLyricsContent()}</div>
      </aside>
    </>
  );
}