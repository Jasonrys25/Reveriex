import { useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useGoogleLogin } from '@react-oauth/google';
import api from '../api/client';
import TrackRow from '../components/TrackRow';
import TrackCardRow from '../components/TrackCardRow';
import VinylStage from '../components/VinylStage';
import { useAuth } from '../context/AuthContext';
import { usePlayer } from '../context/PlayerContext';
import { useToast } from '../components/ToastContext';
import {
  IconFlame,
  IconPlay,
  IconMusic,
  IconHeadphones,
  IconMic,
  IconGoogle,
} from '../components/Icons';
import { SkeletonTrackRow, SkeletonMixRow } from '../components/Skeleton';

const GRADIENTS = {
  scarlet: 'linear-gradient(135deg, #D62839 0%, #E63946 55%, #FF5A67 100%)',
  scarletDeep: 'linear-gradient(135deg, #B71C2C 0%, #E63946 55%, #FF7A85 100%)',
  blue: 'linear-gradient(135deg, #0A2A8A 0%, #1034A6 45%, #2A4FC7 100%)',
  stone: 'linear-gradient(135deg, #4A5E82 0%, #7285A5 55%, #9FB0C7 100%)',
  lightStone: 'linear-gradient(135deg, #9FB0C7 0%, #C4D3E5 100%)',
  glass: 'linear-gradient(135deg, rgba(255,255,255,0.18) 0%, rgba(255,255,255,0.06) 100%)',
};

const MIX_ACCENTS = [
  GRADIENTS.scarlet,
  GRADIENTS.stone,
  GRADIENTS.lightStone,
  GRADIENTS.blue,
  GRADIENTS.scarletDeep,
];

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

const MIX_GENRE_COVERS = {
  pop: {
    label: 'Pop Hits',
    cover:
      'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=600&q=80',
  },
  opm: {
    label: 'OPM & Pinoy Hits',
    cover:
      'https://images.unsplash.com/photo-1493225457124-a3eb161ffa5f?auto=format&fit=crop&w=600&q=80',
  },
  rap: {
    label: 'Hip-Hop & Rap',
    cover:
      'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=600&q=80',
  },
  chill: {
    label: 'Chill & Lo-Fi',
    cover:
      'https://images.unsplash.com/photo-1518609878373-06d740f60d8b?auto=format&fit=crop&w=600&q=80',
  },
  hype: {
    label: 'Party & Viral Mix',
    cover:
      'https://images.unsplash.com/photo-1506157786151-b8491531f063?auto=format&fit=crop&w=600&q=80',
  },
  love: {
    label: 'Love & Feels',
    cover:
      'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=600&q=80',
  },
  country: {
    label: 'Indie & Country',
    cover:
      'https://images.unsplash.com/photo-1510915361894-db8b60106cb1?auto=format&fit=crop&w=600&q=80',
  },
};

const GENRE_KEYWORDS = {
  opm: [
    'opm',
    'pinoy',
    'tagalog',
    'pilipinas',
    'manila',
    'bini',
    'sb19',
    'juan karlos',
    'ben&ben',
    'moira',
    'december avenue',
    'zack tabudlo',
  ],
  rap: [
    'rap',
    'hip hop',
    'hip-hop',
    'trap',
    'drill',
    'flow g',
    'skusta',
    'ex battalion',
    'kendrick',
    'drake',
    'eminem',
    'nicki',
    'travis',
    'future',
    'freestyle',
    'cypher',
    'bars',
    'gloc-9',
  ],
  chill: [
    'lofi',
    'lo-fi',
    'chill',
    'relax',
    'acoustic',
    'sleep',
    'soft',
    'ambient',
    'coffee',
    'rain',
    'dream',
    'sad',
    'lonely',
    'heartbreak',
    'tears',
    'cozy',
    'kundiman',
  ],
  hype: [
    'remix',
    'party',
    'club',
    'bass',
    'drop',
    'phonk',
    'edm',
    'dance',
    'mashup',
    'viral',
    'tiktok',
    'dj',
    'rave',
    'festival',
    'sped up',
  ],
  love: [
    'love',
    'baby',
    'darling',
    'kiss',
    'heart',
    'sweet',
    'romance',
    'beautiful',
    'forever',
    'valentine',
    'mahal',
    'puso',
    'romantic',
  ],
  country: [
    'country',
    'rock',
    'band',
    'guitar',
    'folk',
    'indie',
    'metal',
    'punk',
  ],
  pop: [
    'pop',
    'hits',
    'top',
    'vevo',
    'singer',
    'star',
    'idol',
    'lany',
    'taylor',
    'weeknd',
    'bruno',
    'ariana',
    'dua',
    'billie',
    'olivia',
    'harry',
    'justin',
  ],
};

