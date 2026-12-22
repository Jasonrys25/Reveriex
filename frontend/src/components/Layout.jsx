import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import PlayerBar from './PlayerBar';
import YouTubePlayer from './YouTubePlayer';
import LyricsPanel from './LyricsPanel';
import SearchBar from './SearchBar';
import api from '../api/client';
import {
  IconHome,
  IconSearch,
  IconHeart,
  IconFolder,
  IconShield,
  IconMusic,
  IconFlame,
  IconHeadphones,
  IconLogOut,
  IconUser,
  IconUsers,
  IconClose,
  IconVideo,
  IconArrowUp,
  IconArrowDown,
  IconTrash,
} from './Icons';

const TICKER_ITEMS = [
  '★ REVERIE STREET RADIO',
  'OPM HITS',
  'PINOY RAP',
  'HIP HOP',
  'LO-FI TAPES',
  'LIVE FROM PH 24/7',
  'SPRAY THE SOUND',
  'NO SLEEP // JUST BASS',
];

function artOf(t) {
  if (!t) return '';
  return (
    t.artworkUrl ||
    (t.youtubeId ? `https://i.ytimg.com/vi/${t.youtubeId}/hqdefault.jpg` : '')
  );
}

export default function Layout() {
  const { user, logout } = useAuth();
  const {
    currentTrack,
    queue,
    index,
    videoMode,
    setVideoMode,
    playFromQueue,
    removeFromQueue,
    moveQueueItem,
  } = usePlayer();
  const navigate = useNavigate();

  const [playlists, setPlaylists] = useState([]);
  const [deckOpen, setDeckOpen] = useState(false);

  useEffect(() => {
    if (!user) {
      setPlaylists([]);
      return;
    }

    const loadPlaylists = () => {
      api
        .get('/playlists')
        .then(({ data }) =>
          setPlaylists(Array.isArray(data?.data) ? data.data : [])
        )
        .catch(() => {});
    };

    loadPlaylists();
    window.addEventListener('playlists-updated', loadPlaylists);
    return () => window.removeEventListener('playlists-updated', loadPlaylists);
  }, [user]);

  useEffect(() => {
    const toggleDeck = () => setDeckOpen((v) => !v);
    window.addEventListener('toggle-deck', toggleDeck);
    return () => window.removeEventListener('toggle-deck', toggleDeck);
  }, []);

  function handleLogout() {
    logout();
    navigate('/auth');
  }

  const isYouTube = currentTrack?.source === 'youtube';
  const isCenterVideo = isYouTube && videoMode === 'center';

  return (
    <div className={`reverie-shell ${currentTrack ? 'has-track' : 'no-track'}`}>
      {/* Decorative spray splatters */}
      <div className="street-splatters" aria-hidden="true">
        <span className="splat s1" />
        <span className="splat s2" />
        <span className="splat s3" />
      </div>

      {/* SCROLLING STREET RADIO TICKER */}
      <div className="street-ticker" aria-hidden="true">
        <div className="ticker-track">
          {[...TICKER_ITEMS, ...TICKER_ITEMS].map((item, i) => (
            <span key={i} className="ticker-item">
              {item}
            </span>
          ))}
        </div>
      </div>

      {/* TOP GRAFFITI HEADER */}
      <header className="graffiti-header">
        <div className="header-spray-bg" aria-hidden="true" />

        <Link to="/" className="graffiti-brand">
          <div className="brand-stamp">
            <img src="/logo.jpg?v=2" alt="Reverie" />
            <span className="stamp-tape" aria-hidden="true" />
          </div>

          <div className="brand-titles">
            <span className="brand-tag" data-text="REVERIE">
              REVERIE
            </span>
            <span className="brand-sub">STREET SOUND // PH // EST. 2026</span>
          </div>

          <div className="header-eq" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </div>
        </Link>

        <SearchBar />

        <div className="header-right">
          <span className="live-sticker">
            <span className="live-dot" />
            ON AIR
          </span>

          <button
            type="button"
            className={`deck-toggle-btn ${deckOpen ? 'active' : ''}`}
            onClick={() => setDeckOpen((v) => !v)}
            title="Toggle Queue / Now Playing"
          >
            <IconHeadphones size={16} />
            <span>Deck</span>
          </button>

          {user ? (
            <>
              <Link to="/profile" className="user-chip user-chip-link">
                {user.avatarUrl ? (
                  <img
                    src={user.avatarUrl}
                    alt={user.username}
                    className="chip-avatar"
                  />
                ) : (
                  <span className="chip-avatar fallback">
                    {user.username.slice(0, 2).toUpperCase()}
                  </span>
                )}
                <span className="chip-username">@{user.username}</span>
                {user.role === 'ADMIN' && (
                  <span className="chip-admin-icon">
                    <IconShield size={14} />
                  </span>
                )}
              </Link>
              <button className="pill-btn icon-pill" onClick={handleLogout}>
                <IconLogOut size={16} />
                <span className="logout-text">Log out</span>
              </button>
            </>
          ) : (
            <button
              className="pill-btn primary"
              onClick={() => navigate('/auth')}
            >
              Log in / Register
            </button>
          )}
        </div>
      </header>

      {/* BODY: STREET RAIL + CANVAS */}
      <div className="street-body">
        <aside className="street-rail" aria-label="Navigation">
          <NavLink to="/" end className="rail-item" title="Home">
            <IconHome size={22} />
            <span>HOME</span>
          </NavLink>
          <NavLink to="/search" className="rail-item" title="Search">
            <IconSearch size={22} />
            <span>SEARCH</span>
          </NavLink>
          <NavLink to="/" end className="rail-item" title="Trending">
            <IconFlame size={22} />
            <span>TREND</span>
          </NavLink>

          {user && (
            <>
              <NavLink to="/favorites" className="rail-item" title="Liked">
                <IconHeart size={22} />
                <span>LIKED</span>
              </NavLink>
              <NavLink to="/playlists" className="rail-item" title="Playlists">
                <IconFolder size={22} />
                <span>LISTS</span>
              </NavLink>
              <NavLink to="/people" className="rail-item" title="People">
                <IconUsers size={22} />
                <span>PEOPLE</span>
              </NavLink>
              <NavLink to="/profile" className="rail-item" title="Profile">
                <IconUser size={22} />
                <span>PROFILE</span>
              </NavLink>
            </>
          )}

          {user?.role === 'ADMIN' && (
            <NavLink to="/admin" className="rail-item" title="Admin">
              <IconShield size={22} />
              <span>ADMIN</span>
            </NavLink>
          )}

          {user && playlists.length > 0 && (
            <div className="rail-playlists">
              <div className="rail-divider">TAPES</div>
              {playlists.slice(0, 8).map((p) => (
                <Link
                  key={p.id}
                  to={`/playlists/${p.id}`}
                  className="rail-playlist-link"
                  title={p.name}
                >
                  <IconMusic size={14} />
                  <span>{p.name}</span>
                </Link>
              ))}
            </div>
          )}
        </aside>

        <main className="canvas-panel">
          <div className="canvas-scroll">
            <Outlet />
          </div>
        </main>
      </div>

      {/* SLIDE-OUT DECK (NOW PLAYING + FULL QUEUE MANAGEMENT) */}
      {deckOpen && (
        <div className="deck-backdrop" onClick={() => setDeckOpen(false)} />
      )}

      <aside className={`deck-drawer ${deckOpen ? 'open' : ''}`}>
        <div className="deck-header">
          <div>
            <div className="deck-eyebrow">
              NOW SPINNING // DECK {queue.length > 0 ? `(${queue.length})` : ''}
            </div>
            <div className="deck-title">
              {currentTrack ? currentTrack.title : 'No Track Loaded'}
            </div>
          </div>
          <button
            type="button"
            className="deck-close-btn"
            onClick={() => setDeckOpen(false)}
            title="Close Deck"
          >
            <IconClose size={18} />
          </button>
        </div>

        {currentTrack ? (
          <div className="deck-body">
            {currentTrack.artworkUrl && (!isYouTube || isCenterVideo) && (
              <img
                className="deck-art"
                src={currentTrack.artworkUrl}
                alt={currentTrack.title}
              />
            )}

            <div className="deck-artist">{currentTrack.artist}</div>

            {isYouTube && (
              <button
                type="button"
                className={`row-action-btn center-video-btn ${
                  isCenterVideo ? 'active' : ''
                }`}
                onClick={() =>
                  setVideoMode(isCenterVideo ? 'sidebar' : 'center')
                }
              >
                <IconVideo size={16} />
                <span>
                  {isCenterVideo ? 'Sidebar Video' : 'Watch Video Center'}
                </span>
              </button>
            )}

            <div className="deck-queue-full">
              <div className="queue-label">
                QUEUE // {queue.length} TRACKS
              </div>

              {queue.map((t, i) => {
                const thumb = artOf(t);
                return (
                  <div
                    key={`${t.audiusId}-${i}`}
                    className={`queue-row ${i === index ? 'current' : ''}`}
                  >
                    <button
                      type="button"
                      className="queue-row-main"
                      onClick={() => playFromQueue(i)}
                      title="Jump to this track"
                    >
                      {thumb ? (
                        <img
                          className="queue-thumb"
                          src={thumb}
                          alt={t.title}
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                      ) : (
                        <div className="queue-thumb">♪</div>
                      )}

                      <div className="queue-row-info">
                        <span className="q-title">{t.title}</span>
                        <span className="q-artist">{t.artist}</span>
                      </div>
                    </button>

                    <div className="queue-row-controls">
                      <button
                        type="button"
                        className="queue-move-btn"
                        disabled={i === 0}
                        onClick={() => moveQueueItem(i, i - 1)}
                        title="Move up"
                      >
                        <IconArrowUp size={14} />
                      </button>
                      <button
                        type="button"
                        className="queue-move-btn"
                        disabled={i === queue.length - 1}
                        onClick={() => moveQueueItem(i, i + 1)}
                        title="Move down"
                      >
                        <IconArrowDown size={14} />
                      </button>
                      <button
                        type="button"
                        className="queue-remove-btn"
                        onClick={() => removeFromQueue(i)}
                        title="Remove from queue"
                      >
                        <IconTrash size={13} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="deck-empty">
            <IconHeadphones size={38} />
            <p>Pick a track from the wall to load the deck.</p>
          </div>
        )}
      </aside>

      {/* PERSISTENT YOUTUBE PLAYER HOST */}
      <div
        className={`yt-host ${
          !isYouTube
            ? 'yt-host-hidden'
            : isCenterVideo
            ? 'yt-host-center'
            : 'yt-host-sidebar'
        }`}
        onClick={(e) => {
          if (isCenterVideo && e.target === e.currentTarget) {
            setVideoMode('sidebar');
          }
        }}
      >
        <div
          className="yt-host-inner"
          onClick={(e) => {
            if (isCenterVideo) e.stopPropagation();
          }}
        >
          {isCenterVideo && (
            <div className="yt-center-topbar">
              <div className="yt-center-info">
                <div className="yt-center-eyebrow">VIDEO DECK</div>
                <div className="yt-center-title">{currentTrack.title}</div>
                <div className="yt-center-artist">{currentTrack.artist}</div>
              </div>

              <div className="yt-center-actions">
                <button
                  type="button"
                  className="yt-center-side-btn"
                  onClick={() => setVideoMode('sidebar')}
                >
                  <IconVideo size={15} />
                  <span>Sidebar</span>
                </button>
                <button
                  type="button"
                  className="yt-center-close-btn"
                  onClick={() => setVideoMode('sidebar')}
                >
                  <IconClose size={20} />
                </button>
              </div>
            </div>
          )}

          <div className="yt-host-video">
            <YouTubePlayer />
          </div>
        </div>
      </div>

      {/* MOBILE BOTTOM NAV */}
      <nav className="mobile-bottom-nav">
        <NavLink to="/" end className="mobile-nav-item">
          <IconHome size={21} />
          <span>Home</span>
        </NavLink>
        <NavLink to="/search" className="mobile-nav-item">
          <IconSearch size={21} />
          <span>Search</span>
        </NavLink>
        <NavLink to={user ? '/playlists' : '/auth'} className="mobile-nav-item">
          <IconFolder size={21} />
          <span>Lists</span>
        </NavLink>
        <NavLink to={user ? '/favorites' : '/auth'} className="mobile-nav-item">
          <IconHeart size={21} />
          <span>Liked</span>
        </NavLink>
        <NavLink to={user ? '/profile' : '/auth'} className="mobile-nav-item">
          <IconUser size={21} />
          <span>Profile</span>
        </NavLink>
      </nav>

      <LyricsPanel />
      <PlayerBar />
    </div>
  );
}