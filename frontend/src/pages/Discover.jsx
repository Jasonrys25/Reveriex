import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/client';
import TrackRow from '../components/TrackRow';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';

const FlameSvg = ({ size = 22 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor">
    <path d="M13.5.67s.74 2.65.74 4.8c0 2.06-1.35 3.73-3.41 3.73-2.07 0-3.63-1.67-3.63-3.73l.03-.36C5.21 7.51 4 10.62 4 14c0 4.42 3.58 8 8 8s8-3.58 8-8C20 8.61 17.41 3.8 13.5.67zM11.71 19c-1.78 0-3.22-1.4-3.22-3.14 0-1.62 1.05-2.76 2.81-3.12 1.77-.36 3.6-1.21 4.62-2.58.39 1.29.59 2.65.59 4.04 0 2.65-2.15 4.8-4.8 4.8z" />
  </svg>
);

const PlaySvg = ({ size = 18 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor">
    <path d="M8 5v14l11-7z" />
  </svg>
);

const MusicSvg = ({ size = 24 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor">
    <path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6z" />
  </svg>
);

const MicSvg = ({ size = 24 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor">
    <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.3-3c0 3-2.54 5.1-5.3 5.1S6.7 14 6.7 11H5c0 3.41 2.72 6.23 6 6.72V21h2v-3.28c3.28-.49 6-3.31 6-6.72h-1.7z" />
  </svg>
);

const HeadphonesSvg = ({ size = 24 }) => (
  <svg viewBox="0 0 24 24" width={size} height={size} fill="currentColor">
    <path d="M12 3a9 9 0 0 0-9 9v7c0 1.1.9 2 2 2h4v-8H5v-1a7 7 0 0 1 14 0v1h-4v8h4c1.1 0 2-.9 2-2v-7a9 9 0 0 0-9-9z" />
  </svg>
);

const MIX_COLORS = ['#00e5ff', '#e5ff00', '#ff4d4d', '#ff66cc', '#a3ff66'];

const GENRE_CHIPS = [
  'OPM Hits',
  'Pinoy Rap',
  'Hip Hop',
  'Rap',
  'Pop Hits',
  'BINI',
  'SB19',
  'Bruno Mars',
  'Taylor Swift',
  'The Weeknd',
  'Lo-fi',
];

function artOf(track) {
  if (!track) return '';
  return (
    track.artworkUrl ||
    (track.youtubeId
      ? `https://i.ytimg.com/vi/${track.youtubeId}/hqdefault.jpg`
      : '')
  );
}

export default function Discover() {
  const { user } = useAuth();
  const { playTrack } = usePlayer();
  const navigate = useNavigate();

  const [tracks, setTracks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [region, setRegion] = useState('PH');
  const [filter, setFilter] = useState('All');

  useEffect(() => {
    setLoading(true);
    setTracks([]);

    api
      .get(`/tracks/youtube/trending?region=${region}&limit=40`)
      .then(({ data }) => setTracks(Array.isArray(data?.data) ? data.data : []))
      .catch(() => setTracks([]))
      .finally(() => setLoading(false));
  }, [region]);

  const mixes = useMemo(() => {
    if (!tracks.length) return [];

    return [0, 1, 2, 3, 4].map((i) => {
      const slice = tracks.slice(i * 5, i * 5 + 6);
      const lead = slice[0] || tracks[0];

      return {
        id: `mix-${i + 1}`,
        number: `0${i + 1}`,
        color: MIX_COLORS[i],
        cover: artOf(lead),
        subtitle: slice
          .map((t) => t.artist)
          .slice(0, 3)
          .join(', '),
        tracks: slice.length ? slice : tracks.slice(0, 5),
      };
    });
  }, [tracks]);

  const filteredTracks =
    filter === 'All'
      ? tracks
      : tracks.filter((t) =>
          `${t.title} ${t.artist}`
            .toLowerCase()
            .includes(filter.toLowerCase())
        );

  const regionLabel =
    region === 'PH'
      ? 'Philippines'
      : region === 'US'
      ? 'United States'
      : region === 'GB'
      ? 'United Kingdom'
      : region === 'JP'
      ? 'Japan'
      : region === 'KR'
      ? 'Korea'
      : region === 'AU'
      ? 'Australia'
      : region === 'CA'
      ? 'Canada'
      : region;

  return (
    <div className="discover-page">
      <div className="filter-pills">
        {['All', 'Music', 'Following', 'Podcasts', 'Audiobooks'].map((p) => (
          <button
            key={p}
            className={`filter-pill ${filter === p ? 'active' : ''}`}
            onClick={() => setFilter(p)}
          >
            {p}
          </button>
        ))}

        <select
          className="region-select"
          value={region}
          onChange={(e) => setRegion(e.target.value)}
          title="Trending region"
        >
          <option value="PH">Philippines</option>
          <option value="US">United States</option>
          <option value="GB">United Kingdom</option>
          <option value="JP">Japan</option>
          <option value="KR">Korea</option>
          <option value="AU">Australia</option>
          <option value="CA">Canada</option>
        </select>
      </div>

      <div className="trending-hero">
        <h1 className="hero-title">
          <FlameSvg size={26} />
          <span>Trending in {regionLabel}</span>
        </h1>

        {tracks.length > 0 && (
          <button
            className="hero-play-btn"
            onClick={() =>
              playTrack(tracks[0], tracks, `trending music ${region}`)
            }
          >
            <PlaySvg size={18} />
            <span>Play All</span>
          </button>
        )}
      </div>

      <div className="quick-grid">
        <button
          className="quick-card"
          onClick={() =>
            tracks.length &&
            playTrack(tracks[0], tracks, `trending music ${region}`)
          }
        >
          <div className="quick-art">
            {artOf(tracks[0]) ? (
              <img src={artOf(tracks[0])} alt="" />
            ) : (
              <FlameSvg size={24} />
            )}
          </div>
          <span className="quick-label">Trending Now</span>
        </button>

        <button
          className="quick-card"
          onClick={() => navigate('/search?q=OPM Hits')}
        >
          <div className="quick-art">
            <MusicSvg size={24} />
          </div>
          <span className="quick-label">OPM Right Now</span>
        </button>

        <button
          className="quick-card"
          onClick={() => navigate('/search?q=Hip Hop Rap Hits')}
        >
          <div className="quick-art">
            <MicSvg size={24} />
          </div>
          <span className="quick-label">Hip Hop &amp; Rap</span>
        </button>

        <button
          className="quick-card"
          onClick={() =>
            mixes.length &&
            playTrack(mixes[0].tracks[0], mixes[0].tracks, 'daily mix')
          }
        >
          <div className="quick-art">
            {mixes[0]?.cover ? (
              <img src={mixes[0].cover} alt="" />
            ) : (
              <HeadphonesSvg size={24} />
            )}
          </div>
          <span className="quick-label">Daily Mix 01</span>
        </button>
      </div>

      <div className="chip-row">
        {GENRE_CHIPS.map((chip) => (
          <button
            key={chip}
            className="genre-chip"
            onClick={() => navigate(`/search?q=${encodeURIComponent(chip)}`)}
          >
            {chip}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="skeleton-list">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="skeleton-row" />
          ))}
        </div>
      ) : (
        <>
          <div className="section-block">
            <div className="section-head">
              <h2 className="heading-with-icon">
                <FlameSvg size={20} />
                <span>Trending in {regionLabel}</span>
              </h2>
            </div>

            <div className="track-list">
              {filteredTracks.map((t, idx) => (
                <TrackRow
                  key={t.audiusId || t.youtubeId || idx}
                  index={idx + 1}
                  track={t}
                  queue={filteredTracks}
                  contextQuery={`trending music ${region}`}
                />
              ))}
            </div>
          </div>

          {mixes.length > 0 && (
            <div className="section-block">
              <div className="section-head">
                <div>
                  <div className="section-eyebrow">Made For</div>
                  <h2>{user ? user.username : 'you'}</h2>
                </div>
              </div>

              <div className="mix-row">
                {mixes.map((mix) => (
                  <div
                    key={mix.id}
                    className="mix-card"
                    onClick={() =>
                      playTrack(
                        mix.tracks[0],
                        mix.tracks,
                        `trending mix ${mix.number}`
                      )
                    }
                  >
                    <div className="mix-cover-wrap">
                      {mix.cover ? (
                        <img
                          src={mix.cover}
                          alt={mix.id}
                          className="mix-cover"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none';
                          }}
                        />
                      ) : null}
                      <div className="mix-cover-fallback">
                        <MusicSvg size={28} />
                      </div>

                      <span
                        className="mix-badge"
                        style={{ background: mix.color, color: '#000' }}
                      >
                        Daily Mix {mix.number}
                      </span>
                    </div>

                    <div className="mix-sub">
                      {mix.subtitle || 'Top picks for you'}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}