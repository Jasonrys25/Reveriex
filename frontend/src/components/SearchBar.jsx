import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import api from '../api/client';
import { usePlayer } from '../context/PlayerContext';
import { IconSearch, IconPlay, IconMusic } from './Icons';

function fmt(sec) {
  const m = Math.floor((sec || 0) / 60);
  const s = Math.floor((sec || 0) % 60)
    .toString()
    .padStart(2, '0');
  return `${m}:${s}`;
}

function artOf(t) {
  return (
    t?.artworkUrl ||
    (t?.youtubeId ? `https://i.ytimg.com/vi/${t.youtubeId}/hqdefault.jpg` : '')
  );
}

export default function SearchBar() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { playTrack } = usePlayer();

  const urlQuery = location.pathname === '/search' ? searchParams.get('q') || '' : '';

  const [term, setTerm] = useState(urlQuery);
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const wrapRef = useRef(null);
  const skipNextSync = useRef(false);

  // Keep input synced when URL changes externally
  useEffect(() => {
    if (skipNextSync.current) {
      skipNextSync.current = false;
      return;
    }
    setTerm(urlQuery);
  }, [urlQuery]);

  // Close dropdown when clicking outside
  useEffect(() => {
    function onDown(e) {
      if (!wrapRef.current?.contains(e.target)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  // Debounced live search as user types
  useEffect(() => {
    const q = term.trim();

    if (!q) {
      setResults([]);
      setLoading(false);
      setOpen(false);
      return;
    }

    setLoading(true);
    setOpen(true);

    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get(
          `/tracks/youtube/search?q=${encodeURIComponent(q)}&limit=8`
        );
        setResults(data.data || []);
      } catch (_) {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 320);

    return () => clearTimeout(timer);
  }, [term]);

  // Live-update the Search page while typing when already on /search
  useEffect(() => {
    if (location.pathname !== '/search') return;
    const q = term.trim();
    const current = searchParams.get('q') || '';

    if (q === current) return;

    const timer = setTimeout(() => {
      skipNextSync.current = true;
      if (q) {
        navigate(`/search?q=${encodeURIComponent(q)}`, { replace: true });
      } else {
        navigate('/search', { replace: true });
      }
    }, 350);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [term, location.pathname]);

  function handleSubmit(e) {
    e.preventDefault();
    const q = term.trim();
    if (!q) {
      navigate('/search');
      setOpen(false);
      return;
    }
    navigate(`/search?q=${encodeURIComponent(q)}`);
    setOpen(false);
  }

  function playFromPopup(track) {
    playTrack(track, results, term.trim());
    setOpen(false);
  }

  function seeAll() {
    const q = term.trim();
    if (!q) return;
    navigate(`/search?q=${encodeURIComponent(q)}`);
    setOpen(false);
  }

  return (
    <div className="searchbar-wrap" ref={wrapRef}>
      <form className="search-pill" onSubmit={handleSubmit}>
        <span className="search-icon">
          <IconSearch size={18} />
        </span>
        <input
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          onFocus={() => term.trim() && setOpen(true)}
          placeholder="What do you want to play?"
          aria-label="Search music or videos"
        />
        {term && (
          <button
            type="button"
            className="search-clear-btn"
            onClick={() => {
              setTerm('');
              setResults([]);
              setOpen(false);
            }}
            title="Clear search"
          >
            ×
          </button>
        )}
      </form>

      {open && (
        <div className="search-popup">
          {loading && (
            <div className="search-popup-state">
              <span className="spinner" />
              <span>Searching YouTube Music...</span>
            </div>
          )}

          {!loading && results.length === 0 && (
            <div className="search-popup-state muted">
              No music or videos found for “{term}”
            </div>
          )}

          {!loading && results.length > 0 && (
            <>
              <div className="search-popup-list">
                {results.map((t) => {
                  const cover = artOf(t);
                  return (
                    <div
                      key={t.audiusId}
                      className="search-popup-item"
                      onClick={() => playFromPopup(t)}
                    >
                      <div className="search-popup-thumb">
                        {cover ? <img src={cover} alt={t.title} /> : <IconMusic size={18} />}
                        <span className="search-popup-play">
                          <IconPlay size={14} />
                        </span>
                      </div>
                      <div className="search-popup-info">
                        <div className="search-popup-title">{t.title}</div>
                        <div className="search-popup-artist">
                          {t.artist} • {fmt(t.duration)}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <button type="button" className="search-popup-seeall" onClick={seeAll}>
                See all results for “{term}”
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}