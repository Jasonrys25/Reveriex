import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useGoogleLogin } from '@react-oauth/google';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ToastContext';
import ShareButton from '../components/ShareButton';
import FollowButton from '../components/FollowButton';
import EmptyState from '../components/EmptyState';
import {
  IconCamera,
  IconEdit,
  IconMusic,
  IconArrowLeft,
  IconFolder,
  IconUsers,
  IconGoogle,
  IconClose,
} from '../components/Icons';
import { SkeletonProfile, SkeletonUserCards } from '../components/Skeleton';

function fileToCompressedDataUrl(file, maxSize = 240) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read image'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file'));
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export default function Profile() {
  const { username: routeUsername } = useParams();
  const { user: me, updateUser, importYoutubePlaylists } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();

  const targetUsername = routeUsername || me?.username;
  const isOwnByUrl = !routeUsername || routeUsername === me?.username;

  const [profile, setProfile] = useState(null);
  const [playlists, setPlaylists] = useState([]);
  const [followersCount, setFollowersCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [isFollowing, setIsFollowing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [editingBio, setEditingBio] = useState(false);
  const [bioText, setBioText] = useState('');
  const [saving, setSaving] = useState(false);
  const [followBusy, setFollowBusy] = useState(false);
  const [importingYt, setImportingYt] = useState(false);

  const [avatarUrlInput, setAvatarUrlInput] = useState('');
  const [avatarMsg, setAvatarMsg] = useState('');

  const [peopleModal, setPeopleModal] = useState(null);
  const [peopleList, setPeopleList] = useState([]);
  const [peopleLoading, setPeopleLoading] = useState(false);

  const fileRef = useRef(null);

  async function load() {
    if (!targetUsername) return;
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get(
        `/users/${encodeURIComponent(targetUsername)}`
      );
      const d = data.data;
      setProfile(d.user);
      setBioText(d.user.bio || '');
      setPlaylists(d.playlists || []);
      setFollowersCount(d.followersCount || 0);
      setFollowingCount(d.followingCount || 0);
      setIsFollowing(!!d.isFollowing);
    } catch (err) {
      setError(err?.response?.data?.error || 'Could not load profile');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [targetUsername]);

  const importYoutubeLogin = useGoogleLogin({
    scope:
      'openid email profile https://www.googleapis.com/auth/youtube.readonly',
    onSuccess: async (tokenResponse) => {
      const accessToken = tokenResponse?.access_token;
      if (!accessToken) {
        toast('Google did not return an access token', 'error');
        return;
      }
      setImportingYt(true);
      try {
        const summary = await importYoutubePlaylists(accessToken);
        toast(
          summary?.totalTracks > 0
            ? `Imported ${summary.totalTracks} tracks from ${
                summary.playlists?.length || 0
              } playlist(s)`
            : 'No YouTube playlists imported',
          'success'
        );
        load();
      } catch (err) {
        toast(
          err?.response?.data?.error || 'Could not import YouTube playlists',
          'error'
        );
      } finally {
        setImportingYt(false);
      }
    },
    onError: () => {
      toast('Google import was cancelled or failed', 'error');
      setImportingYt(false);
    },
  });

  async function saveAvatarUrl(url) {
    if (!url) return;
    setSaving(true);
    setAvatarMsg('');
    try {
      let res;
      try {
        res = await api.post('/users/me/avatar', { avatarUrl: url });
      } catch (_) {
        res = await api.patch('/users/me', { avatarUrl: url });
      }
      const updatedUrl = res?.data?.user?.avatarUrl || url;
      updateUser({ avatarUrl: updatedUrl });
      setProfile((prev) => (prev ? { ...prev, avatarUrl: updatedUrl } : prev));
      setAvatarMsg('Profile picture updated!');
      toast('Profile picture updated', 'success');
      setTimeout(() => setAvatarMsg(''), 3000);
    } catch (err) {
      toast(
        err?.response?.data?.error || err.message || 'Could not update photo',
        'error'
      );
    } finally {
      setSaving(false);
    }
  }

  async function onPickAvatar(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await fileToCompressedDataUrl(file, 240);
      await saveAvatarUrl(dataUrl);
    } catch (err) {
      toast(err.message || 'Could not process image', 'error');
    } finally {
      if (fileRef.current) fileRef.current.value = '';
    }
  }

  function onAvatarUrlSubmit(e) {
    e.preventDefault();
    const trimmed = avatarUrlInput.trim();
    if (!trimmed) return;
    saveAvatarUrl(trimmed);
    setAvatarUrlInput('');
  }

  async function saveBio(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.patch('/users/me', { bio: bioText });
      updateUser({ bio: data.user.bio });
      setProfile((prev) => (prev ? { ...prev, bio: data.user.bio } : prev));
      setEditingBio(false);
      toast('Bio saved', 'success');
    } catch (err) {
      toast(err?.response?.data?.error || 'Could not save bio', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function toggleFollow() {
    if (!profile || profile.isSelf || followBusy) return;

    const nextFollowing = !isFollowing;
    const prevFollowers = followersCount;

    setFollowBusy(true);
    setIsFollowing(nextFollowing);
    setFollowersCount((c) => Math.max(0, c + (nextFollowing ? 1 : -1)));

    try {
      if (nextFollowing) {
        await api.post(`/users/${encodeURIComponent(profile.username)}/follow`);
        toast(`Following @${profile.username}`, 'success');
      } else {
        await api.delete(
          `/users/${encodeURIComponent(profile.username)}/follow`
        );
        toast(`Unfollowed @${profile.username}`, 'info');
      }
    } catch (err) {
      setIsFollowing(!nextFollowing);
      setFollowersCount(prevFollowers);
      toast(err?.response?.data?.error || 'Could not follow', 'error');
    } finally {
      setFollowBusy(false);
    }
  }

  async function openPeople(kind) {
    if (!profile) return;
    setPeopleModal(kind);
    setPeopleLoading(true);
    setPeopleList([]);
    try {
      const { data } = await api.get(
        `/users/${encodeURIComponent(profile.username)}/${kind}`
      );
      setPeopleList(Array.isArray(data?.data) ? data.data : []);
    } catch (_) {
      setPeopleList([]);
    } finally {
      setPeopleLoading(false);
    }
  }

  if (loading) return <SkeletonProfile />;
  if (error) return <p className="error">{error}</p>;
  if (!profile) return null;

  const isOwn = isOwnByUrl || profile.isSelf;
  const initials = profile.username.slice(0, 2).toUpperCase();

  return (
    <section className="profile-page page">
      {routeUsername && (
        <button
          type="button"
          className="back-pill-btn"
          onClick={() => navigate(-1)}
        >
          <IconArrowLeft size={18} />
          <span>Back</span>
        </button>
      )}

      <div className="profile-hero">
        <div className="profile-avatar-wrap">
          <div className="profile-avatar">
            {profile.avatarUrl ? (
              <img src={profile.avatarUrl} alt={profile.username} />
            ) : (
              <span>{initials}</span>
            )}
          </div>

          {isOwn && (
            <>
              <button
                type="button"
                className="avatar-upload-btn"
                onClick={() => fileRef.current?.click()}
                disabled={saving}
                title="Change profile photo"
              >
                <IconCamera size={16} />
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                hidden
                onChange={onPickAvatar}
              />
            </>
          )}
        </div>

        <div className="profile-main-info">
          <div className="profile-eyebrow">
            {isOwn ? 'Your profile' : 'Profile'}
          </div>
          <h1>@{profile.username}</h1>

          {isOwn && (
            <div className="avatar-upload-panel">
              <div className="form-card-actions">
                <button
                  type="button"
                  className="row-action-btn"
                  onClick={() => fileRef.current?.click()}
                  disabled={saving}
                >
                  <IconCamera size={16} />
                  <span>
                    {saving ? 'Uploading...' : 'Upload Profile Picture'}
                  </span>
                </button>

                <button
                  type="button"
                  className="row-action-btn"
                  onClick={() => navigate('/people')}
                >
                  <IconUsers size={16} />
                  <span>Search Users</span>
                </button>

                <button
                  type="button"
                  className="row-action-btn"
                  onClick={() => importYoutubeLogin()}
                  disabled={importingYt}
                >
                  <IconGoogle size={16} />
                  <span>
                    {importingYt ? 'Importing...' : 'Import YouTube Playlists'}
                  </span>
                </button>
              </div>

              <form onSubmit={onAvatarUrlSubmit} className="avatar-url-form">
                <input
                  value={avatarUrlInput}
                  onChange={(e) => setAvatarUrlInput(e.target.value)}
                  placeholder="Or paste an image URL (https://...)"
                />
                <button
                  type="submit"
                  disabled={saving || !avatarUrlInput.trim()}
                >
                  Set URL
                </button>
              </form>

              {avatarMsg && <p className="success-text">{avatarMsg}</p>}
            </div>
          )}

          {!editingBio ? (
            <p className="profile-bio">
              {profile.bio ||
                (isOwn
                  ? 'Add a bio to tell friends about your music taste.'
                  : 'No bio yet.')}
              {isOwn && (
                <button
                  type="button"
                  className="inline-edit-btn"
                  onClick={() => setEditingBio(true)}
                >
                  <IconEdit size={14} />
                  <span>Edit</span>
                </button>
              )}
            </p>
          ) : (
            <form onSubmit={saveBio} className="bio-edit-form">
              <input
                value={bioText}
                onChange={(e) => setBioText(e.target.value)}
                placeholder="Write something about your music taste..."
                maxLength={200}
              />
              <button type="submit" disabled={saving}>
                {saving ? 'Saving...' : 'Save'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setEditingBio(false);
                  setBioText(profile.bio || '');
                }}
              >
                Cancel
              </button>
            </form>
          )}

          <div className="profile-stats">
            <button
              type="button"
              className="stat-link"
              onClick={() => openPeople('followers')}
            >
              <strong>{followersCount}</strong> <span>Followers</span>
            </button>
            <button
              type="button"
              className="stat-link"
              onClick={() => openPeople('following')}
            >
              <strong>{followingCount}</strong> <span>Following</span>
            </button>
          </div>

          <div className="profile-actions-row">
            <ShareButton
              title={`@${profile.username} on Reverie`}
              text={`Check out @${profile.username}'s music wall on Reverie`}
              url={`${window.location.origin}/profile/${profile.username}`}
            />

            {!isOwn && (
              <FollowButton
                large
                isFollowing={isFollowing}
                disabled={followBusy}
                onClick={toggleFollow}
              />
            )}
          </div>
        </div>
      </div>

      <div className="section-block">
        <div className="section-head">
          <h2 className="heading-with-icon">
            <IconFolder size={20} />
            <span>{isOwn ? 'Your Playlists' : 'Public Playlists'}</span>
          </h2>
        </div>

        {playlists.length === 0 ? (
          <EmptyState
            icon={<IconFolder size={36} />}
            title="No playlists yet"
            description={
              isOwn
                ? 'Create a playlist from the Playlists page to see it here.'
                : 'This user has not shared any public playlists.'
            }
          />
        ) : (
          <div className="playlist-grid">
            {playlists.map((p) => (
              <div key={p.id} className="playlist-card">
                <Link to={`/playlists/${p.id}`}>
                  <div className="playlist-card-icon">
                    <IconMusic size={22} />
                  </div>
                  <h3>{p.name}</h3>
                  <p className="muted">{p._count?.items ?? 0} tracks</p>
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>

      {peopleModal && (
        <>
          <div
            className="lyrics-backdrop"
            onClick={() => setPeopleModal(null)}
          />
          <aside className="lyrics-drawer open people-modal">
            <div className="lyrics-drawer-header">
              <div className="lyrics-drawer-heading">
                <div className="lyrics-drawer-title">
                  {peopleModal === 'followers' ? 'Followers' : 'Following'}
                </div>
                <div className="lyrics-drawer-artist">@{profile.username}</div>
              </div>
              <button
                type="button"
                className="lyrics-close-btn"
                onClick={() => setPeopleModal(null)}
              >
                <IconClose size={18} />
              </button>
            </div>

            <div className="lyrics-body">
              {peopleLoading ? (
                <SkeletonUserCards count={2} />
              ) : peopleList.length === 0 ? (
                <p className="muted">Nobody here yet.</p>
              ) : (
                <div className="people-list">
                  {peopleList.map((u) => (
                    <Link
                      key={u.id}
                      to={`/profile/${u.username}`}
                      className="people-row"
                      onClick={() => setPeopleModal(null)}
                    >
                      <div className="people-avatar small">
                        {u.avatarUrl ? (
                          <img src={u.avatarUrl} alt={u.username} />
                        ) : (
                          <span>{u.username.slice(0, 2).toUpperCase()}</span>
                        )}
                      </div>
                      <div>
                        <div className="people-name">@{u.username}</div>
                        <div className="people-bio">
                          {u.bio || 'Reverie listener'}
                        </div>
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </aside>
        </>
      )}
    </section>
  );
}