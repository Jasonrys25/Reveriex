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

function normalizeQueueTrack(raw) {
  if (!raw) return null;
  let audiusId = raw.audiusId;
  let youtubeId = raw.youtubeId || null;

  if (!audiusId && youtubeId) audiusId = `youtube:${youtubeId}`;
  if (!audiusId) return null;

  const idStr = String(audiusId);
  const source =
    raw.source || (idStr.startsWith('youtube:') ? 'youtube' : 'audius');

  if (!youtubeId && source === 'youtube') {
    youtubeId = idStr.replace(/^youtube:/, '');
  }

  return {
    ...raw,
    audiusId: idStr,
    source,
    youtubeId: youtubeId || null,
    title: raw.title || 'Untitled',
    artist: raw.artist || 'Unknown Artist',
    duration: Number(raw.duration) || 0,
  };
}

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

  const [lyricsOpen, setLyricsOpen] = useState(false);
  const [lyricsFullscreen, setLyricsFullscreen] = useState(false);

  const [videoMode, setVideoMode] = useState('sidebar');

  const queueRef = useRef([]);
  const indexRef = useRef(0);
  const currentQueryRef = useRef('');
  const relatedLoadedFor = useRef(new Set());
  const isFetchingRelated = useRef(false);

  useEffect(() => {
    queueRef.current = queue;
  }, [queue]);

  useEffect(() => {
    indexRef.current = index;
  }, [index]);

  const currentTrack = queue[index] || null;

  const loadTrack = useCallback(
    (track, nextIndex, nextQueue = null) => {
      if (!track) return;

      if (nextQueue) {
        queueRef.current = nextQueue;
        setQueue(nextQueue);
      }

      indexRef.current = nextIndex;
      setIndex(nextIndex);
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
      } else if (ytPlayer) {
        try {
          ytPlayer.stopVideo?.();
        } catch (_) {}
      }

      if (user) {
        api.post('/history', track).catch(() => {});
      }
    },
    [ytPlayer, volume, user]
  );

  const fetchRelatedIntoQueue = useCallback(
    async (track, query = '', autoPlay = false) => {
      if (!track || track.source !== 'youtube' || !track.youtubeId) return;

      const effectiveQuery = query || currentQueryRef.current || '';
      const key = `${track.youtubeId}|${effectiveQuery}`;

      if (relatedLoadedFor.current.has(key)) return;
      if (isFetchingRelated.current) return;

      relatedLoadedFor.current.add(key);
      isFetchingRelated.current = true;

      try {
        const { data } = await api.get('/tracks/youtube/related', {
          params: {
            videoId: track.youtubeId,
            artist: track.artist || '',
            q: effectiveQuery,
            limit: 20,
          },
        });

        const related = Array.isArray(data?.data) ? data.data : [];
        const prev = queueRef.current;
        const seen = new Set(prev.map((t) => t.audiusId));
        const fresh = related
          .map(normalizeQueueTrack)
          .filter(Boolean)
          .filter((t) => !seen.has(t.audiusId));

        if (fresh.length) {
          const nextQueue = [...prev, ...fresh];
          queueRef.current = nextQueue;
          setQueue(nextQueue);

          if (autoPlay) {
            loadTrack(fresh[0], prev.length, null);
          }
        }
      } catch (_) {
      } finally {
        isFetchingRelated.current = false;
      }
    },
    [loadTrack]
  );

  const playTrack = useCallback(
    (track, newQueue = null, contextQuery = '') => {
      const norm = normalizeQueueTrack(track);
      if (!norm) return;

      currentQueryRef.current = contextQuery || '';

      let list =
        newQueue && newQueue.length
          ? newQueue.map(normalizeQueueTrack).filter(Boolean)
          : [norm];

      if (!list.some((t) => t.audiusId === norm.audiusId)) {
        list = [norm, ...list];
      }

      let idx = list.findIndex((t) => t.audiusId === norm.audiusId);
      if (idx < 0) idx = 0;

      if (shuffle && list.length > 1) {
        const others = list.filter((t) => t.audiusId !== norm.audiusId);
        for (let i = others.length - 1; i > 0; i -= 1) {
          const j = Math.floor(Math.random() * (i + 1));
          [others[i], others[j]] = [others[j], others[i]];
        }
        list = [norm, ...others];
        idx = 0;
      }

      queueRef.current = list;
      loadTrack(list[idx], idx, list);

      if (norm.source === 'youtube') {
        fetchRelatedIntoQueue(norm, contextQuery, false);
      }
    },
    [shuffle, loadTrack, fetchRelatedIntoQueue]
  );

  // ---- NEW: queue management ----

  const addToQueue = useCallback(
    (rawTrack, position = 'end') => {
      const track = normalizeQueueTrack(rawTrack);
      if (!track) return { ok: false };

      const q = [...queueRef.current];

      // Nothing playing yet → start playing this track
      if (!q.length) {
        queueRef.current = [track];
        loadTrack(track, 0, [track]);
        return { ok: true, started: true };
      }

      const curIdx = indexRef.current;
      const existingIdx = q.findIndex((t) => t.audiusId === track.audiusId);

      if (position === 'next') {
        // Already the current track
        if (existingIdx === curIdx) {
          return { ok: true, duplicate: true };
        }

        let currentAfterRemoval = curIdx;

        if (existingIdx !== -1) {
          q.splice(existingIdx, 1);
          if (existingIdx < curIdx) currentAfterRemoval -= 1;
        }

        const insertAt = currentAfterRemoval + 1;
        q.splice(insertAt, 0, track);

        queueRef.current = q;
        setQueue(q);
        indexRef.current = currentAfterRemoval;
        setIndex(currentAfterRemoval);
        return { ok: true };
      }

      // position === 'end'
      if (existingIdx !== -1) return { ok: true, duplicate: true };

      q.push(track);
      queueRef.current = q;
      setQueue(q);
      return { ok: true };
    },
    [loadTrack]
  );

  const playFromQueue = useCallback(
    (targetIndex) => {
      const q = queueRef.current;
      if (targetIndex < 0 || targetIndex >= q.length) return;
      loadTrack(q[targetIndex], targetIndex, null);
    },
    [loadTrack]
  );

  const removeFromQueue = useCallback(
    (targetIndex) => {
      const q = [...queueRef.current];
      if (targetIndex < 0 || targetIndex >= q.length) return;

      const curIdx = indexRef.current;
      const removingCurrent = targetIndex === curIdx;

      q.splice(targetIndex, 1);

      if (!q.length) {
        queueRef.current = [];
        indexRef.current = 0;
        setQueue([]);
        setIndex(0);
        setProgress(0);
        setDuration(0);
        setIsPlaying(false);

        try {
          audioRef.current?.pause?.();
        } catch (_) {}
        try {
          ytPlayer?.stopVideo?.();
        } catch (_) {}
        return;
      }

      if (removingCurrent) {
        const newIdx = Math.min(targetIndex, q.length - 1);
        loadTrack(q[newIdx], newIdx, q);
        return;
      }

      let newCur = curIdx;
      if (targetIndex < curIdx) newCur -= 1;

      queueRef.current = q;
      indexRef.current = newCur;
      setQueue(q);
      setIndex(newCur);
    },
    [loadTrack, ytPlayer]
  );

  const moveQueueItem = useCallback((from, to) => {
    const q = [...queueRef.current];
    if (
      from === to ||
      from < 0 ||
      to < 0 ||
      from >= q.length ||
      to >= q.length
    ) {
      return;
    }

    const [item] = q.splice(from, 1);
    q.splice(to, 0, item);

    let newIndex = indexRef.current;
    if (newIndex === from) newIndex = to;
    else if (from < newIndex && to >= newIndex) newIndex -= 1;
    else if (from > newIndex && to <= newIndex) newIndex += 1;

    queueRef.current = q;
    indexRef.current = newIndex;
    setQueue(q);
    setIndex(newIndex);
  }, []);

  // ---- End queue management ----

  const advanceToIndex = useCallback(
    (nextIndex) => {
      const q = queueRef.current;
      const nextTrack = q[nextIndex];
      if (!nextTrack) return;
      loadTrack(nextTrack, nextIndex, null);
    },
    [loadTrack]
  );

  const playNext = useCallback(() => {
    const q = queueRef.current;
    const idx = indexRef.current;
    const cur = q[idx] || null;

    if (!q.length) return;

    if (repeat === 'one' && cur) {
      if (cur.source === 'youtube' && ytPlayer) {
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

    if (shuffle && q.length > 1) {
      do {
        nextIndex = Math.floor(Math.random() * q.length);
      } while (nextIndex === idx && q.length > 1);
    } else {
      nextIndex = idx + 1;

      if (nextIndex >= q.length) {
        if (repeat === 'all') {
          nextIndex = 0;
        } else {
          if (cur?.source === 'youtube') {
            fetchRelatedIntoQueue(cur, currentQueryRef.current, true);
          } else {
            setIsPlaying(false);
          }
          return;
        }
      }
    }

    advanceToIndex(nextIndex);
  }, [repeat, shuffle, ytPlayer, advanceToIndex, fetchRelatedIntoQueue]);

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
    const q = queueRef.current;
    const idx = indexRef.current;
    const cur = q[idx] || null;

    if (!q.length) return;

    if (cur?.source === 'youtube' && ytPlayer) {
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

    const prev = (idx - 1 + q.length) % q.length;
    advanceToIndex(prev);
  }, [ytPlayer, advanceToIndex]);

  function seek(time) {
    const target = Math.max(0, Number(time) || 0);
    if (currentTrack?.source === 'youtube') {
      try {
        ytPlayer?.seekTo?.(target, true);
      } catch (_) {}
      setProgress(target);
      return;
    }
    if (audioRef.current) {
      audioRef.current.currentTime = target;
      setProgress(target);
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
    setShuffle((prev) => {
      const next = !prev;
      if (next) {
        const q = queueRef.current;
        const cur = q[indexRef.current];
        if (q.length > 1 && cur) {
          const others = q.filter((t) => t.audiusId !== cur.audiusId);
          for (let i = others.length - 1; i > 0; i -= 1) {
            const j = Math.floor(Math.random() * (i + 1));
            [others[i], others[j]] = [others[j], others[i]];
          }
          const newQ = [cur, ...others];
          queueRef.current = newQ;
          setQueue(newQ);
          indexRef.current = 0;
          setIndex(0);
        }
      }
      return next;
    });
  }

  function cycleRepeat() {
    setRepeat((r) => (r === 'off' ? 'all' : r === 'all' ? 'one' : 'off'));
  }

  function toggleLyrics() {
    setLyricsOpen((v) => !v);
  }

  function toggleLyricsFullscreen() {
    setLyricsFullscreen((v) => !v);
  }

  function toggleVideoMode() {
    setVideoMode((m) => (m === 'center' ? 'sidebar' : 'center'));
  }

  useEffect(() => {
    if (!ytPlayer || currentTrack?.source !== 'youtube') return;

    const syncNow = () => {
      try {
        const t = ytPlayer.getCurrentTime?.();
        const d = ytPlayer.getDuration?.();
        if (typeof t === 'number' && !Number.isNaN(t)) setProgress(t);
        if (typeof d === 'number' && d > 0) setDuration(d);
      } catch (_) {}
    };

    syncNow();
    const id = setInterval(syncNow, 250);
    return () => clearInterval(id);
  }, [ytPlayer, currentTrack]);

  const handleYtStateChange = useCallback(
    (state) => {
      if (state === 1) {
        setIsPlaying(true);
        try {
          const t = ytPlayer?.getCurrentTime?.();
          if (typeof t === 'number') setProgress(t);
        } catch (_) {}
      }
      if (state === 2) setIsPlaying(false);
      if (state === 0) {
        setIsPlaying(false);
        playNext();
      }
    },
    [playNext, ytPlayer]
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
        lyricsOpen,
        setLyricsOpen,
        lyricsFullscreen,
        setLyricsFullscreen,
        videoMode,
        setVideoMode,
        toggleVideoMode,
        toggleLyrics,
        toggleLyricsFullscreen,
        audioRef,
        ytPlayer,
        setYtPlayer,
        handleYtStateChange,
        playTrack,
        addToQueue,
        playFromQueue,
        removeFromQueue,
        moveQueueItem,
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