const FALLBACK_GENRE_ORDER = ['pop', 'opm', 'rap', 'chill', 'hype'];

function detectMixGenre(slice, mixIndex) {
  const text = slice
    .map((t) => `${t.title || ''} ${t.artist || ''}`)
    .join(' ')
    .toLowerCase();

  let bestGenre = null;
  let bestScore = 0;

  for (const [genre, words] of Object.entries(GENRE_KEYWORDS)) {
    let score = 0;
    for (const w of words) {
      if (text.includes(w)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestGenre = genre;
    }
  }

  const chosen =
    bestScore > 0
      ? bestGenre
      : FALLBACK_GENRE_ORDER[mixIndex % FALLBACK_GENRE_ORDER.length];

  return {
    genre: chosen,
    ...MIX_GENRE_COVERS[chosen],
  };
}

function makeGenreFallbackSvg(label, colorA = '#D62839', colorB = '#0f172a') {
  const svg = `
    <svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 600 600">
      <defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${colorA}"/>
          <stop offset="100%" stop-color="${colorB}"/>
        </linearGradient>
      </defs>
      <rect width="600" height="600" fill="url(#g)"/>
      <circle cx="300" cy="250" r="110" fill="rgba(255,255,255,0.14)"/>
      <text x="300" y="270" text-anchor="middle" font-family="Arial, sans-serif" font-size="86" fill="#fff">♪</text>
      <text x="300" y="430" text-anchor="middle" font-family="Arial, sans-serif" font-weight="700" font-size="34" fill="#fff">${label}</text>
    </svg>
  `;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

function artOf(track) {
  if (!track) return '';
  return (
    track.artworkUrl ||
    (track.youtubeId
      ? `https://i.ytimg.com/vi/${track.youtubeId}/hqdefault.jpg`
      : '')
  );
}

function readLocalCache(key, maxAgeMs) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || Date.now() - parsed.ts > maxAgeMs) return null;
    return parsed.data;
  } catch (_) {
    return null;
  }
}

function writeLocalCache(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify({ ts: Date.now(), data }));
  } catch (_) {}
}

