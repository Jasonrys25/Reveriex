import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api from '../api/client';
import TrackRow from '../components/TrackRow';
import PeopleCard from '../components/PeopleCard';
import EmptyState from '../components/EmptyState';
import { usePlayer } from '../context/PlayerContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ToastContext';
import {
  IconPlay,
  IconMusic,
  IconFlame,
  IconUsers,
} from '../components/Icons';
import {
  SkeletonCardGrid,
  SkeletonTrackRow,
  SkeletonUserCards,
} from '../components/Skeleton';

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
            setTracksError(
              err?.response?.data?.error || 'Could not load trending music'
            );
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
          setTracksError(
            err?.response?.data?.error || 'Search failed. Try again shortly.'
          );
        }
      })
      .finally(() => {
        if (!cancelled) setTracksLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [q, tab]);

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
    <section className="search-page page">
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
            <EmptyState
              icon={<IconMusic size={36} />}
              title="No music or videos found"
              description="Try another artist or genre."
            />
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
            <EmptyState
              icon={<IconUsers size={36} />}
              title="No users found"
              description={
                q.trim()
                  ? `No registered user matches “${q}”.`
                  : 'No other users on Reverie yet.'
              }
            />
          )}

          {!usersLoading && !usersError && users.length > 0 && (
            <div className="people-grid">
              {users.map((u) => (
                <PeopleCard
                  key={u.id}
                  user={u}
                  busy={busyFollowId === u.id}
                  onToggleFollow={toggleFollowUser}
                />
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}