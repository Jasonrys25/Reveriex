import { usePlayer } from '../context/PlayerContext';
import { IconMusic, IconPlay } from './Icons';
import { SkeletonMixRow } from './Skeleton';

const DEFAULT_ACCENT =
  'linear-gradient(135deg, #D62839 0%, #E63946 55%, #FF5A67 100%)';

function artOf(t) {
  if (!t) return '';
  return (
    t.artworkUrl ||
    (t.youtubeId ? `https://i.ytimg.com/vi/${t.youtubeId}/hqdefault.jpg` : '')
  );
}

export default function TrackCardRow({
  eyebrow,
  title,
  tracks = [],
  loading = false,
  contextQuery = 'for you',
  accentColor = DEFAULT_ACCENT,
  onRefresh = null,
  showReason = true,
}) {
  const { playTrack } = usePlayer();

  if (!loading && (!tracks || tracks.length === 0)) return null;

  const accent = accentColor || DEFAULT_ACCENT;

  return (
    <div className="section-block">
      <div className="section-head">
        <div>
          {eyebrow && <div className="section-eyebrow">{eyebrow}</div>}
          <h2 className="heading-with-icon">
            <span>{title}</span>
          </h2>
        </div>

        <div className="section-head-actions">
          {onRefresh && (
            <button
              type="button"
              className="row-action-btn"
              onClick={onRefresh}
              title="Recompute recommendations"
            >
              <span>Refresh</span>
            </button>
          )}

          {tracks.length > 0 && (
            <button
              type="button"
              className="row-action-btn"
              onClick={() => playTrack(tracks[0], tracks, contextQuery)}
            >
              <IconPlay size={14} />
              <span>Play All</span>
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <SkeletonMixRow count={5} />
      ) : (
        <div className="mix-row">
          {tracks.map((t, idx) => (
            <div
              key={t.audiusId || t.youtubeId || idx}
              className="mix-card"
              onClick={() => playTrack(t, tracks, contextQuery)}
              title={t.reason || t.title}
            >
              <div className="mix-cover-wrap">
                {artOf(t) ? (
                  <img
                    src={artOf(t)}
                    alt={t.title}
                    className="mix-cover"
                    onError={(e) => {
                      e.currentTarget.style.display = 'none';
                    }}
                  />
                ) : null}

                <div className="mix-cover-fallback">
                  <IconMusic size={32} />
                </div>

                <span
                  className="mix-badge"
                  style={{
                    background: accent,
                    color: '#fff',
                    boxShadow: '0 4px 12px rgba(0,0,0,0.35)',
                  }}
                >
                  PLAY
                </span>

                <span className="mix-play-btn" title="Play">
                  <IconPlay size={18} />
                </span>
              </div>

              <div className="mix-card-body">
                <div className="mix-title">{t.title}</div>
                <div className="mix-sub">{t.artist}</div>
                {showReason && t.reason && (
                  <div className="mix-reason">{t.reason}</div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}