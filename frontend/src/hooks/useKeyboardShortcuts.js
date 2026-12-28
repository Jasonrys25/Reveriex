import { useEffect } from 'react';
import { usePlayer } from '../context/PlayerContext';

function isTypingTarget(el) {
  if (!el) return false;
  const tag = el.tagName?.toLowerCase();
  return (
    tag === 'input' ||
    tag === 'textarea' ||
    tag === 'select' ||
    el.isContentEditable
  );
}

export function useKeyboardShortcuts() {
  const {
    currentTrack,
    isPlaying,
    volume,
    progress,
    duration,
    lyricsFullscreen,
    setLyricsFullscreen,
    setLyricsOpen,
    togglePlay,
    playNext,
    playPrev,
    seek,
    setVolume,
  } = usePlayer();

  useEffect(() => {
    function onKeyDown(e) {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target;
      if (isTypingTarget(target)) return;

      const key = e.key;

      if (key === ' ') {
        if (!currentTrack) return;
        e.preventDefault();
        togglePlay();
        return;
      }

      if (key === '/') {
        e.preventDefault();
        const input =
          document.querySelector('.vinyl-header .search-pill input') ||
          document.querySelector('.searchbar-wrap input') ||
          document.querySelector('input[aria-label*="Search"]');
        if (input) input.focus();
        return;
      }

      if (key === 'l' || key === 'L') {
        if (!currentTrack) return;
        e.preventDefault();
        setLyricsFullscreen(!lyricsFullscreen);
        setLyricsOpen(false);
        return;
      }

      if (key === 'Escape') {
        if (lyricsFullscreen) {
          setLyricsFullscreen(false);
          return;
        }
        window.dispatchEvent(new Event('close-deck'));
        return;
      }

      if (key === 'ArrowRight') {
        if (!currentTrack) return;
        e.preventDefault();
        seek(Math.min(duration || 0, progress + 5));
        return;
      }

      if (key === 'ArrowLeft') {
        if (!currentTrack) return;
        e.preventDefault();
        seek(Math.max(0, progress - 5));
        return;
      }

      if (key === 'm' || key === 'M') {
        if (!currentTrack) return;
        e.preventDefault();
        setVolume(volume > 0 ? 0 : 1);
        return;
      }

      if (key === 'n' || key === 'N') {
        if (!currentTrack) return;
        e.preventDefault();
        playNext();
        return;
      }

      if (key === 'p' || key === 'P') {
        if (!currentTrack) return;
        e.preventDefault();
        playPrev();
      }
    }

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    currentTrack,
    isPlaying,
    volume,
    progress,
    duration,
    lyricsFullscreen,
    setLyricsFullscreen,
    setLyricsOpen,
    togglePlay,
    playNext,
    playPrev,
    seek,
    setVolume,
  ]);
}