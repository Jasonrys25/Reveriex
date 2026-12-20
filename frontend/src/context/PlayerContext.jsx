import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import api from '../api/client';
import { useAuth } from './AuthContext';

const PlayerContext = createContext(null);

export function PlayerProvider({ children }) {
  const { user } = useAuth();
  const audioRef = useRef(null);

  const [ytPlayer, setYtPlayer] = useState(null);
  const [queue, setQueue] = useState([]);
  const [index, setIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolumeState] = useState(1);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState('off');

  const relatedLoadedFor = useRef(new Set());
  const isFetchingRelated = useRef(false);

  const currentTrack = queue[index] || null;

  const fetchRelatedIntoQueue = useCallback(
    async (track, query = '') => {
      if (!track || track.source !== 'youtube' || !track.youtubeId) return;
      if (relatedLoadedFor.current.has(track.youtubeId)) return;
      if (isFetchingRelated.current) return;

      relatedLoadedFor.current.add(track.youtubeId);
      isFetchingRelated.current = true;

      try {
        const { data } = await api.get('/tracks/youtube/related', {
          params: {
            videoId: track.youtubeId,
            artist: track.artist || '',
            q: query || '',
            limit: 15,
          },
        });

        const related = data.data || [];

        if (related.length) {
          setQueue((prev) => {
            const seen = new Set(prev.map((t) => t.audiusId));
            const fresh = related.filter((t) => !seen.has(t.audiusId));
            return [...prev, ...fresh];
          });
        }
      } catch (_) {
        // ignore related fetch errors
      } finally {
        isFetchingRelated.current = false;
      }
    },
    []
  );

  const playTrack = useCallback(
    (track, newQueue = null, contextQuery = '') => {
      if (!track) return;

      const list = newQueue && newQueue.length ? newQueue : [track];
      const idx = Math.max(
        0,
        list.findIndex((t) => t.audiusId === track.audiusId)
      );

      // Shuffle the upcoming queue if shuffle is enabled
      let finalQueue = list;
      let finalIndex = idx;

      if (shuffle && list.length > 1) {
        const others = list.filter((t) => t.audiusId !== track.audiusId);
        for (let i = others.length - 1; i > 0; i--) {
          const j = Math.floor(Math.random() * (i + 1));
          [others[i], others[j]] = [others[j], others[i]];
        }
        finalQueue = [track, ...others];
        finalIndex = 0;
      }

      setQueue(finalQueue);
      setIndex(finalIndex);
      setProgress(0);
      setDuration(track.duration || 0);
      setIsPlaying(true);

      if (track.source === 'youtube') {
        try {
          audioRef.current?.pause?.();
        } catch (_) {}

        if (ytPlayer && track.youtubeId) {
          try {
            ytPlayer.loadVideoById(track.youtubeId);
            ytPlayer.setVolume(Math.round(volume * 100));
            ytPlayer.playVideo();
          } catch (_) {}
        }

        // Auto-suggest related tracks / same genre
        if (!newQueue || newQueue.length <= 1) {
          fetchRelatedIntoQueue(track, contextQuery);
        } else {
          // Also append related tracks so shuffle/next keeps suggesting similar artists
          fetchRelatedIntoQueue(track, contextQuery);
        }
      } else if (ytPlayer) {
        try {
          ytPlayer.stopVideo?.();
        } catch (_) {}
      }

      if (user) {
        api.post('/history', track).catch(() => {});
      }
    },
    [user, ytPlayer, volume, shuffle, fetchRelatedIntoQueue]
  );

  const advanceToIndex = useCallback(
    (nextIndex) => {
      const nextTrack = queue[nextIndex];
      if (!nextTrack) return;

      setIndex(nextIndex);
      setProgress(0);
      setDuration(nextTrack.duration || 0);
      setIsPlaying(true);

      if (nextTrack.source === 'youtube') {
        try {
          audioRef.current?.pause?.();
        } catch (_) {}

        if (ytPlayer && nextTrack.youtubeId) {
          try {
            ytPlayer.loadVideoById(nextTrack.youtubeId);
            ytPlayer.setVolume(Math.round(volume * 100));
            ytPlayer.playVideo();
          } catch (_) {}
        }

        // Fetch more related tracks if running low
        if (nextIndex >= queue.length - 3) {
          fetchRelatedIntoQueue(nextTrack);
        }
      } else if (ytPlayer) {
        try {
          ytPlayer.stopVideo?.();
        } catch (_) {}
      }

      if (user) {
        api.post('/history', nextTrack).catch(() => {});
      }
    },
    [queue, ytPlayer, volume, user, fetchRelatedIntoQueue]
  );

  const playNext = useCallback(() => {
    if (!queue.length) return;

    if (repeat === 'one' && currentTrack) {
      if (currentTrack.source === 'youtube' && ytPlayer) {
        try {
          ytPlayer.seekTo(0, true);
          ytPlayer.playVideo();
        } catch (_) {}
      } else if (audioRef.current) {
        audioRef.current.currentTime = 0;
        audioRef.current.play().catch(() => {});
      }
      return;
    }

    if (queue.length === 1 && currentTrack?.source === 'youtube') {
      fetchRelatedIntoQueue(currentTrack);
      return;
    }

    let nextIndex;

    if (shuffle && queue.length > 1) {
      do {
        nextIndex = Math.floor(Math.random() * queue.length);
      } while (nextIndex === index && queue.length > 1);
    } else {
      nextIndex = index + 1;

      if (nextIndex >= queue.length) {
        if (repeat === 'all') {
          nextIndex = 0;
        } else {
          // If YouTube track and end of queue, fetch related and keep going
          if (currentTrack?.source === 'youtube') {
            fetchRelatedIntoQueue(currentTrack);
          } else {
            setIsPlaying(false);
          }
          return;
        }
      }
    }

    advanceToIndex(nextIndex);
  }, [
    queue,
    index,
    currentTrack,
    repeat,
    shuffle,
    ytPlayer,
    advanceToIndex,
    fetchRelatedIntoQueue,
  ]);

  const togglePlay = useCallback(() => {
    if (!currentTrack) return;

    if (currentTrack.source === 'youtube') {
      if (!ytPlayer) {
        setIsPlaying((p) => !p);
        return;
      }

      if (isPlaying) {
        try {
          ytPlayer.pauseVideo();
        } catch (_) {}
        setIsPlaying(false);
      } else {
        try {
          ytPlayer.playVideo();
        } catch (_) {}
        setIsPlaying(true);
      }
      return;
    }

    const el = audioRef.current;
    if (!el) return;

    if (el.paused) {
      el.play().catch(() => {});
      setIsPlaying(true);
    } else {
      el.pause();
      setIsPlaying(false);
    }
  }, [currentTrack, isPlaying, ytPlayer]);

  const playPrev = useCallback(() => {
    if (!queue.length) return;

    if (currentTrack?.source === 'youtube' && ytPlayer) {
      if ((ytPlayer.getCurrentTime?.() || 0) > 3) {
        try {
          ytPlayer.seekTo(0, true);
        } catch (_) {}
        return;
      }
    } else if (audioRef.current && audioRef.current.currentTime > 3) {
      audioRef.current.currentTime = 0;
      return;
    }

    const prev = (index - 1 + queue.length) % queue.length;
    advanceToIndex(prev);
  }, [queue, index, currentTrack, ytPlayer, advanceToIndex]);

  function seek(time) {
    if (currentTrack?.source === 'youtube') {
      try {
        ytPlayer?.seekTo?.(time, true);
      } catch (_) {}
      setProgress(time);
      return;
    }
    if (audioRef.current) {
      audioRef.current.currentTime = time;
      setProgress(time);
    }
  }

  function setVolume(v) {
    setVolumeState(v);
    if (audioRef.current) audioRef.current.volume = v;
    if (ytPlayer) {
      try {
        ytPlayer.setVolume?.(Math.round(v * 100));
      } catch (_) {}
    }
  }

  function toggleShuffle() {
    setShuffle((s) => !s);
  }

  function cycleRepeat() {
    setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'));
  }

  useEffect(() => {
    if (!ytPlayer || currentTrack?.source !== 'youtube') return;

    const id = setInterval(() => {
      try {
        const t = ytPlayer.getCurrentTime?.();
        const d = ytPlayer.getDuration?.();
        if (typeof t === 'number') setProgress(t);
        if (typeof d === 'number' && d > 0) setDuration(d);
      } catch (_) {}
    }, 500);

    return () => clearInterval(id);
  }, [ytPlayer, currentTrack]);

  const handleYtStateChange = useCallback(
    (state) => {
      if (state === 1) setIsPlaying(true);
      if (state === 2) setIsPlaying(false);
      if (state === 0) {
        setIsPlaying(false);
        playNext();
      }
    },
    [playNext]
  );

  return (
    <PlayerContext.Provider
      value={{
        currentTrack,
        queue,
        index,
        isPlaying,
        progress,
        duration,
        volume,
        shuffle,
        repeat,
        audioRef,
        ytPlayer,
        setYtPlayer,
        handleYtStateChange,
        playTrack,
        togglePlay,
        playNext,
        playPrev,
        seek,
        setVolume,
        setProgress,
        setDuration,
        toggleShuffle,
        cycleRepeat,
        fetchRelatedIntoQueue,
      }}
    >
      {children}
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  return useContext(PlayerContext);
}