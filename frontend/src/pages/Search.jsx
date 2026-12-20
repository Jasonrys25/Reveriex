import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api from '../api/client';
import TrackRow from '../components/TrackRow';
import { usePlayer } from '../context/PlayerContext';
import { IconPlay, IconMusic, IconFlame } from '../components/Icons';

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

function artOf(t) {
  return (
    t?.artworkUrl ||
    (t?.youtubeId ? `https://i.ytimg.com/vi/${t.youtubeId}/hqdefault.jpg` : '')
  );
}

export default function Search() {
  const [searchParams, setSearchParams] = useSearchParams();
  const q = searchParams.get('q') || '';

  const { playTrack } = usePlayer();
  const [tracks, setTracks] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    const query = q.trim();
    setError('');

    if (!query) {
      setLoading(true);
      setTracks([]);
      api
        .get('/tracks/youtube/trending?region=PH&limit=25')
        .then(({ data }) => {
          if (!cancelled) setTracks(Array.isArray(data?.data) ? data.data : []);
        })
        .catch((err) => {
          if (!cancelled) {
            setTracks([]);
            setError(err?.response?.data?.error || 'Could not load trending music');
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });

      return () => {
        cancelled = true;
      };
    }

    setLoading(true);
    setTracks([]);

    api
      .get(`/tracks/youtube/search?q=${encodeURIComponent(query)}&limit=30`)
      .then(({ data }) => {
        if (!cancelled) setTracks(Array.isArray(data?.data) ? data.data : []);
      })
      .catch((err) => {
        if (!cancelled) {
          setTracks([]);
          setError(
            err?.response?.data?.error ||
              'Search failed. YouTube API quota may be exceeded — try again later.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [q]);

  function clickChip(chip) {
    setSearchParams({ q: chip });
  }

  const contextQuery = q.trim() || 'trending music philippines';

  return (
    <section className="search-page">
      <div className="chip-row">
        {QUICK_CHIPS.map((chip) => (
          <button
            key={chip}
            className={`genre-chip ${
              q.toLowerCase() === chip.toLowerCase() ? 'active' : ''
            }`}
            onClick={() => clickChip(chip)}
          >
            {chip}
          </button>
        ))}
      </div>

      <div className="search-heading">
        {q.trim() ? (
          <h2>
            Music &amp; Videos for <span>“{q}”</span>
          </h2>
        ) : (
          <h2 className="heading-with-icon">
            <IconFlame size={22} />
            <span>Trending in the Philippines</span>
          </h2>
        )}
      </div>

      {loading && (
        <div className="skeleton-list">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skeleton-row" />
          ))}
        </div>
      )}

      {!loading && error && <p className="error">{error}</p>}

      {!loading && !error && tracks.length > 0 && (
        <>
          <div className="media-card-grid">
            {tracks.slice(0, 6).map((t, idx) => {
              const cover = artOf(t);
              return (
                <div
                  key={`card-${t.audiusId || t.youtubeId || idx}`}
                  className="media-card"
                  onClick={() => playTrack(t, tracks, contextQuery)}
                >
                  <div className="media-card-thumb">
                    {cover ? (
                      <img src={cover} alt={t.title} loading="lazy" />
                    ) : (
                      <div className="media-card-placeholder">
                        <IconMusic size={28} />
                      </div>
                    )}
                    <span className="media-card-play">
                      <IconPlay size={20} />
                    </span>
                  </div>
                  <div className="media-card-title">{t.title}</div>
                  <div className="media-card-artist">{t.artist}</div>
                </div>
              );
            })}
          </div>

          <div className="track-list">
            {tracks.map((t, idx) => (
              <TrackRow
                key={t.audiusId || t.youtubeId || idx}
                index={idx + 1}
                track={t}
                queue={tracks}
                contextQuery={contextQuery}
              />
            ))}
          </div>
        </>
      )}

      {!loading && !error && tracks.length === 0 && (
        <p className="muted">
          No music or videos found. Try another artist or genre.
        </p>
      )}
    </section>
  );
}