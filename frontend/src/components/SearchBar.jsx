import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import api from '../api/client';
import { usePlayer } from '../context/PlayerContext';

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

const SearchSvg = () => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor">
    <path d="M15.5 14h-.79l-.28-.27A6.47 6.47 0 0 0 16 9.5 6.5 6.5 0 1 0 9.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0A4.5 4.5 0 1 1 14 9.5 4.5 4.5 0 0 1 9.5 14z" />
  </svg>
);

const ClearSvg = () => (
  <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
    <path d="M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z" />
  </svg>
);

const PlaySvg = () => (
  <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
    <path d="M8 5v14l11-7z" />
  </svg>
);

export default function SearchBar() {
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const { playTrack } = usePlayer();

  const isSearchPage = location.pathname === '/search';
  const urlQuery = isSearchPage ? searchParams.get('q') || '' : '';

  const [term, setTerm] = useState(urlQuery);
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);

  const wrapRef = useRef(null);
  const lastSentUrlQuery = useRef(urlQuery);

  useEffect(() => {
    if (urlQuery !== lastSentUrlQuery.current) {
      setTerm(urlQuery);
      lastSentUrlQuery.current = urlQuery;
    }
  }, [urlQuery]);

  useEffect(() => {
    function onDown(e) {
      if (!wrapRef.current?.contains(e.target)) setOpen(false);
    }
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, []);

  useEffect(() => {
    const q = term.trim();

    if (!q) {
      setResults([]);
      setLoading(false);
      setOpen(false);

      if (isSearchPage && urlQuery) {
        lastSentUrlQuery.current = '';
        navigate('/search', { replace: true });
      }
      return;
    }

    setLoading(true);
    setOpen(true);

    const timer = setTimeout(async () => {
      try {
        const { data } = await api.get(
          `/tracks/youtube/search?q=${encodeURIComponent(q)}&limit=8`
        );
        setResults(Array.isArray(data?.data) ? data.data : []);
      } catch (_) {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 250);

    if (isSearchPage && q !== urlQuery) {
      lastSentUrlQuery.current = q;
      navigate(`/search?q=${encodeURIComponent(q)}`, { replace: true });
    }

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [term, isSearchPage]);

  function handleSubmit(e) {
    e.preventDefault();
    const q = term.trim();
    if (!q) {
      navigate('/search');
      setOpen(false);
      return;
    }
    lastSentUrlQuery.current = q;
    navigate(`/search?q=${encodeURIComponent(q)}`);
    setOpen(false);
  }

  function playFromPopup(track) {
    if (!track) return;
    playTrack(track, results, term.trim());
    setOpen(false);
  }

  function seeAll() {
    const q = term.trim();
    if (!q) return;
    lastSentUrlQuery.current = q;
    navigate(`/search?q=${encodeURIComponent(q)}`);
    setOpen(false);
  }

  const safeResults = Array.isArray(results) ? results : [];

  return (
    <div className="searchbar-wrap" ref={wrapRef}>
      <form className="search-pill" onSubmit={handleSubmit}>
        <span className="search-icon">
          <SearchSvg />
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
            <ClearSvg />
          </button>
        )}
      </form>

      {open && (
        <div className="search-popup">
          {loading && (
            <div className="search-popup-state">
              <span className="spinner" />
              <span>Searching...</span>
            </div>
          )}

          {!loading && safeResults.length === 0 && (
            <div className="search-popup-state muted">
              No music or videos found for “{term}”
            </div>
          )}

          {!loading && safeResults.length > 0 && (
            <>
              <div className="search-popup-list">
                {safeResults.map((t, idx) => {
                  const cover = artOf(t);
                  return (
                    <div
                      key={t.audiusId || t.youtubeId || idx}
                      className="search-popup-item"
                      onClick={() => playFromPopup(t)}
                    >
                      <div className="search-popup-thumb">
                        {cover ? (
                          <img src={cover} alt={t.title} />
                        ) : (
                          <span>♪</span>
                        )}
                        <span className="search-popup-play">
                          <PlaySvg />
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