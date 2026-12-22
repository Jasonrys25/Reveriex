import { createContext, useContext, useEffect, useState } from 'react';
import api from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (!token) {
      setLoading(false);
      return;
    }

    api
      .get('/auth/me')
      .then(({ data }) => setUser(data.user))
      .catch(() => {
        localStorage.removeItem('token');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  async function login(email, password) {
    const { data } = await api.post('/auth/login', { email, password });
    localStorage.setItem('token', data.token);
    setUser(data.user);
    return data.user;
  }

  async function register(email, username, password) {
    const { data } = await api.post('/auth/register', {
      email,
      username,
      password,
    });
    localStorage.setItem('token', data.token);
    setUser(data.user);
    return data.user;
  }

  async function loginWithGoogle(accessToken, expiresIn = 3600) {
    const { data } = await api.post('/auth/google', {
      accessToken,
      expiresIn,
    });
    localStorage.setItem('token', data.token);
    setUser(data.user);
    return data.user;
  }

  async function connectYoutube(accessToken, expiresIn = 3600) {
    await api.post('/youtube/connect', { accessToken, expiresIn });
    setUser((prev) => (prev ? { ...prev, youtubeTokenValid: true } : prev));
  }

  async function importYoutubePlaylists(accessToken) {
    const { data } = await api.post('/youtube/import-playlists', {
      accessToken,
    });
    window.dispatchEvent(new Event('playlists-updated'));
    return data?.data || { playlists: [], totalTracks: 0 };
  }

  function logout() {
    localStorage.removeItem('token');
    setUser(null);
  }

  function updateUser(patch) {
    setUser((prev) => (prev ? { ...prev, ...patch } : prev));
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        login,
        register,
        loginWithGoogle,
        connectYoutube,
        importYoutubePlaylists,
        logout,
        updateUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}