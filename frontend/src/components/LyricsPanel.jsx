import { useEffect, useRef, useState } from 'react';
import api from '../api/client';
import { usePlayer } from '../context/PlayerContext';
import { IconMic, IconClose, IconMusic } from './Icons';

export default function LyricsPanel() {
  const { currentTrack, progress, lyricsOpen, setLyricsOpen, seek } = usePlayer();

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
    if (lyricsOpen && activeLineRef.current) {
      activeLineRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  }, [activeIndex, lyricsOpen]);

  function retry() {
    if (!currentId) return;
    setCache((prev) => {
      const next = { ...prev };
      delete next[currentId];
      return next;
    });
  }

  if (!lyricsOpen || !currentTrack) return null;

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

          <button
            type="button"
            className="lyrics-close-btn"
            onClick={() => setLyricsOpen(false)}
            title="Close lyrics"
          >
            <IconClose size={16} />
          </button>
        </div>

        <div className="lyrics-body">
          {loading && !cached && (
            <div className="lyrics-loading">
              <span className="spinner" />
              <span>Finding lyrics...</span>
            </div>
          )}

          {cached?.error && (
            <div className="lyrics-empty">
              <div className="lyrics-empty-icon">
                <IconMusic size={34} />
              </div>
              <p>{cached.error}</p>
              <button className="btn-animated" onClick={retry}>
                Try again
              </button>
            </div>
          )}

          {cached && !cached.error && (
            <>
              {cached.instrumental ? (
                <div className="lyrics-empty">
                  <div className="lyrics-empty-icon">
                    <IconMusic size={34} />
                  </div>
                  <p>Instrumental track — no lyrics available</p>
                </div>
              ) : synced.length > 0 ? (
                <>
                  <div className="lyrics-badge">Synced with playback</div>
                  {synced.map((line, idx) => (
                    <p
                      key={idx}
                      ref={idx === activeIndex ? activeLineRef : null}
                      className={`lyric-line ${
                        idx === activeIndex ? 'active' : ''
                      }`}
                      onClick={() => seek(line.time)}
                      title="Jump to this timestamp"
                    >
                      {line.text}
                    </p>
                  ))}
                </>
              ) : cached.plain ? (
                <>
                  <div className="lyrics-badge">Lyrics</div>
                  {cached.plain.split('\n').map((l, idx) => (
                    <p key={idx} className="lyric-line">
                      {l}
                    </p>
                  ))}
                </>
              ) : (
                <div className="lyrics-empty">
                  <div className="lyrics-empty-icon">
                    <IconMusic size={34} />
                  </div>
                  <p>No lyrics found for this track.</p>
                  <button className="btn-animated" onClick={retry}>
                    Retry
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </aside>
    </>
  );
}