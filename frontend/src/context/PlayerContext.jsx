import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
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

  const currentTrack = queue[index] || null;

  const playTrack = useCallback(
    (track, newQueue = null) => {
      if (!track) return;
      const list = newQueue && newQueue.length ? newQueue : [track];
      const idx = Math.max(0, list.findIndex((t) => t.audiusId === track.audiusId));

      setQueue(list);
      setIndex(idx);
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
      } else {
        if (ytPlayer) {
          try {
            ytPlayer.stopVideo?.();
          } catch (_) {}
        }
      }

      if (user) {
        api.post('/history', track).catch(() => {});
      }
    },
    [user, ytPlayer, volume]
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

    let nextIndex;
    if (shuffle && queue.length > 1) {
      do {
        nextIndex = Math.floor(Math.random() * queue.length);
      } while (nextIndex === index);
    } else {
      nextIndex = index + 1;
      if (nextIndex >= queue.length) {
        if (repeat === 'all') {
          nextIndex = 0;
        } else {
          setIsPlaying(false);
          return;
        }
      }
    }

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
    } else if (ytPlayer) {
      try {
        ytPlayer.stopVideo?.();
      } catch (_) {}
    }

    if (user) {
      api.post('/history', nextTrack).catch(() => {});
    }
  }, [queue, index, currentTrack, repeat, shuffle, ytPlayer, volume, user]);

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
    const prevTrack = queue[prev];
    if (!prevTrack) return;

    setIndex(prev);
    setProgress(0);
    setDuration(prevTrack.duration || 0);
    setIsPlaying(true);

    if (prevTrack.source === 'youtube') {
      try {
        audioRef.current?.pause?.();
      } catch (_) {}
      if (ytPlayer && prevTrack.youtubeId) {
        try {
          ytPlayer.loadVideoById(prevTrack.youtubeId);
          ytPlayer.setVolume(Math.round(volume * 100));
          ytPlayer.playVideo();
        } catch (_) {}
      }
    } else if (ytPlayer) {
      try {
        ytPlayer.stopVideo?.();
      } catch (_) {}
    }

    if (user) {
      api.post('/history', prevTrack).catch(() => {});
    }
  }, [queue, index, currentTrack, ytPlayer, volume, user]);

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
      }}
    >
      {children}
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  return useContext(PlayerContext);
}