export default function Discover() {
  const { user, connectYoutube } = useAuth();
  const { playTrack } = usePlayer();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [tracks, setTracks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [region, setRegion] = useState('PH');
  const [filter, setFilter] = useState('All');

  const [followingTracks, setFollowingTracks] = useState([]);
  const [followingLoading, setFollowingLoading] = useState(false);

  const [personal, setPersonal] = useState(null);
  const [personalLoading, setPersonalLoading] = useState(false);

  useEffect(() => {
    if (location.hash === '#trending') {
      setTimeout(() => {
        const el = document.getElementById('trending');
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 100);
    }
  }, [location.hash]);

  useEffect(() => {
    if (filter !== 'Following') return;
    if (!user) {
      setFollowingTracks([]);
      return;
    }

    let cancelled = false;
    setFollowingLoading(true);
    api
      .get('/tracks/following')
      .then(({ data }) => {
        if (!cancelled) {
          setFollowingTracks(Array.isArray(data?.data) ? data.data : []);
        }
      })
      .catch(() => {
        if (!cancelled) setFollowingTracks([]);
      })
      .finally(() => {
        if (!cancelled) setFollowingLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [filter, user]);

  async function loadPersonalized(refresh = false) {
    if (!user) {
      setPersonal(null);
      return;
    }

    const cacheKey = `reverie:personal:v4:${user.id}`;
    if (!refresh) {
      const cached = readLocalCache(cacheKey, 10 * 60 * 1000);
      if (cached) setPersonal(cached);
    }

    setPersonalLoading(!personal);
    try {
      const { data } = await api.get(
        `/youtube/personalized${refresh ? '?refresh=1' : ''}`
      );
      const payload = data?.data || null;
      setPersonal(payload);
      if (payload) writeLocalCache(cacheKey, payload);
    } catch (_) {
      if (!personal) setPersonal(null);
    } finally {
      setPersonalLoading(false);
    }
  }

  useEffect(() => {
    loadPersonalized(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const googleConnect = useGoogleLogin({
    scope:
      'openid email profile https://www.googleapis.com/auth/youtube.readonly',
    onSuccess: async (tokenResponse) => {
      try {
        await connectYoutube(
          tokenResponse.access_token,
          tokenResponse.expires_in
        );
        await loadPersonalized(true);
        toast('YouTube connected!', 'success');
      } catch (err) {
        const status = err?.response?.status;
        const data = err?.response?.data;
        const msg =
          (data && typeof data === 'object' && (data.error || data.message)) ||
          (typeof data === 'string' && data) ||
          err.message ||
          'Could not connect YouTube';
        toast(`Connect failed (${status || 'network'}): ${msg}`, 'error', 4000);
      }
    },
    onError: (error) => {
      toast(`Google login failed: ${error?.error || 'cancelled'}`, 'error');
    },
  });

  useEffect(() => {
    let cancelled = false;
    const cacheKey = `reverie:trending:v3:${region}`;
    const cached = readLocalCache(cacheKey, 24 * 60 * 60 * 1000);

    if (cached && Array.isArray(cached) && cached.length) {
      setTracks(cached);
      setLoading(false);
    } else {
      setLoading(true);
      setTracks([]);
    }

    api
      .get(`/tracks/youtube/trending?region=${region}&limit=40`)
      .then(({ data }) => {
        if (cancelled) return;
        const list = Array.isArray(data?.data) ? data.data : [];
        setTracks(list);
        writeLocalCache(cacheKey, list);
      })
      .catch(() => {
        if (!cancelled && !cached) setTracks([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [region]);

  const mixes = useMemo(() => {
    if (!tracks.length) return [];

    return [0, 1, 2, 3, 4].map((i) => {
      const slice = tracks.slice(i * 5, i * 5 + 6);
      const artists = slice
        .map((t) => t.artist)
        .filter(Boolean)
        .slice(0, 3)
        .join(', ');

      const genreInfo = detectMixGenre(slice, i);

      return {
        id: `mix-${i + 1}`,
        number: `0${i + 1}`,
        color: MIX_ACCENTS[i],
        cover: genreInfo.cover,
        fallbackCover: makeGenreFallbackSvg(genreInfo.label),
        genreLabel: genreInfo.label,
        subtitle: artists || genreInfo.label,
        tracks: slice.length ? slice : tracks.slice(0, 5),
      };
    });
  }, [tracks]);

  const podcastTracks = useMemo(
    () =>
      tracks.filter((t) =>
        /podcast|interview|episode|talk show|radio show|discussion/i.test(
          `${t.title || ''} ${t.artist || ''}`
        )
      ),
    [tracks]
  );

  const audiobookTracks = useMemo(
    () =>
      tracks.filter((t) =>
        /audiobook|audio book|sleep story|story time|narration|chapter/i.test(
          `${t.title || ''} ${t.artist || ''}`
        )
      ),
    [tracks]
  );

  const displayedTracks = useMemo(() => {
    if (filter === 'Following') return followingTracks;
    if (filter === 'Podcasts') return podcastTracks;
    if (filter === 'Audiobooks') return audiobookTracks;
    return tracks;
  }, [filter, followingTracks, podcastTracks, audiobookTracks, tracks]);

  const regionLabel =
    region === 'PH'
      ? 'PHILIPPINES'
      : region === 'US'
      ? 'UNITED STATES'
      : region === 'GB'
      ? 'UNITED KINGDOM'
      : region === 'JP'
      ? 'JAPAN'
      : region === 'KR'
      ? 'KOREA'
      : region === 'AU'
      ? 'AUSTRALIA'
      : region === 'CA'
      ? 'CANADA'
      : region;

  const ytRecommended = Array.isArray(personal?.youtubeRecommended)
    ? personal.youtubeRecommended
    : [];

  const personalLiked = personal?.youtubeLiked?.length
    ? personal.youtubeLiked
    : personal?.likedCombined || [];

  const ml = personal?.ml || null;
  const mlTracks = Array.isArray(ml?.tracks) ? ml.tracks : [];

  return (
    <div className="discover-page">
      <style>{`
        .yt-connect-card {
          display: flex !important;
          flex-direction: row !important;
          align-items: center !important;
          justify-content: space-between !important;
          gap: 24px !important;
          flex-wrap: wrap !important;
          padding: 24px 28px !important;
          margin: 24px 0 36px !important;
          border-radius: 20px !important;
          background: linear-gradient(
            135deg,
            rgba(16, 52, 166, 0.42) 0%,
            rgba(214, 40, 57, 0.28) 55%,
            rgba(15, 23, 42, 0.85) 100%
          ) !important;
          border: 1px solid rgba(255, 255, 255, 0.14) !important;
          box-shadow: 0 16px 40px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.08) !important;
        }
        .yt-connect-info {
          flex: 1 1 320px;
          min-width: 0;
        }
        .yt-connect-info h2 {
          margin: 6px 0 8px;
          font-size: 1.45rem;
          line-height: 1.2;
        }
        .yt-connect-info p {
          margin: 0;
          max-width: 560px;
          line-height: 1.55;
        }
        .yt-connect-btn {
          width: auto !important;
          flex: 0 0 auto !important;
          display: inline-flex !important;
          align-items: center !important;
          justify-content: center !important;
          gap: 10px !important;
          padding: 12px 24px !important;
          border-radius: 999px !important;
          background: linear-gradient(135deg, #FFFFFF 0%, #E8EEF7 60%, #C4D3E5 100%) !important;
          color: #0f172a !important;
          font-weight: 600 !important;
          font-size: 0.95rem !important;
          white-space: nowrap !important;
          box-shadow: 0 10px 24px rgba(0, 0, 0, 0.32), inset 0 1px 0 rgba(255, 255, 255, 0.9) !important;
          transition: transform 0.15s ease, box-shadow 0.15s ease !important;
          cursor: pointer;
        }
        .yt-connect-btn:hover {
          transform: translateY(-1px);
          background: linear-gradient(135deg, #FFFFFF 0%, #F4F8FF 60%, #D6E3F2 100%) !important;
          box-shadow: 0 14px 30px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.95) !important;
        }
        .discover-page .mix-badge {
          box-shadow: 0 4px 12px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.25) !important;
        }
        @media (max-width: 720px) {
          .yt-connect-card {
            flex-direction: column !important;
            align-items: flex-start !important;
            padding: 20px !important;
          }
          .yt-connect-btn {
            width: 100% !important;
          }
        }
      `}</style>

      {/* SIGNATURE VINYL STAGE */}
      <VinylStage trending={tracks} regionLabel={regionLabel} />

      {/* Filter + Region Bar */}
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
          <option value="PH">PHILIPPINES</option>
          <option value="US">UNITED STATES</option>
          <option value="GB">UNITED KINGDOM</option>
          <option value="JP">JAPAN</option>
          <option value="KR">KOREA</option>
          <option value="AU">AUSTRALIA</option>
          <option value="CA">CANADA</option>
        </select>
      </div>

      {/* Quick tiles */}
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
              <IconFlame size={22} />
            )}
          </div>
          <div className="quick-text">
            <span className="quick-num">01</span>
            <span className="quick-label">Trending Now</span>
          </div>
        </button>

        <button
          className="quick-card"
          onClick={() => navigate('/search?q=OPM Hits')}
        >
          <div className="quick-art">
            <IconMusic size={22} />
          </div>
          <div className="quick-text">
            <span className="quick-num">02</span>
            <span className="quick-label">OPM Right Now</span>
          </div>
        </button>

        <button
          className="quick-card"
          onClick={() => navigate('/search?q=Hip Hop Rap Hits')}
        >
          <div className="quick-art">
            <IconMic size={22} />
          </div>
          <div className="quick-text">
            <span className="quick-num">03</span>
            <span className="quick-label">Hip Hop &amp; Rap</span>
          </div>
        </button>

        <button
          className="quick-card"
          onClick={() => navigate('/search?tab=users')}
        >
          <div className="quick-art">
            <IconHeadphones size={22} />
          </div>
          <div className="quick-text">
            <span className="quick-num">04</span>
            <span className="quick-label">Find People</span>
          </div>
        </button>
      </div>

      {/* Genre chips */}
      <div className="chip-row">
        {GENRE_CHIPS.map((chip) => (
          <button
            key={chip}
            className="genre-chip"
            onClick={() => navigate(`/search?q=${encodeURIComponent(chip)}`)}
          >
            #{chip}
          </button>
        ))}
      </div>

      {/* Personalized / ML */}
      {user && (
        <div className="personalized-section">
          {personalLoading && !personal ? (
            <TrackCardRow
              eyebrow="PERSONALIZED"
              title="Loading your picks..."
              loading
            />
          ) : (
            <>
              {mlTracks.length > 0 && (
                <TrackCardRow
                  eyebrow={`MACHINE LEARNING MIX${
                    ml?.mood ? ` // ${String(ml.mood).toUpperCase()}` : ''
                  }`}
                  title={
                    ml?.seed
                      ? `Smart picks — like "${String(ml.seed.title || '').slice(0, 24)}"`
                      : 'Smart picks for your taste'
                  }
                  tracks={mlTracks}
                  contextQuery={`ml picks ${ml?.mood || ''}`}
                  accentColor={GRADIENTS.scarlet}
                  onRefresh={() => loadPersonalized(true)}
                />
              )}

              {personal?.youtubeConnected ? (
                <>
                  {ytRecommended.length > 0 ? (
                    <TrackCardRow
                      eyebrow="CONNECTED YOUTUBE"
                      title="Recommended from your YouTube"
                      tracks={ytRecommended}
                      contextQuery="youtube recommended music"
                      accentColor={GRADIENTS.blue}
                      onRefresh={() => loadPersonalized(true)}
                    />
                  ) : personalLiked.length > 0 ? (
                    <TrackCardRow
                      eyebrow="CONNECTED YOUTUBE"
                      title="Music from your YouTube Likes"
                      tracks={personalLiked}
                      contextQuery="youtube liked songs"
                      accentColor={GRADIENTS.blue}
                    />
                  ) : null}

                  {personal.becauseSeed &&
                    personal.recommendations?.length > 0 && (
                      <TrackCardRow
                        eyebrow="BECAUSE YOU LIKED"
                        title={personal.becauseSeed.title}
                        tracks={personal.recommendations}
                        contextQuery={`because you liked ${personal.becauseSeed.title}`}
                        accentColor={GRADIENTS.stone}
                      />
                    )}

                  {personal.recentlyPlayed?.length > 0 && (
                    <TrackCardRow
                      eyebrow="JUMP BACK IN"
                      title="Recently Played"
                      tracks={personal.recentlyPlayed}
                      contextQuery="recently played"
                      accentColor={GRADIENTS.lightStone}
                    />
                  )}
                </>
              ) : (
                <div className="yt-connect-card">
                  <div className="yt-connect-info">
                    <div className="section-eyebrow">PERSONALIZED HOME</div>
                    <h2>Sync your YouTube Likes &amp; picks</h2>
                    <p className="muted">
                      Connect your Google account to show your YouTube liked
                      videos and recommendations right on your home wall.
                    </p>
                  </div>

                  <button
                    type="button"
                    className="google-btn yt-connect-btn"
                    onClick={() => googleConnect()}
                  >
                    <IconGoogle size={18} />
                    <span>Connect YouTube</span>
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Trending Tracklist */}
      <div className="section-block" id="trending">
        <div className="section-head">
          <div>
            <div className="section-eyebrow">UPDATED LIVE</div>
            <h2 className="heading-with-icon">
              <IconFlame size={18} />
              <span>
                {filter === 'Following'
                  ? 'From People You Follow'
                  : filter === 'Podcasts'
                  ? 'Podcasts'
                  : filter === 'Audiobooks'
                  ? 'Audiobooks'
                  : `Trending in ${regionLabel}`}
              </span>
            </h2>
          </div>
        </div>

        {filter === 'Following' && !user ? (
          <p className="muted">
            Log in and follow people to see their public tracks here.
          </p>
        ) : filter === 'Following' && followingLoading ? (
          <SkeletonTrackRow count={7} />
        ) : (loading && !tracks.length && filter !== 'Following' && filter !== 'Podcasts' && filter !== 'Audiobooks') ? (
          <SkeletonTrackRow count={7} />
        ) : displayedTracks.length === 0 ? (
          <p className="muted">
            {filter === 'Following'
              ? 'No tracks from people you follow yet. Follow some listeners in People.'
              : filter === 'Podcasts'
              ? 'No podcasts found in current feed.'
              : filter === 'Audiobooks'
              ? 'No audiobooks found in current feed.'
              : 'No tracks available right now.'}
          </p>
        ) : (
          <div className="track-list">
            {displayedTracks.map((t, idx) => (
              <TrackRow
                key={t.audiusId || t.youtubeId || idx}
                index={idx + 1}
                track={t}
                queue={displayedTracks}
                contextQuery={
                  filter === 'Following'
                    ? 'following feed'
                    : `trending music ${region}`
                }
              />
            ))}
          </div>
        )}
      </div>

      {/* Mix Tapes */}
      {(loading || mixes.length > 0) && (
        <div className="section-block">
          <div className="section-head">
            <div>
              <div className="section-eyebrow">MADE FOR YOU</div>
              <h2>
                {user ? `@${user.username}'s Daily Mixes` : 'Daily Mixes'}
              </h2>
            </div>
          </div>

          {loading && !tracks.length ? (
            <SkeletonMixRow count={5} />
          ) : (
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
                        alt={mix.genreLabel || `Mix ${mix.number}`}
                        className="mix-cover"
                        style={{
                          width: '100%',
                          height: '100%',
                          objectFit: 'cover',
                        }}
                        onError={(e) => {
                          if (
                            mix.fallbackCover &&
                            e.currentTarget.src !== mix.fallbackCover
                          ) {
                            e.currentTarget.src = mix.fallbackCover;
                          } else {
                            e.currentTarget.style.display = 'none';
                          }
                        }}
                      />
                    ) : null}

                    <div className="mix-cover-fallback">
                      <IconMusic size={28} />
                    </div>

                    <span
                      className="mix-badge"
                      style={{
                        background: mix.color,
                        color: '#fff',
                        boxShadow: '0 4px 12px rgba(0,0,0,0.35)',
                      }}
                    >
                      MIX {mix.number}
                    </span>

                    <span className="mix-play-btn" title="Play mix">
                      <IconPlay size={16} />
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
          )}
        </div>
      )}
    </div>
  );
}