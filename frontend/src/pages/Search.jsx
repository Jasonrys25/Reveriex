import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import api from '../api/client';
import TrackRow from '../components/TrackRow';
import { usePlayer } from '../context/PlayerContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ToastContext';
import {
  IconPlay,
  IconMusic,
  IconFlame,
  IconUsers,
  IconUserPlus,
  IconUserCheck,
} from '../components/Icons';
import { SkeletonCardGrid, SkeletonTrackRow, SkeletonUserCards } from '../components/Skeleton';

const QUICK_CHIPS = [
  'Hip Hop',
  'Rap',
  'OPM',
  'Pinoy Rap',
  'BINI',
  'SB19',
  'Bruno Mars',
  'Taylor Swift',
  'The Weeknd',
  'Pop Hits',
  'Lo-fi',
  'RnB',
];

function artOf(t) {
  return (
    t?.artworkUrl ||
    (t?.youtubeId ? `https://i.ytimg.com/vi/${t.youtubeId}/hqdefault.jpg` : '')
  );
}

function followerLabel(n) {
  return `${n} follower${n === 1 ? '' : 's'}`;
}

export default function Search() {
  const [searchParams, setSearchParams] = useSearchParams();
  const q = searchParams.get('q') || '';
  const tabParam = searchParams.get('tab');
  const [tab, setTab] = useState(tabParam === 'users' ? 'users' : 'music');

  const { playTrack } = usePlayer();
  const { user } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const [tracks, setTracks] = useState([]);
  const [tracksLoading, setTracksLoading] = useState(false);
  const [tracksError, setTracksError] = useState('');

  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [usersError, setUsersError] = useState('');
  const [busyFollowId, setBusyFollowId] = useState(null);

  useEffect(() => {
    if (tabParam === 'users' || tabParam === 'music') {
      setTab(tabParam);
    }
  }, [tabParam]);

  // Load music tracks
  useEffect(() => {
    if (tab !== 'music') return;
    let cancelled = false;
    const query = q.trim();
    setTracksError('');

    if (!query) {
      setTracksLoading(true);
      setTracks([]);
      api
        .get('/tracks/youtube/trending?region=PH&limit=25')
        .then(({ data }) => {
          if (!cancelled) setTracks(Array.isArray(data?.data) ? data.data : []);
        })
        .catch((err) => {
          if (!cancelled) {
            setTracks([]);
            setTracksError(err?.response?.data?.error || 'Could not load trending music');
          }
        })
        .finally(() => {
          if (!cancelled) setTracksLoading(false);
        });
      return () => {
        cancelled = true;
      };
    }

    setTracksLoading(true);
    setTracks([]);
    api
      .get(`/tracks/youtube/search?q=${encodeURIComponent(query)}&limit=30`)
      .then(({ data }) => {
        if (!cancelled) setTracks(Array.isArray(data?.data) ? data.data : []);
      })
      .catch((err) => {
        if (!cancelled) {
          setTracks([]);
          setTracksError(err?.response?.data?.error || 'Search failed. Try again shortly.');
        }
      })
      .finally(() => {
        if (!cancelled) setTracksLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [q, tab]);

  // Load users when on People tab
  useEffect(() => {
    if (tab !== 'users') return;
    let cancelled = false;
    const query = q.trim();
    setUsersError('');
    setUsersLoading(true);
    setUsers([]);

    const endpoint = query
      ? `/users/search?q=${encodeURIComponent(query)}`
      : '/users/suggestions';

    api
      .get(endpoint)
      .then(({ data }) => {
        if (!cancelled) setUsers(Array.isArray(data?.data) ? data.data : []);
      })
      .catch((err) => {
        if (!cancelled) {
          setUsers([]);
          setUsersError(err?.response?.data?.error || 'Could not search users');
        }
      })
      .finally(() => {
        if (!cancelled) setUsersLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [q, tab]);

  function switchTab(nextTab) {
    setTab(nextTab);
    const next = new URLSearchParams(searchParams);
    if (nextTab === 'users') next.set('tab', 'users');
    else next.delete('tab');
    setSearchParams(next);
  }

  function clickChip(chip) {
    const next = new URLSearchParams(searchParams);
    next.set('q', chip);
    next.delete('tab');
    setTab('music');
    setSearchParams(next);
  }

  async function toggleFollowUser(u) {
    if (!user) {
      toast('Log in to follow people', 'info');
      navigate('/auth');
      return;
    }
    if (u.isSelf || busyFollowId) return;
    setBusyFollowId(u.id);

    const nextFollowing = !u.isFollowing;
    const snapshot = users;

    setUsers((prev) =>
      prev.map((item) =>
        item.id === u.id
          ? {
              ...item,
              isFollowing: nextFollowing,
              followersCount:
                typeof item.followersCount === 'number'
                  ? Math.max(0, item.followersCount + (nextFollowing ? 1 : -1))
                  : item.followersCount,
            }
          : item
      )
    );

    try {
      if (nextFollowing) {
        await api.post(`/users/${encodeURIComponent(u.username)}/follow`);
        toast(`Following @${u.username}`, 'success');
      } else {
        await api.delete(`/users/${encodeURIComponent(u.username)}/follow`);
        toast(`Unfollowed @${u.username}`, 'info');
      }
    } catch (err) {
      setUsers(snapshot);
      toast(err?.response?.data?.error || 'Could not update follow', 'error');
    } finally {
      setBusyFollowId(null);
    }
  }

  const contextQuery = q.trim() || 'trending music philippines';

  return (
    <section className="search-page">
      <style>{`
        .search-page .search-heading {
          margin: 18px 0 14px;
        }
        .search-page .search-heading h2 {
          font-family: inherit !important;
          font-style: normal !important;
          font-weight: 700 !important;
          font-size: 1.35rem !important;
          color: #f8fafc !important;
          display: flex;
          align-items: center;
          gap: 10px;
          margin: 0;
          letter-spacing: -0.01em;
        }
        .search-page .search-heading h2 span {
          color: #f8fafc;
        }
        .search-page .people-grid {
          display: grid !important;
          grid-template-columns: repeat(auto-fill, minmax(270px, 1fr)) !important;
          gap: 14px !important;
        }
        .search-page .people-card {
          display: flex !important;
          flex-direction: column !important;
          justify-content: space-between !important;
          gap: 14px !important;
          padding: 16px !important;
          border-radius: 18px !important;
          background: linear-gradient(160deg, rgba(255,255,255,0.07) 0%, rgba(255,255,255,0.02) 100%) !important;
          border: 1px solid rgba(255, 255, 255, 0.09) !important;
          overflow: hidden !important;
          min-width: 0 !important;
          transition: border-color 0.2s ease, background 0.2s ease, transform 0.2s ease !important;
        }
        .search-page .people-card:hover {
          background: linear-gradient(160deg, rgba(16, 52, 166, 0.35) 0%, rgba(214, 40, 57, 0.15) 100%) !important;
          border-color: rgba(255, 255, 255, 0.22) !important;
          transform: translateY(-1px);
        }
        .search-page .people-link {
          display: flex !important;
          align-items: flex-start !important;
          gap: 12px !important;
          text-decoration: none !important;
          color: inherit !important;
          min-width: 0 !important;
          width: 100% !important;
          overflow: hidden !important;
        }
        .search-page .people-avatar {
          width: 48px !important;
          height: 48px !important;
          border-radius: 50% !important;
          overflow: hidden !important;
          flex-shrink: 0 !important;
          display: flex;
          align-items: center;
          justify-content: center;
          background: linear-gradient(135deg, #1034a6 0%, #2a4fc7 45%, #d62839 100%) !important;
          color: #fff;
          font-weight: 700;
          font-size: 15px;
          box-shadow: 0 4px 12px rgba(16, 52, 166, 0.35);
        }
        .search-page .people-avatar img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
        .search-page .people-info {
          min-width: 0 !important;
          flex: 1 1 auto !important;
          overflow: hidden !important;
          max-width: 100% !important;
        }
        .search-page .people-name {
          font-size: 0.98rem;
          font-weight: 600;
          color: #f8fafc;
          white-space: nowrap !important;
          overflow: hidden !important;
          text-overflow: ellipsis !important;
          max-width: 100% !important;
        }
        .search-page .people-bio {
          margin-top: 3px;
          font-size: 0.82rem;
          color: #9fb0c7;
          line-height: 1.4;
          white-space: normal !important;
          overflow-wrap: anywhere !important;
          word-break: break-word !important;
          display: -webkit-box !important;
          -webkit-line-clamp: 2 !important;
          -webkit-box-orient: vertical !important;
          overflow: hidden !important;
          max-width: 100% !important;
        }
        .search-page .people-card-footer {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding-top: 10px;
          border-top: 1px solid rgba(255, 255, 255, 0.07);
          min-width: 0;
        }
        .search-page .people-counts {
          font-size: 0.78rem;
          color: #8fa3bf !important;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          min-width: 0;
        }
        .search-page .people-card .follow-btn {
          width: auto !important;
          flex: 0 0 auto;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          padding: 7px 14px !important;
          border-radius: 999px !important;
          font-size: 0.8rem !important;
          font-weight: 600 !important;
          background: linear-gradient(135deg, #D62839 0%, #E63946 55%, #FF5A67 100%) !important;
          color: #fff !important;
          border: 1px solid transparent !important;
          box-shadow: 0 6px 16px rgba(214, 40, 57, 0.35) !important;
          cursor: pointer;
          white-space: nowrap;
          transition: transform 0.15s ease, box-shadow 0.15s ease !important;
        }
        .search-page .people-card .follow-btn:hover:not(:disabled) {
          background: linear-gradient(135deg, #E63946 0%, #FF5A67 55%, #FF7A85 100%) !important;
          box-shadow: 0 8px 20px rgba(230, 57, 70, 0.48) !important;
          transform: translateY(-1px);
        }
        .search-page .people-card .follow-btn.following {
          background: linear-gradient(135deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.04) 100%) !important;
          border-color: rgba(255, 255, 255, 0.2) !important;
          color: #e2e8f0 !important;
          box-shadow: none !important;
        }
        .search-page .people-card .follow-btn:disabled {
          opacity: 0.6;
          cursor: default;
        }
        .search-page .media-card {
          background: linear-gradient(160deg, rgba(255,255,255,0.06) 0%, rgba(255,255,255,0.015) 100%) !important;
        }
      `}</style>

      {/* Music / People search type toggle */}
      <div className="search-type-tabs">
        <button
          type="button"
          className={`search-type-tab ${tab === 'music' ? 'active' : ''}`}
          onClick={() => switchTab('music')}
        >
          <IconMusic size={17} />
          <span>Music</span>
        </button>
        <button
          type="button"
          className={`search-type-tab ${tab === 'users' ? 'active' : ''}`}
          onClick={() => switchTab('users')}
        >
          <IconUsers size={17} />
          <span>People</span>
        </button>
      </div>

      {tab === 'music' ? (
        <>
          <div className="chip-row">
            {QUICK_CHIPS.map((chip) => (
              <button
                key={chip}
                className={`genre-chip ${
                  q.toLowerCase() === chip.toLowerCase() ? 'active' : ''
                }`}
                onClick={() => clickChip(chip)}
              >
                {chip}
              </button>
            ))}
          </div>

          <div className="search-heading">
            {q.trim() ? (
              <h2>
                Music &amp; Videos for <span>“{q}”</span>
              </h2>
            ) : (
              <h2 className="heading-with-icon">
                <IconFlame size={22} />
                <span>Trending in the Philippines</span>
              </h2>
            )}
          </div>

          {tracksLoading && (
            <>
              <SkeletonCardGrid count={6} />
              <SkeletonTrackRow count={5} />
            </>
          )}

          {!tracksLoading && tracksError && (
            <div className="error-message-box">
              <p>{tracksError}</p>
            </div>
          )}

          {!tracksLoading && !tracksError && tracks.length > 0 && (
            <>
              <div className="media-card-grid">
                {tracks.slice(0, 6).map((t, idx) => {
                  const cover = artOf(t);
                  return (
                    <div
                      key={`card-${t.audiusId || t.youtubeId || idx}`}
                      className="media-card"
                      onClick={() => playTrack(t, tracks, contextQuery)}
                    >
                      <div className="media-card-thumb">
                        {cover ? (
                          <img src={cover} alt={t.title} loading="lazy" />
                        ) : (
                          <div className="media-card-placeholder">
                            <IconMusic size={28} />
                          </div>
                        )}
                        <span className="media-card-play">
                          <IconPlay size={20} />
                        </span>
                      </div>
                      <div className="media-card-title">{t.title}</div>
                      <div className="media-card-artist">{t.artist}</div>
                    </div>
                  );
                })}
              </div>

              <div className="track-list">
                {tracks.map((t, idx) => (
                  <TrackRow
                    key={t.audiusId || t.youtubeId || idx}
                    index={idx + 1}
                    track={t}
                    queue={tracks}
                    contextQuery={contextQuery}
                  />
                ))}
              </div>
            </>
          )}

          {!tracksLoading && !tracksError && tracks.length === 0 && (
            <p className="muted">
              No music or videos found. Try another artist or genre.
            </p>
          )}
        </>
      ) : (
        <>
          <div className="search-heading">
            {q.trim() ? (
              <h2>
                Users matching <span>“{q}”</span>
              </h2>
            ) : (
              <h2 className="heading-with-icon">
                <IconUsers size={22} />
                <span>Suggested People</span>
              </h2>
            )}
          </div>

          {usersLoading && <SkeletonUserCards count={6} />}

          {!usersLoading && usersError && (
            <div className="error-message-box">
              <p>{usersError}</p>
            </div>
          )}

          {!usersLoading && !usersError && users.length === 0 && (
            <div className="np-empty">
              <div className="np-placeholder-art">
                <IconUsers size={40} />
              </div>
              <h3>No users found</h3>
              <p className="muted">
                {q.trim()
                  ? `No registered user matches “${q}”.`
                  : 'No other users on Reverie yet.'}
              </p>
            </div>
          )}

          {!usersLoading && !usersError && users.length > 0 && (
            <div className="people-grid">
              {users.map((u) => {
                const initials = (u.username || '?').slice(0, 2).toUpperCase();
                const hasCounts = typeof u.followersCount === 'number';
                return (
                  <div key={u.id} className="people-card">
                    <Link to={`/profile/${u.username}`} className="people-link">
                      <div className="people-avatar">
                        {u.avatarUrl ? (
                          <img src={u.avatarUrl} alt={u.username} />
                        ) : (
                          <span>{initials}</span>
                        )}
                      </div>
                      <div className="people-info">
                        <div className="people-name">@{u.username}</div>
                        <div className="people-bio">
                          {u.bio || 'Music lover on Reverie'}
                        </div>
                      </div>
                    </Link>

                    <div className="people-card-footer">
                      <div className="people-counts">
                        {hasCounts
                          ? `${followerLabel(u.followersCount)} • ${u.followingCount ?? 0} following`
                          : 'Reverie listener'}
                      </div>

                      {!u.isSelf && (
                        <button
                          type="button"
                          className={`follow-btn ${
                            u.isFollowing ? 'following' : ''
                          }`}
                          disabled={busyFollowId === u.id}
                          onClick={() => toggleFollowUser(u)}
                        >
                          {u.isFollowing ? (
                            <>
                              <IconUserCheck size={15} />
                              <span>Following</span>
                            </>
                          ) : (
                            <>
                              <IconUserPlus size={15} />
                              <span>Follow</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </section>
  );
}