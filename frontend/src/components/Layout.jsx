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
} from './Icons';

export default function Layout() {
  const { user, logout } = useAuth();
  const { currentTrack, queue, index } = usePlayer();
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

  return (
    <div className="spotify-shell">
      <div className="shell-main">
        {/* Desktop Left Sidebar */}
        <aside className="sidebar-left">
          <div className="sidebar-box brand-box">
            <div className="brand-badge">
              <img src="/logo.jpg?v=2" alt="Reverie" className="brand-logo" />
            </div>
            <span className="brand-name">Reverie</span>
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

        {/* Desktop Right Sidebar (also hosts YouTube player on mobile via fixed CSS) */}
        <aside className="sidebar-right">
          <div className="np-header">
            <span>{currentTrack ? 'Now Playing' : 'Based on your taste'}</span>
          </div>

          <div className={isYouTube ? 'yt-visible' : 'yt-hidden'}>
            <YouTubePlayer />
          </div>

          {currentTrack ? (
            <div className="np-card">
              {currentTrack.artworkUrl && !isYouTube && (
                <img
                  className="np-art"
                  src={currentTrack.artworkUrl}
                  alt={currentTrack.title}
                />
              )}

              <div className="np-title">{currentTrack.title}</div>
              <div className="np-artist">{currentTrack.artist}</div>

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
              <div className="np-placeholder-art">
                <IconHeadphones size={44} />
              </div>
              <h3>Start listening</h3>
              <p className="muted">
                Play any track to see details and up-next queue here.
              </p>
            </div>
          )}
        </aside>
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