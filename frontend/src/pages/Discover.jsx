import { useEffect, useMemo, useState } from 'react';
import api from '../api/client';
import TrackRow from '../components/TrackRow';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';

const MIX_COLORS = ['#00e5ff', '#e5ff00', '#ff4d4d', '#ff66cc', '#a3ff66'];

export default function Discover() {
  const { user } = useAuth();
  const { playTrack } = usePlayer();

  const [tracks, setTracks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [region, setRegion] = useState('US');
  const [filter, setFilter] = useState('All');

  useEffect(() => {
    setLoading(true);

    api
      .get(`/tracks/youtube/trending?region=${region}&limit=30`)
      .then(({ data }) => setTracks(data.data || []))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [region]);

  const mixes = useMemo(() => {
    if (!tracks.length) return [];

    return [0, 1, 2, 3, 4].map((i) => {
      const slice = tracks.slice(i * 4, i * 4 + 6);
      const lead = slice[0] || tracks[0];

      return {
        id: `mix-${i + 1}`,
        number: `0${i + 1}`,
        color: MIX_COLORS[i],
        cover: lead.artworkUrl,
        subtitle: slice
          .map((t) => t.artist)
          .slice(0, 3)
          .join(', '),
        tracks: slice.length ? slice : tracks.slice(0, 5),
      };
    });
  }, [tracks]);

  const quickCards = [
    { label: '🔥 Trending Now', tracks },
    { label: '🎧 Daily Mix 01', tracks: tracks.slice(0, 10) },
    { label: '🎤 Top Hits', tracks: tracks.slice(10, 20) },
    { label: '🎵 Discover', tracks: tracks.slice(20, 30) },
  ];

  const filteredTracks =
    filter === 'All'
      ? tracks
      : tracks.filter((t) =>
          t.title.toLowerCase().includes(filter.toLowerCase())
        );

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
        >
          <option value="US">🌍 US</option>
          <option value="PH">🇵🇭 Philippines</option>
          <option value="GB">🇬🇧 UK</option>
          <option value="JP">🇯🇵 Japan</option>
          <option value="KR">🇰🇷 Korea</option>
          <option value="CA">🇨🇦 Canada</option>
          <option value="AU">🇦🇺 Australia</option>
        </select>
      </div>

      <div className="quick-grid">
        {quickCards.map((card, i) => (
          <button
            key={i}
            className="quick-card"
            onClick={() =>
              card.tracks?.length && playTrack(card.tracks[0], card.tracks)
            }
          >
            <div className="quick-art">
              {card.tracks?.[0]?.artworkUrl ? (
                <img src={card.tracks[0].artworkUrl} alt="" />
              ) : (
                <span>🎵</span>
              )}
            </div>
            <span className="quick-label">{card.label}</span>
          </button>
        ))}
      </div>

      <div className="section-block">
        <div className="section-head">
          <div>
            <div className="section-eyebrow">Live chart</div>
            <h2>🔥 Trending on YouTube Music</h2>
          </div>
        </div>

        {loading ? (
          <p className="muted">Loading trending music...</p>
        ) : (
          <div className="track-list">
            {filteredTracks.map((t, idx) => (
              <TrackRow
                key={t.audiusId}
                index={idx + 1}
                track={t}
                queue={filteredTracks}
              />
            ))}
          </div>
        )}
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
                onClick={() => playTrack(mix.tracks[0], mix.tracks)}
              >
                <div className="mix-cover-wrap">
                  {mix.cover ? (
                    <img src={mix.cover} alt={mix.id} className="mix-cover" />
                  ) : (
                    <div className="mix-cover placeholder">🎵</div>
                  )}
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
    </div>
  );
}