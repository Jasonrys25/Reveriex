import { useEffect, useState } from 'react';
import { usePlayer } from '../context/PlayerContext';
import { IconPlay, IconPause, IconPrev, IconNext } from './Icons';

function fmt(sec) {
  if (!sec || Number.isNaN(sec)) return '0:00';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60)
    .toString()
    .padStart(2, '0');
  return `${m}:${s}`;
}

function artOf(t) {
  if (!t) return '';
  return (
    t.artworkUrl ||
    (t.youtubeId ? `https://i.ytimg.com/vi/${t.youtubeId}/hqdefault.jpg` : '')
  );
}

export default function VinylStage({ trending = [], regionLabel = 'PHILIPPINES' }) {
  const {
    currentTrack,
    isPlaying,
    progress,
    duration,
    playTrack,
    togglePlay,
    playNext,
    playPrev,
    seek,
  } = usePlayer();

  const [activeIdx, setActiveIdx] = useState(0);

  // Pick featured track: currently playing, or selected from shelf, or first trending
  const featured =
    currentTrack ||
    (trending.length ? trending[activeIdx % trending.length] : null);

  const cover = artOf(featured);

  const featuredIsCurrent =
    currentTrack && featured && currentTrack.audiusId === featured.audiusId;

  const shelf = trending.slice(0, 5);

  function handleShelfClick(track, idx) {
    setActiveIdx(idx);
    if (currentTrack?.audiusId === track.audiusId) {
      togglePlay();
    } else {
      playTrack(track, trending, `vinyl trending ${regionLabel}`);
    }
  }

  const pct = duration > 0 ? Math.min(100, Math.max(0, (progress / duration) * 100)) : 0;

  return (
    <section className={`vinyl-stage ${isPlaying ? 'is-playing' : ''}`}>
      {/* Ambient Egyptian Blue glow reacting to playback */}
      <div className="vinyl-ambient-orb orb-1" aria-hidden="true" />
      <div className="vinyl-ambient-orb orb-2" aria-hidden="true" />

      <div className="vinyl-stage-grid">
        {/* Left: Vinyl + Sleeve visual */}
        <div className="vinyl-visual-area">
          <div className="vinyl-deck">
            {/* Spinning vinyl disc behind sleeve */}
            <div className="vinyl-slide-wrap">
              <div
                className={`vinyl-disc ${isPlaying && featuredIsCurrent ? 'spinning' : ''}`}
              >
                <div className="vinyl-grooves" />
                <div className="vinyl-sheen" />
                <div className="vinyl-label">
                  {cover && <img src={cover} alt="" className="vinyl-label-art" />}
                  <span className="vinyl-center-hole" />
                </div>
              </div>
            </div>

            {/* Album sleeve */}
            <div className="vinyl-sleeve">
              {cover ? (
                <img src={cover} alt={featured?.title || 'Album'} />
              ) : (
                <div className="vinyl-sleeve-placeholder">REVERIE</div>
              )}
              <span className="vinyl-sleeve-spine" />
              <span className="vinyl-sleeve-sticker">33⅓ RPM</span>
            </div>
          </div>

          <div className="vinyl-caption">
            <span className="vinyl-eyebrow">NOW PLAYING</span>
            <h2 className="vinyl-track-title">
              {featured?.title || 'Select a track'}
            </h2>
            <p className="vinyl-track-artist">
              {featured?.artist || 'Reverie Vinyl Collection'}
            </p>
          </div>
        </div>

        {/* Right: Minimal editorial controls + 3D cover shelf */}
        <div className="vinyl-controls-area">
          <div className="vinyl-header-tag">
            <span className="scarlet-dot" />
            <span>LIVE CHART // {regionLabel}</span>
          </div>

          <div className="vinyl-progress-block">
            <div
              className="vinyl-progress-track"
              onClick={(e) => {
                if (!featured || !duration) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const ratio = (e.clientX - rect.left) / rect.width;
                seek(Math.max(0, Math.min(duration, ratio * duration)));
              }}
            >
              <div
                className="vinyl-progress-fill"
                style={{ width: `${pct}%` }}
              />
              <div
                className="vinyl-progress-knob"
                style={{ left: `${pct}%` }}
              />
            </div>

            <div className="vinyl-time-row">
              <span>{fmt(featuredIsCurrent ? progress : 0)}</span>
              <span>
                {fmt(
                  featuredIsCurrent
                    ? duration
                    : featured?.duration || 0
                )}
              </span>
            </div>
          </div>

          <div className="vinyl-transport">
            <button
              type="button"
              className="vinyl-ctrl-btn"
              onClick={() => {
                if (!featured) return;
                if (!featuredIsCurrent) {
                  playTrack(featured, trending, `vinyl trending ${regionLabel}`);
                } else {
                  playPrev();
                }
              }}
              title="Previous"
            >
              <IconPrev size={20} />
            </button>

            <button
              type="button"
              className="vinyl-play-btn"
              onClick={() => {
                if (!featured) return;
                if (!featuredIsCurrent) {
                  playTrack(featured, trending, `vinyl trending ${regionLabel}`);
                } else {
                  togglePlay();
                }
              }}
              title={isPlaying && featuredIsCurrent ? 'Pause' : 'Play'}
            >
              {isPlaying && featuredIsCurrent ? (
                <IconPause size={24} />
              ) : (
                <IconPlay size={24} />
              )}
            </button>

            <button
              type="button"
              className="vinyl-ctrl-btn"
              onClick={() => {
                if (!featured) return;
                if (!featuredIsCurrent) {
                  playTrack(featured, trending, `vinyl trending ${regionLabel}`);
                } else {
                  playNext();
                }
              }}
              title="Next"
            >
              <IconNext size={20} />
            </button>
          </div>

          {/* 3D tilted album cover rail */}
          {shelf.length > 0 && (
            <div className="vinyl-shelf-wrap">
              <div className="vinyl-shelf-label">TRENDING ALBUMS</div>
              <div className="vinyl-shelf">
                {shelf.map((t, idx) => {
                  const isCur = currentTrack?.audiusId === t.audiusId;
                  const isSel =
                    featured?.audiusId === t.audiusId;
                  return (
                    <button
                      key={t.audiusId || t.youtubeId || idx}
                      type="button"
                      className={`vinyl-shelf-card ${isCur ? 'active' : ''} ${
                        isSel ? 'selected' : ''
                      }`}
                      onClick={() => handleShelfClick(t, idx)}
                      title={t.title}
                    >
                      <div className="vinyl-shelf-art">
                        {artOf(t) ? (
                          <img src={artOf(t)} alt={t.title} />
                        ) : (
                          <span>♫</span>
                        )}
                      </div>
                      <div className="vinyl-shelf-meta">
                        <span className="vinyl-shelf-title">{t.title}</span>
                        <span className="vinyl-shelf-artist">{t.artist}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}