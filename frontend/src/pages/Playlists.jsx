import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import {
  IconFolder,
  IconPlus,
  IconTrash,
  IconMusic,
} from '../components/Icons';
import { SkeletonPlaylistsGrid } from '../components/Skeleton';

export default function Playlists() {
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
      .catch(() => {})
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
  }, []);

  async function create(e) {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed || creating) return;

    setCreating(true);
    setError('');

    try {
      await api.post('/playlists', { name: trimmed });
      setName('');
      load();
      window.dispatchEvent(new Event('playlists-updated'));
    } catch (err) {
      setError(err?.response?.data?.error || 'Could not create playlist');
    } finally {
      setCreating(false);
    }
  }

  async function remove(id) {
    if (!window.confirm('Delete this playlist?')) return;
    try {
      await api.delete(`/playlists/${id}`);
      load();
      window.dispatchEvent(new Event('playlists-updated'));
    } catch (err) {
      setError(err?.response?.data?.error || 'Could not delete playlist');
    }
  }

  return (
    <section>
      <h1 className="heading-with-icon">
        <IconFolder size={24} />
        <span>My Playlists</span>
      </h1>

      <form onSubmit={create} className="playlist-create-form">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New playlist name..."
        />
        <button type="submit" disabled={creating}>
          <IconPlus size={16} />
          <span>{creating ? 'Creating...' : 'Create'}</span>
        </button>
      </form>

      {error && <p className="error">{error}</p>}

      {loading ? (
        <SkeletonPlaylistsGrid count={6} />
      ) : playlists.length === 0 ? (
        <p className="muted">No playlists yet. Create your first one above.</p>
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
              <button
                type="button"
                className="danger icon-pill"
                onClick={() => remove(p.id)}
              >
                <IconTrash size={15} />
                <span>Delete</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}