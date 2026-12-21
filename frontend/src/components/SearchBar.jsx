import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import api from '../api/client';
import { usePlayer } from '../context/PlayerContext';
import { IconSearch, IconPlay, IconMusic, IconClose, IconUsers } from './Icons';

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

  const isSearchPage = location.pathname === '/search';
  const urlQuery = isSearchPage ? searchParams.get('q') || '' : '';
  const tabParam = isSearchPage ? searchParams.get('tab') || 'music' : 'music';
  const isUsersMode = tabParam === 'users';

  const [term, setTerm] = useState(urlQuery);
  const [results, setResults] = useState([]);
  const [userResults, setUserResults] = useState([]);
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
      setUserResults([]);
      setLoading(false);
      setOpen(false);

      if (isSearchPage && urlQuery) {
        lastSentUrlQuery.current = '';
        const next = new URLSearchParams(searchParams);
        next.delete('q');
        const qs = next.toString();
        navigate(qs ? `/search?${qs}` : '/search', { replace: true });
      }
      return;
    }

    setLoading(true);
    setOpen(true);

    const timer = setTimeout(async () => {
      try {
        if (isUsersMode) {
          const { data } = await api.get(
            `/users/search?q=${encodeURIComponent(q)}`
          );
          setUserResults(Array.isArray(data?.data) ? data.data : []);
          setResults([]);
        } else {
          const { data } = await api.get(
            `/tracks/youtube/search?q=${encodeURIComponent(q)}&limit=8`
          );
          setResults(Array.isArray(data?.data) ? data.data : []);
          setUserResults([]);
        }
      } catch (_) {
        setResults([]);
        setUserResults([]);
      } finally {
        setLoading(false);
      }
    }, 400);

    if (isSearchPage && q !== urlQuery) {
      lastSentUrlQuery.current = q;
      const next = new URLSearchParams(searchParams);
      next.set('q', q);
      if (isUsersMode) next.set('tab', 'users');
      navigate(`/search?${next.toString()}`, { replace: true });
    }

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [term, isSearchPage, isUsersMode]);

  function handleSubmit(e) {
    e.preventDefault();
    const q = term.trim();
    if (!q) {
      navigate('/search');
      setOpen(false);
      return;
    }
    lastSentUrlQuery.current = q;
    const next = new URLSearchParams();
    next.set('q', q);
    if (isUsersMode) next.set('tab', 'users');
    navigate(`/search?${next.toString()}`);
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
    const next = new URLSearchParams();
    next.set('q', q);
    if (isUsersMode) next.set('tab', 'users');
    navigate(`/search?${next.toString()}`);
    setOpen(false);
  }

  return (
    <div className="searchbar-wrap" ref={wrapRef}>
      <form className="search-pill" onSubmit={handleSubmit}>
        <span className="search-icon">
          {isUsersMode ? <IconUsers size={18} /> : <IconSearch size={18} />}
        </span>
        <input
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          onFocus={() => term.trim() && setOpen(true)}
          placeholder={
            isUsersMode
              ? 'Search users by username...'
              : 'What do you want to play?'
          }
          aria-label={isUsersMode ? 'Search users' : 'Search music or videos'}
        />
        {term && (
          <button
            type="button"
            className="search-clear-btn"
            onClick={() => {
              setTerm('');
              setResults([]);
              setUserResults([]);
              setOpen(false);
            }}
            title="Clear search"
          >
            <IconClose size={16} />
          </button>
        )}
      </form>

      {open && (
        <div className="search-popup">
          {loading && (
            <div className="search-popup-state">
              <span className="spinner" />
              <span>{isUsersMode ? 'Searching users...' : 'Searching...'}</span>
            </div>
          )}

          {!loading && isUsersMode && userResults.length === 0 && (
            <div className="search-popup-state muted">
              No users found for “{term}”
            </div>
          )}

          {!loading && !isUsersMode && results.length === 0 && (
            <div className="search-popup-state muted">
              No music or videos found for “{term}”
            </div>
          )}

          {!loading && isUsersMode && userResults.length > 0 && (
            <>
              <div className="search-popup-list">
                {userResults.map((u) => {
                  const initials = (u.username || '?').slice(0, 2).toUpperCase();
                  return (
                    <div
                      key={u.id}
                      className="search-popup-item"
                      onClick={() => {
                        setOpen(false);
                        navigate(`/profile/${u.username}`);
                      }}
                    >
                      <div className="search-popup-thumb user-thumb">
                        {u.avatarUrl ? (
                          <img src={u.avatarUrl} alt={u.username} />
                        ) : (
                          <span>{initials}</span>
                        )}
                      </div>
                      <div className="search-popup-info">
                        <div className="search-popup-title">
                          @{u.username}
                        </div>
                        <div className="search-popup-artist">
                          {u.bio || 'Reverie user'}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                className="search-popup-seeall"
                onClick={seeAll}
              >
                See all user results for “{term}”
              </button>
            </>
          )}

          {!loading && !isUsersMode && results.length > 0 && (
            <>
              <div className="search-popup-list">
                {results.map((t, idx) => {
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
                          <IconMusic size={18} />
                        )}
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

              <button
                type="button"
                className="search-popup-seeall"
                onClick={seeAll}
              >
                See all results for “{term}”
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}