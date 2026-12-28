import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import PlayerBar from './PlayerBar';
import YouTubePlayer from './YouTubePlayer';
import LyricsPanel from './LyricsPanel';
import SearchBar from './SearchBar';
import api from '../api/client';
import { useKeyboardShortcuts } from '../hooks/useKeyboardShortcuts';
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

  useKeyboardShortcuts();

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
    const closeDeck = () => setDeckOpen(false);
    window.addEventListener('toggle-deck', toggleDeck);
    window.addEventListener('close-deck', closeDeck);
    return () => {
      window.removeEventListener('toggle-deck', toggleDeck);
      window.removeEventListener('close-deck', closeDeck);
    };
  }, []);

  function handleLogout() {
    logout();
    navigate('/auth');
  }

  const isYouTube = currentTrack?.source === 'youtube';
  const isCenterVideo = isYouTube && videoMode === 'center';

  return (
    <div className={`reverie-shell ${currentTrack ? 'has-track' : 'no-track'} ${isYouTube && currentTrack ? 'has-video' : ''}`}>
      <style>{`
        .yt-host.yt-host-center {
          position: fixed !important;
          top: 92px !important;
          left: 50% !important;
          right: auto !important;
          bottom: auto !important;
          transform: translateX(-50%) !important;
          width: min(680px, 86vw) !important;
          max-height: calc(100vh - 210px) !important;
          border-radius: 18px !important;
          overflow: hidden !important;
          padding: 0 !important;
          z-index: 60 !important;
          display: flex !important;
          justify-content: center !important;
          align-items: flex-start !important;
        }
        .yt-host.yt-host-center .yt-host-inner {
          width: 100% !important;
          max-width: 680px !important;
          max-height: calc(100vh - 210px) !important;
          height: auto !important;
          border-radius: 18px !important;
          overflow: hidden !important;
          display: flex !important;
          flex-direction: column !important;
        }
        .yt-host.yt-host-center .yt-center-topbar {
          padding: 10px 14px !important;
          flex-shrink: 0 !important;
        }
        .yt-host.yt-host-center .yt-center-title {
          font-size: 0.92rem !important;
          white-space: nowrap !important;
          overflow: hidden !important;
          text-overflow: ellipsis !important;
          max-width: 100% !important;
        }
        .yt-host.yt-host-center .yt-host-video {
          width: 100% !important;
          aspect-ratio: 16 / 9 !important;
          height: auto !important;
          max-height: 360px !important;
          min-height: 0 !important;
        }
        .yt-host.yt-host-center .yt-host-video iframe,
        .yt-host.yt-host-center .yt-player-wrap,
        .yt-host.yt-host-center .yt-player-inner {
          width: 100% !important;
          height: 100% !important;
          min-height: 0 !important;
        }
        @media (max-width: 720px) {
          .yt-host.yt-host-center {
            top: 76px !important;
            width: 94vw !important;
          }
          .yt-host.yt-host-center .yt-host-inner {
            max-width: 94vw !important;
          }
          .yt-host.yt-host-center .yt-host-video {
            max-height: 240px !important;
          }
        }
      `}</style>

      {/* Ambient background glows */}
      <div className="ambient-bg" aria-hidden="true">
        <span className="ambient-orb orb-a" />
        <span className="ambient-orb orb-b" />
      </div>

      {/* Header */}
      <header className="vinyl-header">
        <Link to="/" className="vinyl-brand">
          <div className="vinyl-brand-badge">
            <img src="/logo.jpg?v=2" alt="Reverie" />
          </div>
          <div className="vinyl-brand-text">
            <span className="vinyl-brand-name">reverie</span>
            <span className="vinyl-brand-sub">feel every beat</span>
          </div>
        </Link>

        <SearchBar />

        <div className="header-right">
          <button
            type="button"
            className={`glass-pill-btn deck-toggle-btn ${deckOpen ? 'active' : ''}`}
            onClick={() => setDeckOpen((v) => !v)}
            title="Queue / Now Playing"
          >
            <IconHeadphones size={15} />
            <span>Queue</span>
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
                    <IconShield size={13} />
                  </span>
                )}
              </Link>
              <button className="glass-pill-btn icon-pill" onClick={handleLogout}>
                <IconLogOut size={15} />
                <span className="logout-text">Log out</span>
              </button>
            </>
          ) : (
            <button
              className="glass-pill-btn primary"
              onClick={() => navigate('/auth')}
            >
              Sign in
            </button>
          )}
        </div>
      </header>

      {/* Body: Sidebar + Main */}
      <div className="vinyl-body">
        <aside className="vinyl-sidebar" aria-label="Navigation">
          <NavLink to="/" end className="side-link" title="Home">
            <IconHome size={19} />
            <span>Home</span>
          </NavLink>
          <NavLink to="/search" className="side-link" title="Search">
            <IconSearch size={19} />
            <span>Search</span>
          </NavLink>
          <Link to="/#trending" className="side-link" title="Trending">
            <IconFlame size={19} />
            <span>Trending</span>
          </Link>

          {user && (
            <>
              <NavLink to="/favorites" className="side-link" title="Liked">
                <IconHeart size={19} />
                <span>Liked</span>
              </NavLink>
              <NavLink to="/playlists" className="side-link" title="Playlists">
                <IconFolder size={19} />
                <span>Playlists</span>
              </NavLink>
              <NavLink to="/history" className="side-link" title="History">
                <IconHeadphones size={19} />
                <span>History</span>
              </NavLink>
              <NavLink to="/people" className="side-link" title="People">
                <IconUsers size={19} />
                <span>People</span>
              </NavLink>
              <NavLink to="/profile" className="side-link" title="Profile">
                <IconUser size={19} />
                <span>Profile</span>
              </NavLink>
            </>
          )}

          {user?.role === 'ADMIN' && (
            <NavLink to="/admin" className="side-link" title="Admin">
              <IconShield size={19} />
              <span>Admin</span>
            </NavLink>
          )}

          {user && playlists.length > 0 && (
            <div className="side-playlists">
              <div className="side-divider">PLAYLISTS</div>
              {playlists.slice(0, 8).map((p) => (
                <Link
                  key={p.id}
                  to={`/playlists/${p.id}`}
                  className="side-playlist-link"
                  title={p.name}
                >
                  <IconMusic size={13} />
                  <span>{p.name}</span>
                </Link>
              ))}
            </div>
          )}
        </aside>

        <main className="vinyl-canvas">
          <div className="vinyl-canvas-scroll">
            <Outlet />
          </div>
        </main>
      </div>

      {/* Deck Drawer */}
      {deckOpen && (
        <div className="deck-backdrop" onClick={() => setDeckOpen(false)} />
      )}

      <aside className={`deck-drawer ${deckOpen ? 'open' : ''}`}>
        <div className="deck-header">
          <div>
            <div className="deck-eyebrow">NOW SPINNING</div>
            <div className="deck-title">
              {currentTrack ? currentTrack.title : 'No Track Loaded'}
            </div>
          </div>
          <button
            type="button"
            className="deck-close-btn"
            onClick={() => setDeckOpen(false)}
            title="Close Queue"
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
                className={`glass-pill-btn center-video-btn ${
                  isCenterVideo ? 'active' : ''
                }`}
                onClick={() =>
                  setVideoMode(isCenterVideo ? 'sidebar' : 'center')
                }
              >
                <IconVideo size={15} />
                <span>
                  {isCenterVideo ? 'Sidebar Video' : 'Watch Video Center'}
                </span>
              </button>
            )}

            <div className="deck-queue-full">
              <div className="queue-label">
                QUEUE — {queue.length} TRACKS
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
                      title="Jump to track"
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
                        title="Remove"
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
            <IconHeadphones size={36} />
            <p>Pick an album from the shelf to start spinning.</p>
          </div>
        )}
      </aside>

      {/* Persistent YouTube Player Host */}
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

      {/* Mobile Bottom Nav */}
      <nav className="mobile-bottom-nav">
        <NavLink to="/" end className="mobile-nav-item">
          <IconHome size={20} />
          <span>Home</span>
        </NavLink>
        <NavLink to="/search" className="mobile-nav-item">
          <IconSearch size={20} />
          <span>Search</span>
        </NavLink>
        <NavLink to={user ? '/playlists' : '/auth'} className="mobile-nav-item">
          <IconFolder size={20} />
          <span>Lists</span>
        </NavLink>
        <NavLink to={user ? '/favorites' : '/auth'} className="mobile-nav-item">
          <IconHeart size={20} />
          <span>Liked</span>
        </NavLink>
        <NavLink to={user ? '/profile' : '/auth'} className="mobile-nav-item">
          <IconUser size={20} />
          <span>Profile</span>
        </NavLink>
      </nav>

      <LyricsPanel />
      <PlayerBar />
    </div>
  );
}