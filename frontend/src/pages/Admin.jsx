import { useEffect, useState } from 'react';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ToastContext';
import PageHeader from '../components/PageHeader';
import { IconShield, IconTrash } from '../components/Icons';
import { SkeletonLine } from '../components/Skeleton';

export default function Admin() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [error, setError] = useState('');

  function load() {
    Promise.all([api.get('/admin/stats'), api.get('/admin/users')])
      .then(([s, u]) => {
        setStats(s.data.data);
        setUsers(u.data.data);
        setError('');
      })
      .catch((err) => {
        const msg = err.response?.data?.error || 'Failed to load admin data';
        setError(msg);
        toast(msg, 'error');
      });
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function toggleRole(u) {
    const nextRole = u.role === 'ADMIN' ? 'USER' : 'ADMIN';
    try {
      await api.patch(`/admin/users/${u.id}/role`, { role: nextRole });
      toast(`@${u.username} is now ${nextRole}`, 'success');
      load();
    } catch (err) {
      toast(err.response?.data?.error || 'Failed to update role', 'error');
    }
  }

  async function removeUser(id) {
    if (!window.confirm('Delete this user?')) return;
    try {
      await api.delete(`/admin/users/${id}`);
      toast('User deleted', 'success');
      load();
    } catch (err) {
      toast(err.response?.data?.error || 'Failed to delete user', 'error');
    }
  }

  if (error && !stats) {
    return (
      <div className="page">
        <PageHeader
          eyebrow="SYSTEM"
          icon={<IconShield size={24} />}
          title="Admin Dashboard"
        />
        <p className="error">{error}</p>
      </div>
    );
  }

  if (!stats) {
    return (
      <div className="page">
        <PageHeader
          eyebrow="SYSTEM"
          icon={<IconShield size={24} />}
          title="Admin Dashboard"
        />
        <div className="form-card">
          <SkeletonLine width="35%" height={14} />
          <SkeletonLine width="65%" height={12} />
          <SkeletonLine width="50%" height={12} />
        </div>
      </div>
    );
  }

  return (
    <div className="admin-page page">
      <PageHeader
        eyebrow="SYSTEM"
        icon={<IconShield size={24} />}
        title="Admin Dashboard"
        subtitle={
          <>
            Logged in as <strong>{user?.username}</strong> ({user?.role})
          </>
        }
      />

      {error && <p className="error">{error}</p>}

      <div className="admin-stats">
        <div className="stat-card">
          <span>Users</span>
          <strong>{stats.users}</strong>
        </div>
        <div className="stat-card">
          <span>Tracks</span>
          <strong>{stats.tracks}</strong>
        </div>
        <div className="stat-card">
          <span>Playlists</span>
          <strong>{stats.playlists}</strong>
        </div>
        <div className="stat-card">
          <span>Favorites</span>
          <strong>{stats.favorites}</strong>
        </div>
        <div className="stat-card">
          <span>Plays</span>
          <strong>{stats.history}</strong>
        </div>
      </div>

      <h2>Users</h2>
      <div className="admin-table-wrap">
        <table className="admin-table">
          <thead>
            <tr>
              <th>Username</th>
              <th>Email</th>
              <th>Role</th>
              <th>Playlists</th>
              <th>Favorites</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>@{u.username}</td>
                <td>{u.email}</td>
                <td>
                  <span
                    className={`role-badge ${
                      u.role === 'ADMIN' ? 'admin' : 'user'
                    }`}
                  >
                    {u.role}
                  </span>
                </td>
                <td>{u._count.playlists}</td>
                <td>{u._count.favorites}</td>
                <td className="admin-actions">
                  <button
                    type="button"
                    className="row-action-btn"
                    onClick={() => toggleRole(u)}
                  >
                    {u.role === 'ADMIN' ? 'Demote to User' : 'Make Admin'}
                  </button>
                  {u.id !== user?.id && (
                    <button
                      type="button"
                      className="row-action-btn"
                      onClick={() => removeUser(u.id)}
                    >
                      <IconTrash size={14} />
                      <span>Delete</span>
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}