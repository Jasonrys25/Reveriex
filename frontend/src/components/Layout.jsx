import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import PlayerBar from './PlayerBar';
import YouTubePlayer from './YouTubePlayer';
import LyricsPanel from './LyricsPanel';
import api from '../api/client';

export default function Layout() {
  const { user, logout } = useAuth();
  const { currentTrack, queue, index, toggleLyrics, lyricsOpen } = usePlayer();
  const navigate = useNavigate();

  const [playlists, setPlaylists] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    if (!user) {
      setPlaylists([]);
      return;
    }
    api
      .get('/playlists')
      .then(({ data }) => setPlaylists(data.data))
      .catch(() => {});
  }, [user]);

  function handleLogout() {
    logout();
    navigate('/auth');
  }

  function handleSearch(e) {
    e.preventDefault();
    if (searchTerm.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchTerm.trim())}`);
    } else {
      navigate('/search');
    }
  }

  const upNext = queue.slice(index + 1, index + 4);
  const isYouTube = currentTrack?.source === 'youtube';

  return (
    <div className="spotify-shell">
      <div className="shell-main">
        <aside className="sidebar-left">
          <div className="sidebar-box nav-box">
            <Link to="/" className="side-nav-item">
              <span>🏠</span> Home
            </Link>
            <NavLink to="/search" className="side-nav-item">
              <span>🔍</span> Search
            </NavLink>
          </div>

          <div className="sidebar-box library-box">
            <div className="library-header">
              <span>📚 Your Library</span>
            </div>

            <div className="library-links">
              <NavLink to="/" className="lib-item">
                🇵🇭 Trending PH
              </NavLink>
              {user && (
                <>
                  <NavLink to="/favorites" className="lib-item">
                    ❤️ Liked Songs
                  </NavLink>
                  <NavLink to="/playlists" className="lib-item">
                    📁 All Playlists
                  </NavLink>
                </>
              )}
              {user?.role === 'ADMIN' && (
                <NavLink to="/admin" className="lib-item">
                  🛡️ Admin Panel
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
                    🎵 {p.name}
                  </Link>
                ))}
              </div>
            )}

            {!user && (
              <div className="sidebar-cta">
                <p className="cta-title">Log in to create playlists</p>
                <button onClick={() => navigate('/auth')}>Log in</button>
              </div>
            )}
          </div>
        </aside>

        <section className="main-panel">
          <header className="main-header">
            <Link to="/" className="home-pill" title="Home">
              🏠
            </Link>

            <form className="search-pill" onSubmit={handleSearch}>
              <span className="search-icon">🔍</span>
              <input
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="What do you want to play?"
              />
            </form>

            <div className="header-auth">
              {user ? (
                <>
                  <span className="user-chip">
                    @{user.username} {user.role === 'ADMIN' && '🛡️'}
                  </span>
                  <button className="pill-btn" onClick={handleLogout}>
                    Log out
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

              <button
                type="button"
                className={`lyrics-pill-btn full-width ${
                  lyricsOpen ? 'active' : ''
                }`}
                onClick={toggleLyrics}
              >
                🎤 {lyricsOpen ? 'Hide Lyrics' : 'Show Live Lyrics'}
              </button>

              {upNext.length > 0 && (
                <div className="queue-preview">
                  <div className="queue-label">Next in queue</div>
                  {upNext.map((t) => (
                    <div key={t.audiusId} className="queue-item">
                      <span className="q-title">{t.title}</span>
                      <span className="q-artist">{t.artist}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="np-empty">
              <div className="np-placeholder-art">🎧</div>
              <h3>Start listening</h3>
              <p className="muted">
                Play any track to see details, lyrics, and up-next queue here.
              </p>
            </div>
          )}
        </aside>
      </div>

      <LyricsPanel />
      <PlayerBar />
    </div>
  );
}