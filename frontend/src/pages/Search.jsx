import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../api/client';
import TrackRow from '../components/TrackRow';

const QUICK_CHIPS = [
  'Hip Hop',
  'Rap',
  'OPM',
  'Pinoy Rap',
  'BINI',
  'SB19',
  'Bruno Mars',
  'Taylor Swift',
  'The Weeknd',
  'Pop Hits',
  'Lo-fi',
  'RnB',
];

export default function Search() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQ = searchParams.get('q') || '';

  const [q, setQ] = useState(initialQ);
  const [tracks, setTracks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState(initialQ ? 'search' : 'trending');

  async function runSearch(query) {
    const trimmed = String(query || '').trim();
    if (!trimmed) {
      setTracks([]);
      return;
    }

    setMode('search');
    setLoading(true);

    try {
      const { data } = await api.get(
        `/tracks/youtube/search?q=${encodeURIComponent(trimmed)}&limit=25`
      );
      setTracks(data.data || []);
    } catch (err) {
      console.error(err);
      setTracks([]);
    } finally {
      setLoading(false);
    }
  }

  async function loadTrendingPH() {
    setMode('trending');
    setLoading(true);

    try {
      const { data } = await api.get(
        '/tracks/youtube/trending?region=PH&limit=25'
      );
      setTracks(data.data || []);
    } catch (err) {
      console.error(err);
      setTracks([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (initialQ) {
      setQ(initialQ);
      runSearch(initialQ);
    } else {
      loadTrendingPH();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQ]);

  function onSubmit(e) {
    e.preventDefault();
    const trimmed = q.trim();
    if (!trimmed) {
      setSearchParams({});
      loadTrendingPH();
      return;
    }
    setSearchParams({ q: trimmed });
    runSearch(trimmed);
  }

  function clickChip(chip) {
    setQ(chip);
    setSearchParams({ q: chip });
    runSearch(chip);
  }

  const contextQuery =
    mode === 'search' && q.trim()
      ? q.trim()
      : 'trending music philippines';

  return (
    <section className="search-page">
      <h1>🔍 Search Music</h1>

      <div className="chip-row">
        {QUICK_CHIPS.map((chip) => (
          <button
            key={chip}
            className={`genre-chip ${q === chip ? 'active' : ''}`}
            onClick={() => clickChip(chip)}
          >
            {chip}
          </button>
        ))}
      </div>

      <form onSubmit={onSubmit} className="search-form">
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search Bruno Mars, Taylor Swift, BINI, OPM, Hip Hop..."
        />
        <button type="submit">Search</button>
      </form>

      <div className="search-heading">
        {mode === 'search' ? (
          <h2>
            Results for <span>“{q}”</span>
          </h2>
        ) : (
          <h2>🔥 Trending in the Philippines 🇵🇭</h2>
        )}
      </div>

      {loading && (
        <div className="skeleton-list">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="skeleton-row" />
          ))}
        </div>
      )}

      {!loading && (
        <div className="track-list">
          {tracks.map((t, idx) => (
            <TrackRow
              key={t.audiusId}
              index={idx + 1}
              track={t}
              queue={tracks}
              contextQuery={contextQuery}
            />
          ))}

          {!tracks.length && (
            <p className="muted">No tracks found. Try another artist or genre.</p>
          )}
        </div>
      )}
    </section>
  );
}