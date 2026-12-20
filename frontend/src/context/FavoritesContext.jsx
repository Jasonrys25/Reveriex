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
    const currentlyLiked = favoriteIds.has(id);

    // Optimistic update immediately so UI feels instant (0ms delay)
    if (currentlyLiked) {
      setFavorites((prev) => prev.filter((f) => f.track?.audiusId !== id));
    } else {
      const optimistic = {
        id: `optimistic-${id}`,
        userId: user.id,
        track,
        createdAt: new Date().toISOString(),
      };
      setFavorites((prev) => [
        optimistic,
        ...prev.filter((f) => f.track?.audiusId !== id),
      ]);
    }

    try {
      if (currentlyLiked) {
        await api.delete(`/favorites/${encodeURIComponent(id)}`);
        return false;
      } else {
        const { data } = await api.post('/favorites', track);
        const created = data?.data;
        if (created) {
          setFavorites((prev) =>
            prev.map((f) => (f.track?.audiusId === id ? created : f))
          );
        }
        return true;
      }
    } catch (err) {
      // Revert optimistic change if request fails
      if (currentlyLiked) {
        setFavorites((prev) => [
          {
            id: `revert-${id}`,
            userId: user.id,
            track,
            createdAt: new Date().toISOString(),
          },
          ...prev.filter((f) => f.track?.audiusId !== id),
        ]);
      } else {
        setFavorites((prev) =>
          prev.filter((f) => f.track?.audiusId !== id)
        );
      }
      throw err;
    }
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