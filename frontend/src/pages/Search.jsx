import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api from '../api/client';
import TrackRow from '../components/TrackRow';
import { usePlayer } from '../context/PlayerContext';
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

export default function Search() {
  const [searchParams, setSearchParams] = useSearchParams();
  const q = searchParams.get('q') || '';
  const tabParam = searchParams.get('tab');
  const [tab, setTab] = useState(tabParam === 'users' ? 'users' : 'music');

  const { playTrack } = usePlayer();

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
    if (u.isSelf || busyFollowId) return;
    setBusyFollowId(u.id);
    try {
      if (u.isFollowing) {
        await api.delete(`/users/${encodeURIComponent(u.username)}/follow`);
      } else {
        await api.post(`/users/${encodeURIComponent(u.username)}/follow`);
      }
      setUsers((prev) =>
        prev.map((item) =>
          item.id === u.id
            ? { ...item, isFollowing: !item.isFollowing }
            : item
        )
      );
    } catch (err) {
      alert(err?.response?.data?.error || 'Could not update follow');
    } finally {
      setBusyFollowId(null);
    }
  }

  const contextQuery = q.trim() || 'trending music philippines';

  return (
    <section className="search-page">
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
                        {typeof u.followersCount === 'number' && (
                          <div className="people-counts">
                            {u.followersCount} followers • {u.followingCount}{' '}
                            following
                          </div>
                        )}
                      </div>
                    </Link>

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
                            <IconUserCheck size={16} />
                            <span>Following</span>
                          </>
                        ) : (
                          <>
                            <IconUserPlus size={16} />
                            <span>Follow</span>
                          </>
                        )}
                      </button>
                    )}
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