import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { PlayerProvider } from './context/PlayerContext';
import Layout from './components/Layout';
import Discover from './pages/Discover';
import Search from './pages/Search';
import Playlists from './pages/Playlists';
import PlaylistDetail from './pages/PlaylistDetail';
import Favorites from './pages/Favorites';
import Auth from './pages/Auth';
import Admin from './pages/Admin';

function Protected({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <p className="muted">Loading...</p>;
  if (!user) return <Navigate to="/auth" replace />;
  return children;
}

function AdminProtected({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <p className="muted">Loading...</p>;
  if (!user || user.role !== 'ADMIN') return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  return (
    <AuthProvider>
      <PlayerProvider>
        <BrowserRouter>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<Discover />} />
              <Route path="search" element={<Search />} />
              <Route path="auth" element={<Auth />} />
              <Route
                path="playlists"
                element={<Protected><Playlists /></Protected>}
              />
              <Route
                path="playlists/:id"
                element={<Protected><PlaylistDetail /></Protected>}
              />
              <Route
                path="favorites"
                element={<Protected><Favorites /></Protected>}
              />
              <Route
                path="admin"
                element={
                  <AdminProtected>
                    <Admin />
                  </AdminProtected>
                }
              />
            </Route>
          </Routes>
        </BrowserRouter>
      </PlayerProvider>
    </AuthProvider>
  );
}