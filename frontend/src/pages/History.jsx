import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/client';
import TrackRow from '../components/TrackRow';
import PageHeader from '../components/PageHeader';
import EmptyState from '../components/EmptyState';
import { usePlayer } from '../context/PlayerContext';
import { IconHeadphones, IconPlay } from '../components/Icons';
import { SkeletonTrackRow } from '../components/Skeleton';

export default function History() {
  const { playTrack } = usePlayer();
  const navigate = useNavigate();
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
          setError(
            err?.response?.data?.error || 'Could not load listening history'
          );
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
    <section className="history-page page">
      <PageHeader
        eyebrow="LIBRARY"
        icon={<IconHeadphones size={24} />}
        title={
          <>
            Listening History
            {tracks.length > 0 && (
              <span className="count-pill">{tracks.length}</span>
            )}
          </>
        }
        actions={
          tracks.length > 0 ? (
            <button
              type="button"
              className="hero-play-btn"
              onClick={() => playTrack(tracks[0], tracks, 'listening history')}
            >
              <IconPlay size={18} />
              <span>Play All</span>
            </button>
          ) : null
        }
      />

      {error && <p className="error">{error}</p>}

      {loading ? (
        <SkeletonTrackRow count={7} />
      ) : tracks.length === 0 ? (
        <EmptyState
          icon={<IconHeadphones size={36} />}
          title="No listening history yet"
          description="Tracks you play will show up here."
          action={
            <button
              type="button"
              className="hero-play-btn sm"
              onClick={() => navigate('/search')}
            >
              Find music
            </button>
          }
        />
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