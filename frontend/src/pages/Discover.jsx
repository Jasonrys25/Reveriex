import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/client';
import TrackRow from '../components/TrackRow';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import {
  IconFlame,
  IconPlay,
  IconMusic,
  IconHeadphones,
  IconMic,
} from '../components/Icons';

const MIX_COLORS = ['#1ed760', '#539df5', '#ffa42b', '#f3727f', '#a3ff66'];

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
      const artists = slice
        .map((t) => t.artist)
        .filter(Boolean)
        .slice(0, 3)
        .join(', ');

      return {
        id: `mix-${i + 1}`,
        number: `0${i + 1}`,
        color: MIX_COLORS[i],
        cover: artOf(lead),
        subtitle: artists || 'Top picks for you',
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
          <IconFlame size={26} />
          <span>Trending in {regionLabel}</span>
        </h1>

        {tracks.length > 0 && (
          <button
            className="hero-play-btn"
            onClick={() =>
              playTrack(tracks[0], tracks, `trending music ${region}`)
            }
          >
            <IconPlay size={18} />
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
              <IconFlame size={24} />
            )}
          </div>
          <span className="quick-label">Trending Now</span>
        </button>

        <button
          className="quick-card"
          onClick={() => navigate('/search?q=OPM Hits')}
        >
          <div className="quick-art">
            <IconMusic size={24} />
          </div>
          <span className="quick-label">OPM Right Now</span>
        </button>

        <button
          className="quick-card"
          onClick={() => navigate('/search?q=Hip Hop Rap Hits')}
        >
          <div className="quick-art">
            <IconMic size={24} />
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
              <IconHeadphones size={24} />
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
                <IconFlame size={20} />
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
                  <div className="section-eyebrow">Made For You</div>
                  <h2>{user ? `@${user.username}'s Daily Mixes` : 'Daily Mixes'}</h2>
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
                          alt={`Daily Mix ${mix.number}`}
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
                        style={{ background: mix.color, color: '#000' }}
                      >
                        Daily Mix {mix.number}
                      </span>

                      <span className="mix-play-btn" title="Play mix">
                        <IconPlay size={18} />
                      </span>
                    </div>

                    <div className="mix-card-body">
                      <div className="mix-title">Daily Mix {mix.number}</div>
                      <div className="mix-sub">
                        {mix.subtitle || 'Top picks for you'}
                      </div>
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