import { useNavigate } from 'react-router-dom';
import { useFavorites } from '../context/FavoritesContext';
import { usePlayer } from '../context/PlayerContext';
import TrackRow from '../components/TrackRow';
import PageHeader from '../components/PageHeader';
import EmptyState from '../components/EmptyState';
import { useToast } from '../components/ToastContext';
import { IconHeart, IconPlay } from '../components/Icons';
import { SkeletonTrackRow } from '../components/Skeleton';

export default function Favorites() {
  const { favorites, loading, toggleFavorite } = useFavorites();
  const { playTrack } = usePlayer();
  const { toast } = useToast();
  const navigate = useNavigate();

  const tracks = favorites
    .map((f) => f.track)
    .filter(Boolean)
    .map((t) => {
      const audiusId = String(t.audiusId || '');
      const source =
        t.source ||
        (audiusId.startsWith('youtube:') ? 'youtube' : 'audius');
      const youtubeId =
        t.youtubeId ||
        (audiusId.startsWith('youtube:')
          ? audiusId.replace(/^youtube:/, '')
          : null);

      return {
        ...t,
        audiusId,
        source,
        youtubeId: youtubeId || null,
      };
    });

  async function remove(track) {
    try {
      await toggleFavorite(track);
    } catch (err) {
      toast(
        err?.response?.data?.error || err.message || 'Could not remove',
        'error'
      );
    }
  }

  return (
    <section className="page">
      <PageHeader
        eyebrow="LIBRARY"
        icon={<IconHeart size={24} filled />}
        title={
          <>
            Liked Songs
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
              onClick={() => playTrack(tracks[0], tracks, 'liked songs')}
            >
              <IconPlay size={18} />
              <span>Play All</span>
            </button>
          ) : null
        }
      />

      {loading && favorites.length === 0 ? (
        <SkeletonTrackRow count={6} />
      ) : tracks.length === 0 ? (
        <EmptyState
          icon={<IconHeart size={36} />}
          title="No liked songs yet"
          description="Click the heart button on any track to save it here."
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
              onRemoved={remove}
              contextQuery="liked songs"
            />
          ))}
        </div>
      )}
    </section>
  );
}