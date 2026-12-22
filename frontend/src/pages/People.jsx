import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import api from '../api/client';
import { useToast } from '../components/ToastContext';
import {
  IconSearch,
  IconUserPlus,
  IconUserCheck,
  IconUsers,
  IconClose,
} from '../components/Icons';
import { SkeletonUserCards } from '../components/Skeleton';

function Avatar({ user, size = 48 }) {
  const initials = (user?.username || '?').slice(0, 2).toUpperCase();
  return (
    <div className="people-avatar" style={{ width: size, height: size }}>
      {user?.avatarUrl ? (
        <img src={user.avatarUrl} alt={user.username} />
      ) : (
        <span>{initials}</span>
      )}
    </div>
  );
}

export default function People() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [q, setQ] = useState('');
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState('');

  async function load(query = '') {
    setLoading(true);
    setError('');
    try {
      const trimmed = query.trim();
      const endpoint = trimmed
        ? `/users/search?q=${encodeURIComponent(trimmed)}`
        : '/users/suggestions';
      const { data } = await api.get(endpoint);
      setUsers(Array.isArray(data?.data) ? data.data : []);
    } catch (err) {
      setError(err?.response?.data?.error || 'Could not load users');
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      load(q);
    }, 300);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  async function toggleFollow(u) {
    if (u.isSelf || busyId) return;

    const nextFollowing = !u.isFollowing;
    const prevSnapshot = users;

    setBusyId(u.id);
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
      setUsers(prevSnapshot);
      toast(err?.response?.data?.error || 'Could not update follow', 'error');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="people-page">
      <div className="section-head">
        <h1 className="heading-with-icon">
          <IconUsers size={24} />
          <span>Search Users</span>
        </h1>
        <button
          type="button"
          className="row-action-btn"
          onClick={() => navigate('/profile')}
        >
          My Profile
        </button>
      </div>

      <div className="people-search-bar">
        <span className="search-icon">
          <IconSearch size={18} />
        </span>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search users by username (e.g. ssonja)..."
          aria-label="Search users"
        />
        {q && (
          <button
            type="button"
            className="search-clear-btn"
            onClick={() => setQ('')}
            title="Clear search"
          >
            <IconClose size={16} />
          </button>
        )}
      </div>

      {error && <p className="error">{error}</p>}

      {loading ? (
        <SkeletonUserCards count={6} />
      ) : users.length === 0 ? (
        <div className="np-empty">
          <div className="np-placeholder-art">
            <IconUsers size={40} />
          </div>
          <h3>No users found</h3>
          <p className="muted">
            {q.trim()
              ? `No user with username matching “${q.trim()}”`
              : 'No other users registered yet.'}
          </p>
        </div>
      ) : (
        <div className="people-grid">
          {users.map((u) => (
            <div key={u.id} className="people-card">
              <Link to={`/profile/${u.username}`} className="people-link">
                <Avatar user={u} size={56} />
                <div className="people-info">
                  <div className="people-name">@{u.username}</div>
                  <div className="people-bio">
                    {u.bio || 'Music lover on Reverie'}
                  </div>
                  {typeof u.followersCount === 'number' && (
                    <div className="people-counts">
                      {u.followersCount} followers • {u.followingCount} following
                    </div>
                  )}
                </div>
              </Link>

              {!u.isSelf && (
                <button
                  type="button"
                  className={`follow-btn ${u.isFollowing ? 'following' : ''}`}
                  disabled={busyId === u.id}
                  onClick={() => toggleFollow(u)}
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
          ))}
        </div>
      )}
    </section>
  );
}