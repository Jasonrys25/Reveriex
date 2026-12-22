import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useFavorites } from '../context/FavoritesContext';
import { usePlayer } from '../context/PlayerContext';
import {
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

function cleanLyricText(text) {
  return String(text || '')
    .replace(/<[^>]+>/g, '')
    .trim();
}

function buildTokensFromYouTubeWords(words) {
  if (!Array.isArray(words) || words.length === 0) return [];

  const tokens = [];
  words.forEach((w, i) => {
    const text = cleanLyricText(w.text);
    if (!text) return;

    const start = Number(w.start) || 0;
    const end = Number(w.end) || start + 0.4;

    tokens.push({
      text,
      isSpace: false,
      start,
      end: end > start ? end : start + 0.3,
    });

    if (i < words.length - 1) {
      tokens.push({
        text: ' ',
        isSpace: true,
        start: end,
        end,
      });
    }
  });

  return tokens;
}

function buildWordTokens(lineText, lineStart, nextLineStart, trackDuration) {
  const cleaned = cleanLyricText(lineText);
  if (!cleaned) return [];

  const rawTokens = cleaned.split(/(\s+)/);
  const words = rawTokens.filter((t) => t.trim().length > 0);
  if (!words.length) return [];

  const estimated = Math.max(1.25, Math.min(7.5, cleaned.length * 0.125));

  let lineEnd;
  if (typeof nextLineStart === 'number' && nextLineStart > lineStart) {
    const gap = nextLineStart - lineStart;
    lineEnd = lineStart + Math.min(gap * 0.92, estimated);
  } else if (trackDuration > lineStart) {
    lineEnd = Math.min(trackDuration, lineStart + estimated);
  } else {
    lineEnd = lineStart + estimated;
  }

  if (lineEnd <= lineStart) lineEnd = lineStart + 0.8;
  const totalDur = lineEnd - lineStart;

  if (words.length === 1 && words[0].length > 5) {
    const chars = Array.from(words[0]);
    const totalWeight = chars.length || 1;
    let cursor = lineStart;
    return chars.map((ch) => {
      const dur = totalDur / totalWeight;
      const start = cursor;
      const end = start + dur;
      cursor = end;
      return { text: ch, isSpace: false, start, end };
    });
  }

  const totalWeight =
    words.reduce((sum, w) => sum + Math.max(1, w.length), 0) || 1;
  let cursor = lineStart;
  const tokens = [];

  for (const part of rawTokens) {
    if (!part) continue;
    if (/^\s+$/.test(part)) {
      tokens.push({ text: part, isSpace: true, start: cursor, end: cursor });
    } else {
      const weight = Math.max(1, part.length);
      const dur = (weight / totalWeight) * totalDur;
      const start = cursor;
      const end = start + dur;
      tokens.push({ text: part, isSpace: false, start, end });
      cursor = end;
    }
  }

  return tokens;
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
  const [lyricOffset, setLyricOffset] = useState(0);

  const activeLineRef = useRef(null);
  const scrollContainerRef = useRef(null);

  const currentId = currentTrack?.audiusId || null;
  const cached = currentId ? cache[currentId] : null;

  function toggleFullscreen() {
    setLyricsFullscreen(!lyricsFullscreen);
  }

  useEffect(() => {
    setLyricOffset(0);
  }, [currentId]);

  // Fetch lyrics (Step 3: pass youtubeId)
  useEffect(() => {
    if (!currentTrack || !currentId) return;
    if (cache[currentId]) return;

    let cancelled = false;
    setLoading(true);

    const artist = (currentTrack.artist || '').trim();
    const title = (currentTrack.title || '').trim();
    const youtubeId =
      currentTrack.youtubeId ||
      (String(currentTrack.audiusId || '').startsWith('youtube:')
        ? String(currentTrack.audiusId).replace(/^youtube:/, '')
        : '');

    api
      .get('/lyrics', {
        params: {
          artist,
          title,
          duration: currentTrack.duration || 0,
          youtubeId,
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

  const adjustedProgress = Math.max(0, progress - lyricOffset);

  let activeIndex = -1;
  for (let i = 0; i < synced.length; i += 1) {
    const lineStart = synced[i].time;
    const lineEnd = synced[i].end;

    if (adjustedProgress >= lineStart - 0.15) {
      if (typeof lineEnd === 'number' && adjustedProgress > lineEnd + 1.2) {
        // If captions have an explicit end time and the current time is well past it,
        // still keep the latest started line as active unless a newer line exists.
        activeIndex = i;
      } else {
        activeIndex = i;
      }
    } else {
      break;
    }
  }

  function scrollToActive(smooth = true) {
    if (!activeLineRef.current) return;
    activeLineRef.current.scrollIntoView({
      behavior: smooth ? 'smooth' : 'auto',
      block: 'center',
      inline: 'center',
    });
  }

  useEffect(() => {
    if (!lyricsOpen && !lyricsFullscreen) return;

    const t1 = setTimeout(() => scrollToActive(false), 50);
    const t2 = setTimeout(() => scrollToActive(true), 260);
    const t3 = setTimeout(() => scrollToActive(true), 600);

    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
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
      alert(
        err?.response?.data?.error ||
          err.message ||
          'Could not update favorite'
      );
    }
  }

  function handleSeekLine(lineTime) {
    const targetTime = Math.max(0, lineTime + lyricOffset);
    seek(targetTime);
  }

  // Step 4: prefer real YouTube word timings if present, otherwise estimate
  function renderKaraokeLine(line, idx) {
    const nextLine = synced[idx + 1];
    const nextTime = nextLine ? nextLine.time : null;

    let tokens = [];

    if (Array.isArray(line.words) && line.words.length > 0) {
      tokens = buildTokensFromYouTubeWords(line.words);
    } else {
      tokens = buildWordTokens(
        line.text,
        line.time,
        nextTime,
        duration || currentTrack.duration || 0
      );
    }

    let currentWordIdx = -1;
    if (tokens.length) {
      for (let i = 0; i < tokens.length; i += 1) {
        if (tokens[i].isSpace) continue;
        if (adjustedProgress >= tokens[i].start - 0.05) {
          currentWordIdx = i;
        }
      }

      const lastWord = tokens[tokens.length - 1];
      if (lastWord && adjustedProgress >= lastWord.end) {
        currentWordIdx = tokens.length;
      }
    }

    return tokens.map((tok, tIdx) => {
      if (tok.isSpace) {
        return <span key={tIdx}>{tok.text}</span>;
      }

      let state = 'upcoming';
      if (currentWordIdx >= tokens.length || adjustedProgress >= tok.end) {
        state = 'sung';
      } else if (tIdx === currentWordIdx) {
        state = 'current';
      } else if (adjustedProgress >= tok.start) {
        state = 'current';
      }

      return (
        <span
          key={tIdx}
          className={`karaoke-word ${state} ${
            lyricsFullscreen ? 'fs-karaoke-word' : ''
          }`}
        >
          {tok.text}
        </span>
      );
    });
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
        return synced.map((line, idx) => {
          const isActive = idx === activeIndex;
          return (
            <p
              key={idx}
              ref={isActive ? activeLineRef : null}
              className={`lyric-line ${isActive ? 'active' : ''} ${
                lyricsFullscreen ? 'fullscreen-line' : ''
              } ${isActive ? 'karaoke-active-line' : ''}`}
              onClick={() => handleSeekLine(line.time)}
              title="Jump to this timestamp"
            >
              {isActive ? (
                renderKaraokeLine(line, idx)
              ) : (
                cleanLyricText(line.text)
              )}
            </p>
          );
        });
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
    <div
      className="lyrics-sync-controls"
      title="Adjust lyric timing if the video has an intro/outro"
    >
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
          <div className="lyrics-fs-top-left">
            <button
              type="button"
              className="lyrics-fs-icon-btn"
              onClick={() => setLyricsFullscreen(false)}
              title="Back (Esc)"
            >
              <IconArrowLeft size={24} />
            </button>
          </div>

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

        <main className="lyrics-fs-main" ref={scrollContainerRef}>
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

  // SIDE DRAWER MODE
  if (!lyricsOpen) return null;

  return (
    <>
      <div className="lyrics-backdrop" onClick={() => setLyricsOpen(false)} />

      <aside className="lyrics-drawer open" aria-label="Lyrics">
        <div className="lyrics-drawer-header">
          <div className="lyrics-drawer-heading">
            <div className="lyrics-drawer-title">Live Lyrics</div>
            <div className="lyrics-drawer-track">{currentTrack.title}</div>
            <div className="lyrics-drawer-artist">{currentTrack.artist}</div>
          </div>

          <div className="lyrics-drawer-actions">
            <button
              type="button"
              className="lyrics-close-btn"
              onClick={toggleFullscreen}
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