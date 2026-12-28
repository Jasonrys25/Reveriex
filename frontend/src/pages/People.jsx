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

function followerLabel(n) {
  return `${n} follower${n === 1 ? '' : 's'}`;
}

function Avatar({ user, size = 48 }) {
  const initials = (user?.username || '?').slice(0, 2).toUpperCase();
  return (
    <div
      className="people-avatar"
      style={{ width: size, height: size }}
    >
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
      <style>{`
        .people-page .people-grid {
          display: grid !important;
          grid-template-columns: repeat(auto-fill, minmax(270px, 1fr)) !important;
          gap: 14px !important;
        }
        .people-page .people-card {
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
        .people-page .people-card:hover {
          background: linear-gradient(160deg, rgba(16, 52, 166, 0.35) 0%, rgba(214, 40, 57, 0.15) 100%) !important;
          border-color: rgba(255, 255, 255, 0.22) !important;
          transform: translateY(-1px);
        }
        .people-page .people-link {
          display: flex !important;
          align-items: flex-start !important;
          gap: 12px !important;
          text-decoration: none !important;
          color: inherit !important;
          min-width: 0 !important;
          width: 100% !important;
          overflow: hidden !important;
        }
        .people-page .people-avatar {
          width: 52px !important;
          height: 52px !important;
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
        .people-page .people-avatar img {
          width: 100%;
          height: 100%;
          object-fit: cover;
        }
        .people-page .people-info {
          min-width: 0 !important;
          flex: 1 1 auto !important;
          overflow: hidden !important;
          max-width: 100% !important;
        }
        .people-page .people-name {
          font-size: 0.98rem;
          font-weight: 600;
          color: #f8fafc;
          white-space: nowrap !important;
          overflow: hidden !important;
          text-overflow: ellipsis !important;
        }
        .people-page .people-bio {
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
        }
        .people-page .people-counts {
          margin-top: 5px;
          font-size: 0.78rem;
          color: #8fa3bf !important;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .people-page .people-card .follow-btn {
          width: auto !important;
          align-self: flex-end;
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
        .people-page .people-card .follow-btn:hover:not(:disabled) {
          background: linear-gradient(135deg, #E63946 0%, #FF5A67 55%, #FF7A85 100%) !important;
          box-shadow: 0 8px 20px rgba(230, 57, 70, 0.48) !important;
          transform: translateY(-1px);
        }
        .people-page .people-card .follow-btn.following {
          background: linear-gradient(135deg, rgba(255,255,255,0.16) 0%, rgba(255,255,255,0.04) 100%) !important;
          border-color: rgba(255, 255, 255, 0.2) !important;
          color: #e2e8f0 !important;
          box-shadow: none !important;
        }
        .people-page .people-card .follow-btn:disabled {
          opacity: 0.6;
          cursor: default;
        }
      `}</style>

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
                <Avatar user={u} size={52} />
                <div className="people-info">
                  <div className="people-name">@{u.username}</div>
                  <div className="people-bio">
                    {u.bio || 'Music lover on Reverie'}
                  </div>
                  {typeof u.followersCount === 'number' && (
                    <div className="people-counts">
                      {followerLabel(u.followersCount)} • {u.followingCount ?? 0} following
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
          ))}
        </div>
      )}
    </section>
  );
}