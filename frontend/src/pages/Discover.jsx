import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useGoogleLogin } from '@react-oauth/google';
import api from '../api/client';
import TrackRow from '../components/TrackRow';
import TrackCardRow from '../components/TrackCardRow';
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

const MIX_COLORS = ['#facc15', '#e5e7eb', '#fde047', '#d4d4d8', '#eab308'];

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

  const [tracks, setTracks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [region, setRegion] = useState('PH');
  const [filter, setFilter] = useState('All');

  const [personal, setPersonal] = useState(null);
  const [personalLoading, setPersonalLoading] = useState(false);

  async function loadPersonalized(refresh = false) {
    if (!user) {
      setPersonal(null);
      return;
    }

    const cacheKey = `reverie:personal:v2:${user.id}`;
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
        console.error('Connect YouTube failed:', err?.response || err);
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
    const cacheKey = `reverie:trending:v2:${region}`;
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

  const personalLiked = personal?.youtubeLiked?.length
    ? personal.youtubeLiked
    : personal?.likedCombined || [];

  const ml = personal?.ml || null;
  const mlTracks = Array.isArray(ml?.tracks) ? ml.tracks : [];

  return (
    <div className="discover-page">
      <div className="trending-hero">
        <div className="hero-tape" aria-hidden="true" />
        <div className="hero-left">
          <div className="hero-tag">LIVE CHART // {regionLabel}</div>
          <h1 className="hero-title">
            <IconFlame size={26} />
            <span>TRENDING IN {regionLabel}</span>
          </h1>
        </div>

        {tracks.length > 0 && (
          <button
            className="hero-play-btn"
            onClick={() =>
              playTrack(tracks[0], tracks, `trending music ${region}`)
            }
          >
            <IconPlay size={18} />
            <span>PLAY ALL</span>
          </button>
        )}
      </div>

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
          <div className="quick-text">
            <span className="quick-num">01</span>
            <span className="quick-label">TRENDING NOW</span>
          </div>
        </button>

        <button
          className="quick-card"
          onClick={() => navigate('/search?q=OPM Hits')}
        >
          <div className="quick-art">
            <IconMusic size={24} />
          </div>
          <div className="quick-text">
            <span className="quick-num">02</span>
            <span className="quick-label">OPM RIGHT NOW</span>
          </div>
        </button>

        <button
          className="quick-card"
          onClick={() => navigate('/search?q=Hip Hop Rap Hits')}
        >
          <div className="quick-art">
            <IconMic size={24} />
          </div>
          <div className="quick-text">
            <span className="quick-num">03</span>
            <span className="quick-label">HIP HOP &amp; RAP</span>
          </div>
        </button>

        <button
          className="quick-card"
          onClick={() => navigate('/search?tab=users')}
        >
          <div className="quick-art">
            <IconHeadphones size={24} />
          </div>
          <div className="quick-text">
            <span className="quick-num">04</span>
            <span className="quick-label">FIND PEOPLE</span>
          </div>
        </button>
      </div>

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

      {user && (
        <div className="personalized-section">
          {personalLoading && !personal ? (
            <TrackCardRow
              eyebrow="PERSONALIZED"
              title="LOADING YOUR PICKS..."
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
                      ? `SMART PICKS // LIKE ${String(ml.seed.title || '')
                          .slice(0, 24)
                          .toUpperCase()}`
                      : 'SMART PICKS // YOUR TASTE'
                  }
                  tracks={mlTracks}
                  contextQuery={`ml picks ${ml?.mood || ''}`}
                  accentColor="#facc15"
                  onRefresh={() => loadPersonalized(true)}
                />
              )}

              {personal?.youtubeConnected ? (
                <>
                  {personalLiked.length > 0 && (
                    <TrackCardRow
                      eyebrow="CONNECTED YOUTUBE"
                      title="FROM YOUR YOUTUBE LIKES"
                      tracks={personalLiked}
                      contextQuery="youtube liked songs"
                      accentColor="#facc15"
                    />
                  )}

                  {personal.becauseSeed &&
                    personal.recommendations?.length > 0 && (
                      <TrackCardRow
                        eyebrow="BECAUSE YOU LIKED"
                        title={personal.becauseSeed.title}
                        tracks={personal.recommendations}
                        contextQuery={`because you liked ${personal.becauseSeed.title}`}
                        accentColor="#e5e7eb"
                      />
                    )}

                  {personal.recentlyPlayed?.length > 0 && (
                    <TrackCardRow
                      eyebrow="JUMP BACK IN"
                      title="RECENTLY PLAYED"
                      tracks={personal.recentlyPlayed}
                      contextQuery="recently played"
                      accentColor="#fde047"
                    />
                  )}
                </>
              ) : (
                <div className="yt-connect-card">
                  <div className="yt-connect-info">
                    <div className="section-eyebrow">PERSONALIZED HOME</div>
                    <h2>SYNC YOUR YOUTUBE LIKES &amp; PICKS</h2>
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
                    <span>CONNECT YOUTUBE</span>
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      <div className="section-block">
        <div className="section-head">
          <h2 className="heading-with-icon">
            <IconFlame size={20} />
            <span>TRENDING IN {regionLabel}</span>
          </h2>
        </div>

        {loading && !tracks.length ? (
          <SkeletonTrackRow count={7} />
        ) : (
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
        )}
      </div>

      {(loading || mixes.length > 0) && (
        <div className="section-block">
          <div className="section-head">
            <div>
              <div className="section-eyebrow">MIX TAPES // MADE FOR YOU</div>
              <h2>
                {user ? `@${user.username}'S MIX TAPES` : 'DAILY MIX TAPES'}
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
                        alt={`Mix Tape ${mix.number}`}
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
                      style={{ background: mix.color, color: '#111' }}
                    >
                      TAPE {mix.number}
                    </span>

                    <span className="mix-play-btn" title="Play tape">
                      <IconPlay size={18} />
                    </span>
                  </div>

                  <div className="mix-card-body">
                    <div className="mix-title">MIX TAPE {mix.number}</div>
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