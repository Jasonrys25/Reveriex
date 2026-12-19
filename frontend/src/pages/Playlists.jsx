import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';

export default function Playlists() {
  const [playlists, setPlaylists] = useState([]);
  const [name, setName] = useState('');

  function load() {
    api.get('/playlists').then(({ data }) => setPlaylists(data.data));
  }

  useEffect(() => {
    load();
  }, []);

  async function create(e) {
    e.preventDefault();
    if (!name.trim()) return;
    await api.post('/playlists', { name });
    setName('');
    load();
  }

  async function remove(id) {
    await api.delete(`/playlists/${id}`);
    load();
  }

  return (
    <section>
      <h1>📁 My Playlists</h1>
      <form onSubmit={create} className="search-form">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="New playlist name..."
        />
        <button type="submit">Create</button>
      </form>

      <div className="playlist-grid">
        {playlists.map((p) => (
          <div key={p.id} className="playlist-card">
            <Link to={`/playlists/${p.id}`}>
              <h3>{p.name}</h3>
              <p className="muted">{p._count?.items ?? 0} tracks</p>
            </Link>
            <button onClick={() => remove(p.id)}>Delete</button>
          </div>
        ))}
      </div>
    </section>
  );
}