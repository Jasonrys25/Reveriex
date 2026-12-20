import { useEffect, useRef, useState } from 'react';
import api from '../api/client';
import { usePlayer } from '../context/PlayerContext';

export default function LyricsPanel() {
  const { currentTrack, progress } = usePlayer();

  const [lyrics, setLyrics] = useState(null);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const activeLineRef = useRef(null);
  const lastTrackIdRef = useRef(null);

  useEffect(() => {
    const id = currentTrack?.audiusId || null;
    if (id !== lastTrackIdRef.current) {
      lastTrackIdRef.current = id;
      setLyrics(null);
      setError('');
      setLoading(false);
      setOpen(false);
    }
  }, [currentTrack?.audiusId]);

  async function loadLyrics() {
    if (!currentTrack) return;

    setLoading(true);
    setError('');

    try {
      const { data } = await api.get('/lyrics', {
        params: {
          artist: currentTrack.artist || '',
          title: currentTrack.title || '',
          duration: currentTrack.duration || 0,
          q: `${currentTrack.title || ''} ${currentTrack.artist || ''}`,
        },
      });

      setLyrics(data);
    } catch (err) {
      setError('Lyrics not available for this track.');
    } finally {
      setLoading(false);
    }
  }

  function toggleLyrics() {
    if (!open && !lyrics) {
      loadLyrics();
    }
    setOpen((v) => !v);
  }

  const synced = lyrics?.synced || [];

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
  }, [activeIndex]);

  if (!currentTrack) return null;

  return (
    <div className="lyrics-panel">
      <button className="lyrics-toggle" onClick={toggleLyrics}>
        {open ? 'Hide Lyrics' : '🎤 Show Live Lyrics'}
      </button>

      {open && (
        <div className="lyrics-box-scroll">
          {loading && <p className="muted">Loading lyrics...</p>}
          {error && <p className="error">{error}</p>}

          {lyrics && !loading && !error && (
            <>
              {lyrics.instrumental ? (
                <p className="muted">Instrumental track</p>
              ) : synced.length > 0 ? (
                synced.map((line, idx) => (
                  <p
                    key={idx}
                    ref={idx === activeIndex ? activeLineRef : null}
                    className={`lyric-line ${
                      idx === activeIndex ? 'active' : ''
                    }`}
                  >
                    {line.text}
                  </p>
                ))
              ) : lyrics.plain ? (
                lyrics.plain.split('\n').map((l, idx) => (
                  <p key={idx} className="lyric-line">
                    {l}
                  </p>
                ))
              ) : (
                <p className="muted">No lyrics found for this track.</p>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}