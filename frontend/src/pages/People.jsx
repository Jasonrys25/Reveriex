import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/client';
import { IconSearch, IconUserPlus, IconUserCheck } from '../components/Icons';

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
  const [q, setQ] = useState('');
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState(null);

  async function load(query = '') {
    setLoading(true);
    try {
      const endpoint = query.trim()
        ? `/users/search?q=${encodeURIComponent(query.trim())}`
        : '/users/suggestions';
      const { data } = await api.get(endpoint);
      setUsers(Array.isArray(data?.data) ? data.data : []);
    } catch (_) {
      setUsers([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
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
    setBusyId(u.id);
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
      setBusyId(null);
    }
  }

  return (
    <section className="people-page">
      <h1>Find People</h1>

      <div className="playlist-create-form">
        <span className="search-icon-wrap">
          <IconSearch size={18} />
        </span>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search usernames..."
        />
      </div>

      {loading ? (
        <div className="skeleton-list">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="skeleton-row" />
          ))}
        </div>
      ) : users.length === 0 ? (
        <p className="muted">No users found.</p>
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