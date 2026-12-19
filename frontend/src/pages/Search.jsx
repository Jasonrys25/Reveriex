import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../api/client';
import TrackRow from '../components/TrackRow';

export default function Search() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQ = searchParams.get('q') || '';

  const [q, setQ] = useState(initialQ);
  const [source, setSource] = useState('youtube');
  const [tracks, setTracks] = useState([]);
  const [loading, setLoading] = useState(false);

  async function runSearch(query, src = source) {
    if (!query.trim()) {
      setTracks([]);
      return;
    }
    setLoading(true);
    try {
      const endpoint =
        src === 'youtube'
          ? `/tracks/youtube/search?q=${encodeURIComponent(query)}&limit=20`
          : `/tracks/search?q=${encodeURIComponent(query)}&limit=20`;
      const { data } = await api.get(endpoint);
      setTracks(data.data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (initialQ) runSearch(initialQ, source);
  }, [initialQ]);

  function onSubmit(e) {
    e.preventDefault();
    const trimmed = q.trim();
    if (!trimmed) return;
    setSearchParams({ q: trimmed });
    runSearch(trimmed, source);
  }

  function switchSource(next) {
    setSource(next);
    if (q.trim()) runSearch(q.trim(), next);
  }

  return (
    <section>
      <h1>🔍 Search</h1>

      <div className="source-toggle">
        <button
          className={source === 'youtube' ? 'active' : ''}
          onClick={() => switchSource('youtube')}
        >
          🎤 Mainstream (YouTube)
        </button>
        <button
          className={source === 'audius' ? 'active' : ''}
          onClick={() => switchSource('audius')}
        >
          🎧 Indie (Audius)
        </button>
      </div>

      <form onSubmit={onSubmit} className="search-form">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search Bruno Mars, Taylor Swift, The Weeknd..."
        />
        <button type="submit">Search</button>
      </form>

      {loading && <p className="muted">Searching...</p>}

      <div className="track-list">
        {tracks.map((t, idx) => (
          <TrackRow key={t.audiusId} index={idx + 1} track={t} queue={tracks} />
        ))}
      </div>
    </section>
  );
}