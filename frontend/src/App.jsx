import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './components/ToastContext';
import { FavoritesProvider } from './context/FavoritesContext';
import { PlayerProvider } from './context/PlayerContext';
import Layout from './components/Layout';
import Discover from './pages/Discover';
import Search from './pages/Search';
import Playlists from './pages/Playlists';
import PlaylistDetail from './pages/PlaylistDetail';
import Favorites from './pages/Favorites';
import History from './pages/History';
import Auth from './pages/Auth';
import Admin from './pages/Admin';
import People from './pages/People';
import Profile from './pages/Profile';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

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
    <GoogleOAuthProvider
      clientId={GOOGLE_CLIENT_ID || 'google-client-id-not-configured'}
    >
      <ToastProvider>
        <AuthProvider>
          <FavoritesProvider>
            <PlayerProvider>
              <BrowserRouter>
                <Routes>
                  <Route element={<Layout />}>
                    <Route index element={<Discover />} />
                    <Route path="search" element={<Search />} />
                    <Route path="auth" element={<Auth />} />
                    <Route
                      path="playlists"
                      element={
                        <Protected>
                          <Playlists />
                        </Protected>
                      }
                    />
                    <Route
                      path="playlists/:id"
                      element={
                        <Protected>
                          <PlaylistDetail />
                        </Protected>
                      }
                    />
                    <Route
                      path="favorites"
                      element={
                        <Protected>
                          <Favorites />
                        </Protected>
                      }
                    />
                    <Route
                      path="history"
                      element={
                        <Protected>
                          <History />
                        </Protected>
                      }
                    />
                    <Route
                      path="people"
                      element={
                        <Protected>
                          <People />
                        </Protected>
                      }
                    />
                    <Route
                      path="profile"
                      element={
                        <Protected>
                          <Profile />
                        </Protected>
                      }
                    />
                    <Route
                      path="profile/:username"
                      element={
                        <Protected>
                          <Profile />
                        </Protected>
                      }
                    />
                    <Route
                      path="admin"
                      element={
                        <AdminProtected>
                          <Admin />
                        </AdminProtected>
                      }
                    />
                    <Route path="*" element={<Navigate to="/" replace />} />
                  </Route>
                </Routes>
              </BrowserRouter>
            </PlayerProvider>
          </FavoritesProvider>
        </AuthProvider>
      </ToastProvider>
    </GoogleOAuthProvider>
  );
}