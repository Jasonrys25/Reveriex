import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/client';
import PageHeader from '../components/PageHeader';
import PeopleCard from '../components/PeopleCard';
import EmptyState from '../components/EmptyState';
import { useToast } from '../components/ToastContext';
import { IconSearch, IconUsers, IconClose } from '../components/Icons';
import { SkeletonUserCards } from '../components/Skeleton';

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
    <section className="people-page page">
      <PageHeader
        eyebrow="COMMUNITY"
        icon={<IconUsers size={24} />}
        title="People"
        actions={
          <button
            type="button"
            className="row-action-btn"
            onClick={() => navigate('/profile')}
          >
            My Profile
          </button>
        }
      />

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
        <EmptyState
          icon={<IconUsers size={36} />}
          title="No users found"
          description={
            q.trim()
              ? `No user with username matching “${q.trim()}”`
              : 'No other users registered yet.'
          }
        />
      ) : (
        <div className="people-grid">
          {users.map((u) => (
            <PeopleCard
              key={u.id}
              user={u}
              busy={busyId === u.id}
              onToggleFollow={toggleFollow}
            />
          ))}
        </div>
      )}
    </section>
  );
}