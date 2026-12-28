import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import TrackRow from '../components/TrackRow';
import { usePlayer } from '../context/PlayerContext';
import { IconHeadphones, IconPlay } from '../components/Icons';
import { SkeletonTrackRow } from '../components/Skeleton';

export default function History() {
  const { playTrack } = usePlayer();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');

    api
      .get('/history?limit=100')
      .then(({ data }) => {
        if (!cancelled) {
          setItems(Array.isArray(data?.data) ? data.data : []);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err?.response?.data?.error || 'Could not load listening history');
          setItems([]);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const seen = new Set();
  const tracks = [];
  for (const entry of items) {
    const t = entry?.track;
    if (!t?.audiusId) continue;
    const audiusId = String(t.audiusId);
    if (seen.has(audiusId)) continue;
    seen.add(audiusId);

    const source =
      t.source || (audiusId.startsWith('youtube:') ? 'youtube' : 'audius');
    const youtubeId =
      t.youtubeId ||
      (audiusId.startsWith('youtube:')
        ? audiusId.replace(/^youtube:/, '')
        : null);

    tracks.push({
      ...t,
      audiusId,
      source,
      youtubeId: youtubeId || null,
    });
  }

  return (
    <section className="history-page">
      <div className="section-head">
        <h1 className="heading-with-icon">
          <IconHeadphones size={24} />
          <span>Listening History</span>
          {tracks.length > 0 && (
            <span className="count-pill">{tracks.length}</span>
          )}
        </h1>

        {tracks.length > 0 && (
          <button
            type="button"
            className="hero-play-btn"
            onClick={() => playTrack(tracks[0], tracks, 'listening history')}
          >
            <IconPlay size={18} />
            <span>Play All</span>
          </button>
        )}
      </div>

      {error && <p className="error">{error}</p>}

      {loading ? (
        <SkeletonTrackRow count={7} />
      ) : tracks.length === 0 ? (
        <div className="np-empty">
          <div className="np-placeholder-art">
            <IconHeadphones size={40} />
          </div>
          <h3>No listening history yet</h3>
          <p className="muted">Tracks you play will show up here.</p>
          <Link
            to="/search"
            className="row-action-btn"
            style={{ marginTop: 12, display: 'inline-flex' }}
          >
            Find music
          </Link>
        </div>
      ) : (
        <div className="track-list">
          {tracks.map((t, idx) => (
            <TrackRow
              key={t.audiusId}
              index={idx + 1}
              track={t}
              queue={tracks}
              contextQuery="listening history"
            />
          ))}
        </div>
      )}
    </section>
  );
}