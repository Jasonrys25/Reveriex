import { useNavigate } from 'react-router-dom';
import { useFavorites } from '../context/FavoritesContext';
import { usePlayer } from '../context/PlayerContext';
import TrackRow from '../components/TrackRow';
import { IconHeart, IconPlay } from '../components/Icons';
import { SkeletonTrackRow } from '../components/Skeleton';

export default function Favorites() {
  const { favorites, loading, toggleFavorite } = useFavorites();
  const { playTrack } = usePlayer();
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
      alert(err?.response?.data?.error || err.message || 'Could not remove');
    }
  }

  return (
    <section>
      <div className="section-head">
        <h1 className="heading-with-icon">
          <IconHeart size={24} filled />
          <span>Liked Songs</span>
          {tracks.length > 0 && (
            <span className="count-pill">{tracks.length}</span>
          )}
        </h1>

        {tracks.length > 0 && (
          <button
            type="button"
            className="hero-play-btn"
            onClick={() => playTrack(tracks[0], tracks, 'liked songs')}
          >
            <IconPlay size={18} />
            <span>Play All</span>
          </button>
        )}
      </div>

      {loading && favorites.length === 0 ? (
        <SkeletonTrackRow count={6} />
      ) : tracks.length === 0 ? (
        <div className="np-empty">
          <div className="np-placeholder-art">
            <IconHeart size={40} />
          </div>
          <h3>No liked songs yet</h3>
          <p className="muted">
            Click the heart button on any track to save it here.
          </p>
          <button
            type="button"
            className="row-action-btn"
            onClick={() => navigate('/search')}
            style={{ marginTop: 12 }}
          >
            Find music
          </button>
        </div>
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