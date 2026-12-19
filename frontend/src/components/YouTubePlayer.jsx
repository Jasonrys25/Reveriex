import { useEffect, useRef } from 'react';
import { usePlayer } from '../context/PlayerContext';

let ytApiPromise = null;

function loadYouTubeAPI() {
  if (window.YT && window.YT.Player) return Promise.resolve();
  if (ytApiPromise) return ytApiPromise;

  ytApiPromise = new Promise((resolve) => {
    const existing = document.querySelector(
      'script[src="https://www.youtube.com/iframe_api"]'
    );
    if (!existing) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      document.body.appendChild(tag);
    }

    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      if (prev) prev();
      resolve();
    };
  });

  return ytApiPromise;
}

export default function YouTubePlayer() {
  const {
    currentTrack,
    isPlaying,
    ytPlayer,
    setYtPlayer,
    handleYtStateChange,
  } = usePlayer();

  const containerRef = useRef(null);
  const playerRef = useRef(null);
  const onStateChangeRef = useRef(handleYtStateChange);

  onStateChangeRef.current = handleYtStateChange;

  useEffect(() => {
    let cancelled = false;

    loadYouTubeAPI().then(() => {
      if (cancelled || playerRef.current || !containerRef.current) return;
      if (!window.YT || !window.YT.Player) return;

      playerRef.current = new window.YT.Player(containerRef.current, {
        width: '100%',
        height: '100%',
        videoId: '',
        playerVars: {
          playsinline: 1,
          controls: 0,
          modestbranding: 1,
          rel: 0,
          origin: window.location.origin,
        },
        events: {
          onReady: (e) => {
            if (!cancelled) {
              setYtPlayer(e.target);
              const vol = 100;
              try {
                e.target.setVolume(vol);
              } catch (_) {}
            }
          },
          onStateChange: (e) => {
            onStateChangeRef.current?.(e.data);
          },
        },
      });
    });

    return () => {
      cancelled = true;
    };
  }, [setYtPlayer]);

  useEffect(() => {
    const p = ytPlayer;
    if (!p || !currentTrack) return;

    if (currentTrack.source === 'youtube' && currentTrack.youtubeId) {
      try {
        const currentVideoId = p.getVideoData?.()?.video_id;
        if (currentVideoId !== currentTrack.youtubeId) {
          p.loadVideoById(currentTrack.youtubeId);
        }
        if (isPlaying) {
          p.playVideo?.();
        } else {
          p.pauseVideo?.();
        }
      } catch (_) {}
    } else {
      try {
        p.stopVideo?.();
      } catch (_) {}
    }
  }, [ytPlayer, currentTrack, isPlaying]);

  return (
    <div className="yt-player-wrap">
      <div ref={containerRef} className="yt-player-inner" />
    </div>
  );
}