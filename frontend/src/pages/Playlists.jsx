import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import PageHeader from '../components/PageHeader';
import EmptyState from '../components/EmptyState';
import { useToast } from '../components/ToastContext';
import ShareButton from '../components/ShareButton';
import {
  IconFolder,
  IconPlus,
  IconTrash,
  IconMusic,
} from '../components/Icons';
import { SkeletonPlaylistsGrid } from '../components/Skeleton';

export default function Playlists() {
  const { toast } = useToast();
  const [playlists, setPlaylists] = useState([]);
  const [loading, setLoading] = useState(true);
  const [name, setName] = useState('');
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState('');

  function load() {
    setLoading(true);
    api
      .get('/playlists')
      .then(({ data }) =>
        setPlaylists(Array.isArray(data?.data) ? data.data : [])
      )
      .catch((err) => {
        const msg =
          err?.response?.data?.error || 'Could not load playlists';
        setError(msg);
        toast(msg, 'error');
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function create(e) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || creating) return;

    setCreating(true);
    setError('');

    const tempId = `temp-${Date.now()}`;
    const optimistic = {
      id: tempId,
      name: trimmed,
      _count: { items: 0 },
      isTemp: true,
    };

    setPlaylists((prev) => [optimistic, ...prev]);
    setName('');

    try {
      const { data } = await api.post('/playlists', { name: trimmed });
      const created = data.data;
      setPlaylists((prev) =>
        prev.map((p) =>
          p.id === tempId ? { ...created, _count: { items: 0 } } : p
        )
      );
      window.dispatchEvent(new Event('playlists-updated'));
      toast(`Playlist "${created.name}" created`, 'success');
    } catch (err) {
      setPlaylists((prev) => prev.filter((p) => p.id !== tempId));
      const msg = err?.response?.data?.error || 'Could not create playlist';
      setError(msg);
      toast(msg, 'error');
    } finally {
      setCreating(false);
    }
  }

  async function remove(id) {
    if (!window.confirm('Delete this playlist?')) return;

    const prevSnapshot = playlists;
    setPlaylists((prev) => prev.filter((p) => p.id !== id));

    try {
      await api.delete(`/playlists/${id}`);
      window.dispatchEvent(new Event('playlists-updated'));
      toast('Playlist deleted', 'success');
    } catch (err) {
      setPlaylists(prevSnapshot);
      toast(err?.response?.data?.error || 'Could not delete playlist', 'error');
    }
  }

  return (
    <section className="page">
      <PageHeader
        eyebrow="LIBRARY"
        icon={<IconFolder size={24} />}
        title="My Playlists"
      />

      <form onSubmit={create} className="playlist-create-form">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New playlist name..."
        />
        <button
          type="submit"
          className="hero-play-btn sm"
          disabled={creating}
        >
          <IconPlus size={16} />
          <span>{creating ? 'Creating...' : 'Create'}</span>
        </button>
      </form>

      {error && <p className="error">{error}</p>}

      {loading ? (
        <SkeletonPlaylistsGrid count={6} />
      ) : playlists.length === 0 ? (
        <EmptyState
          icon={<IconFolder size={36} />}
          title="No playlists yet"
          description="Create your first playlist above."
        />
      ) : (
        <div className="playlist-grid">
          {playlists.map((p) => (
            <div key={p.id} className="playlist-card">
              <Link to={`/playlists/${p.id}`}>
                <div className="playlist-card-icon">
                  <IconMusic size={22} />
                </div>
                <h3>{p.name}</h3>
                <p className="muted">{p._count?.items ?? 0} tracks</p>
              </Link>

              <div className="card-actions">
                {!p.isTemp && (
                  <ShareButton
                    compact
                    title={p.name}
                    text={`Listen to "${p.name}" on Reverie`}
                    url={`${window.location.origin}/playlists/${p.id}`}
                    className="row-action-btn share-btn compact"
                  />
                )}
                <button
                  type="button"
                  className="row-action-btn"
                  onClick={() => remove(p.id)}
                >
                  <IconTrash size={15} />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}