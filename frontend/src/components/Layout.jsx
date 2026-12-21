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
  IconLibrary,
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
} from './Icons';

export default function Layout() {
  const { user, logout } = useAuth();
  const {
    currentTrack,
    queue,
    index,
    videoMode,
    setVideoMode,
  } = usePlayer();
  const navigate = useNavigate();

  const [playlists, setPlaylists] = useState([]);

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

  function handleLogout() {
    logout();
    navigate('/auth');
  }

  const upNext = queue.slice(index + 1, index + 4);
  const isYouTube = currentTrack?.source === 'youtube';
  const isCenterVideo = isYouTube && videoMode === 'center';
  const isSidebarVideo = isYouTube && videoMode !== 'center';

  return (
    <div className={`spotify-shell ${currentTrack ? 'has-track' : 'no-track'}`}>
      {/* Animated pixel background blocks */}
      <div className="pixel-bg-decor" aria-hidden="true">
        <span className="px-block b1" />
        <span className="px-block b2" />
        <span className="px-block b3" />
        <span className="px-block b4" />
        <span className="px-block b5" />
        <span className="px-block b6" />
      </div>

      <div className="shell-main">
        {/* Left Sidebar */}
        <aside className="sidebar-left">
          <div className="sidebar-box brand-box">
            <div className="brand-badge">
              <img src="/logo.jpg?v=2" alt="Reverie" className="brand-logo" />
            </div>
            <div className="brand-text-wrap">
              <span className="brand-name">REVERIE</span>
              <span className="brand-sub">PIXEL MUSIC</span>
            </div>
          </div>

          <div className="sidebar-box nav-box">
            <Link to="/" className="side-nav-item">
              <IconHome size={22} />
              <span>Home</span>
            </Link>
            <NavLink to="/search" className="side-nav-item">
              <IconSearch size={22} />
              <span>Search</span>
            </NavLink>
          </div>

          <div className="sidebar-box library-box">
            <div className="library-header">
              <IconLibrary size={20} />
              <span>Your Library</span>
            </div>

            <div className="library-links">
              <NavLink to="/" end className="lib-item">
                <IconFlame size={18} />
                <span>Trending PH</span>
              </NavLink>

              {user && (
                <>
                  <NavLink to="/favorites" className="lib-item">
                    <IconHeart size={18} />
                    <span>Liked Songs</span>
                  </NavLink>
                  <NavLink to="/playlists" className="lib-item">
                    <IconFolder size={18} />
                    <span>All Playlists</span>
                  </NavLink>
                  <NavLink to="/people" className="lib-item">
                    <IconUsers size={18} />
                    <span>Find People</span>
                  </NavLink>
                  <NavLink to="/profile" className="lib-item">
                    <IconUser size={18} />
                    <span>My Profile</span>
                  </NavLink>
                </>
              )}

              {user?.role === 'ADMIN' && (
                <NavLink to="/admin" className="lib-item">
                  <IconShield size={18} />
                  <span>Admin Panel</span>
                </NavLink>
              )}
            </div>

            {user && playlists.length > 0 && (
              <div className="library-playlists">
                {playlists.map((p) => (
                  <Link
                    key={p.id}
                    to={`/playlists/${p.id}`}
                    className="lib-playlist-link"
                  >
                    <IconMusic size={16} />
                    <span>{p.name}</span>
                  </Link>
                ))}
              </div>
            )}

            {!user && (
              <div className="sidebar-cta">
                <p className="cta-title">Log in to create playlists</p>
                <button className="cta-pill-btn" onClick={() => navigate('/auth')}>
                  Log in
                </button>
              </div>
            )}
          </div>
        </aside>

        {/* Main Content */}
        <section className="main-panel">
          <header className="main-header">
            <Link to="/" className="home-pill" title="Home">
              <IconHome size={22} />
            </Link>

            <SearchBar />

            <div className="header-auth">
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

          <div className="main-scroll">
            <Outlet />
          </div>
        </section>

        {/* Right Sidebar */}
        <aside className="sidebar-right">
          <div className="np-header">
            <span>{currentTrack ? 'Now Playing' : 'Based on your taste'}</span>
          </div>

          {isSidebarVideo && <div className="yt-sidebar-spacer" />}

          {currentTrack ? (
            <div className="np-card">
              {currentTrack.artworkUrl && (!isYouTube || isCenterVideo) && (
                <img
                  className="np-art pixel-art"
                  src={currentTrack.artworkUrl}
                  alt={currentTrack.title}
                />
              )}

              <div className="np-title">{currentTrack.title}</div>
              <div className="np-artist">{currentTrack.artist}</div>

              {isYouTube && (
                <button
                  type="button"
                  className={`row-action-btn center-video-btn ${
                    isCenterVideo ? 'active' : ''
                  }`}
                  onClick={() =>
                    setVideoMode(isCenterVideo ? 'sidebar' : 'center')
                  }
                  title={
                    isCenterVideo
                      ? 'Move video back to sidebar'
                      : 'Watch video in center'
                  }
                >
                  <IconVideo size={16} />
                  <span>
                    {isCenterVideo ? 'Sidebar Video' : 'Center Video'}
                  </span>
                </button>
              )}

              {upNext.length > 0 && (
                <div className="queue-preview">
                  <div className="queue-label">Next in queue</div>
                  {upNext.map((t) => (
                    <div key={t.audiusId || t.youtubeId} className="queue-item">
                      <span className="q-title">{t.title}</span>
                      <span className="q-artist">{t.artist}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="np-empty">
              <div className="np-placeholder-art pixel-art">
                <IconHeadphones size={44} />
              </div>
              <h3>Ready to play</h3>
              <p className="muted">
                Choose a block from Trending, Search or a Playlist to start.
              </p>
            </div>
          )}
        </aside>
      </div>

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
                <div className="yt-center-eyebrow">Video Mode</div>
                <div className="yt-center-title">{currentTrack.title}</div>
                <div className="yt-center-artist">{currentTrack.artist}</div>
              </div>

              <div className="yt-center-actions">
                <button
                  type="button"
                  className="yt-center-side-btn"
                  onClick={() => setVideoMode('sidebar')}
                  title="Move video back to sidebar"
                >
                  <IconVideo size={15} />
                  <span>Sidebar</span>
                </button>
                <button
                  type="button"
                  className="yt-center-close-btn"
                  onClick={() => setVideoMode('sidebar')}
                  title="Close center video"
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

      {/* Mobile Bottom Navigation */}
      <nav className="mobile-bottom-nav">
        <NavLink to="/" end className="mobile-nav-item">
          <IconHome size={22} />
          <span>Home</span>
        </NavLink>
        <NavLink to="/search" className="mobile-nav-item">
          <IconSearch size={22} />
          <span>Search</span>
        </NavLink>
        <NavLink
          to={user ? '/playlists' : '/auth'}
          className="mobile-nav-item"
        >
          <IconFolder size={22} />
          <span>Library</span>
        </NavLink>
        <NavLink
          to={user ? '/favorites' : '/auth'}
          className="mobile-nav-item"
        >
          <IconHeart size={22} />
          <span>Liked</span>
        </NavLink>
        <NavLink
          to={user ? '/profile' : '/auth'}
          className="mobile-nav-item"
        >
          <IconUser size={22} />
          <span>Profile</span>
        </NavLink>
      </nav>

      <LyricsPanel />
      <PlayerBar />
    </div>
  );
}