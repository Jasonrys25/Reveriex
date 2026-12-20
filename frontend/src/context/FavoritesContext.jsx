import { createContext, useContext, useEffect, useMemo, useState } from 'react';
import api from '../api/client';
import { useAuth } from './AuthContext';

const FavoritesContext = createContext(null);

export function FavoritesProvider({ children }) {
  const { user } = useAuth();
  const [favorites, setFavorites] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!user) {
      setFavorites([]);
      return;
    }
    setLoading(true);
    api
      .get('/favorites')
      .then(({ data }) =>
        setFavorites(Array.isArray(data?.data) ? data.data : [])
      )
      .catch(() => setFavorites([]))
      .finally(() => setLoading(false));
  }, [user]);

  const favoriteIds = useMemo(
    () => new Set(favorites.map((f) => f.track?.audiusId).filter(Boolean)),
    [favorites]
  );

  function isFavorite(audiusId) {
    return favoriteIds.has(audiusId);
  }

  async function toggleFavorite(track) {
    if (!user) throw new Error('Please log in to like songs');
    if (!track?.audiusId) throw new Error('Invalid track');

    const id = track.audiusId;

    if (favoriteIds.has(id)) {
      await api.delete(`/favorites/${encodeURIComponent(id)}`);
      setFavorites((prev) =>
        prev.filter((f) => f.track?.audiusId !== id)
      );
      return false;
    }

    const { data } = await api.post('/favorites', track);
    const created = data?.data;
    setFavorites((prev) => [
      created,
      ...prev.filter((f) => f.track?.audiusId !== id),
    ]);
    return true;
  }

  return (
    <FavoritesContext.Provider
      value={{ favorites, loading, isFavorite, toggleFavorite }}
    >
      {children}
    </FavoritesContext.Provider>
  );
}

export function useFavorites() {
  return useContext(FavoritesContext);
}