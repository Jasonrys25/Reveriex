import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api from '../api/client';
import TrackRow from '../components/TrackRow';
import ShareButton from '../components/ShareButton';
import {
  IconPlay,
  IconMusic,
  IconEdit,
  IconCheck,
  IconClose,
  IconArrowLeft,
  IconShield,
} from '../components/Icons';
import { usePlayer } from '../context/PlayerContext';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../components/ToastContext';
import { SkeletonTrackRow } from '../components/Skeleton';

export default function PlaylistDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { playTrack } = usePlayer();
  const { toast } = useToast();

  const [playlist, setPlaylist] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [editing, setEditing] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [descInput, setDescInput] = useState('');
  const [publicInput, setPublicInput] = useState(false);
  const [saving, setSaving] = useState(false);

  function load() {
    setLoading(true);
    setError('');
    api
      .get(`/playlists/${id}`)
      .then(({ data }) => {
        const p = data.data;
        setPlaylist(p);
        setNameInput(p.name || '');
        setDescInput(p.description || '');
        setPublicInput(!!p.isPublic);
      })
      .catch((err) => {
        setPlaylist(null);
        setError(
          err?.response?.data?.error ||
            (err?.response?.status === 404
              ? 'Playlist not found'
              : 'Could not load playlist')
        );
      })
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function saveEdit(e) {
    e.preventDefault();
    const trimmedName = nameInput.trim();
    if (!trimmedName) {
      toast('Playlist name cannot be empty', 'error');
      return;
    }

    setSaving(true);
    try {
      const { data } = await api.patch(`/playlists/${id}`, {
        name: trimmedName,
        description: descInput.trim() || null,
        isPublic: publicInput,
      });
      const updated = data.data;
      setPlaylist((prev) =>
        prev
          ? {
              ...prev,
              ...updated,
              items: prev.items,
              user: prev.user,
            }
          : prev
      );
      setEditing(false);
      window.dispatchEvent(new Event('playlists-updated'));
      toast('Playlist updated', 'success');
    } catch (err) {
      toast(err?.response?.data?.error || 'Could not update playlist', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function removeTrack(track) {
    const prev = playlist;
    setPlaylist((p) =>
      p
        ? {
            ...p,
            items: p.items.filter((i) => i.track?.audiusId !== track.audiusId),
          }
        : p
    );
    try {
      await api.delete(
        `/playlists/${id}/tracks/${encodeURIComponent(track.audiusId)}`
      );
      toast('Removed from playlist', 'success');
    } catch (err) {
      setPlaylist(prev);
      toast(err?.response?.data?.error || 'Could not remove track', 'error');
    }
  }

  if (loading && !playlist) {
    return (
      <section>
        <SkeletonTrackRow count={6} />
      </section>
    );
  }

  if (error || !playlist) {
    return (
      <section>
        <div className="np-empty">
          <div className="np-placeholder-art">
            <IconMusic size={40} />
          </div>
          <h3>{error || 'Playlist not found'}</h3>
          <p className="muted">
            This playlist may be private, deleted, or the link is invalid.
          </p>
          <button
            type="button"
            className="row-action-btn"
            onClick={() => navigate(-1)}
            style={{ marginTop: 12, display: 'inline-flex' }}
          >
            <IconArrowLeft size={16} />
            <span>Go back</span>
          </button>
        </div>
      </section>
    );
  }

  const isOwner =
    !!user &&
    (playlist.userId === user.id || playlist.user?.id === user.id);

  const tracks = playlist.items.map((i) => {
    const t = i.track;
    const audiusId = String(t.audiusId || '');
    const source =
      t.source || (audiusId.startsWith('youtube:') ? 'youtube' : 'audius');
    const youtubeId =
      t.youtubeId ||
      (audiusId.startsWith('youtube:')
        ? audiusId.replace(/^youtube:/, '')
        : null);

    return {
      ...t,
      audiusId,
      source,
      youtubeId: youtubeId || null,
    };
  });

  return (
    <section>
      <div className="section-head">
        <div>
          <div className="section-eyebrow">
            <IconShield size={13} />{' '}
            {playlist.isPublic ? 'Public Playlist' : 'Private Playlist'}
          </div>
          <h1>{playlist.name}</h1>
          {playlist.description && (
            <p className="muted">{playlist.description}</p>
          )}
          {playlist.user?.username && !isOwner && (
            <p className="muted" style={{ marginTop: 4 }}>
              by{' '}
              <Link to={`/profile/${playlist.user.username}`}>
                @{playlist.user.username}
              </Link>
            </p>
          )}
        </div>

        <div className="section-head-actions">
          <ShareButton
            title={playlist.name}
            text={`Listen to "${playlist.name}" on Reverie`}
            url={`${window.location.origin}/playlists/${id}`}
          />
          {isOwner && !editing && (
            <button
              type="button"
              className="row-action-btn"
              onClick={() => setEditing(true)}
            >
              <IconEdit size={15} />
              <span>Edit</span>
            </button>
          )}
          {tracks.length > 0 && (
            <button
              className="hero-play-btn"
              onClick={() => playTrack(tracks[0], tracks, playlist.name)}
            >
              <IconPlay size={18} />
              <span>Play All</span>
            </button>
          )}
        </div>
      </div>

      {isOwner && editing && (
        <form
          onSubmit={saveEdit}
          style={{
            margin: '14px 0 20px',
            padding: 16,
            borderRadius: 16,
            background: 'rgba(255,255,255,0.045)',
            border: '1px solid rgba(255,255,255,0.1)',
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
            maxWidth: 560,
          }}
        >
          <input
            value={nameInput}
            onChange={(e) => setNameInput(e.target.value)}
            placeholder="Playlist name"
            maxLength={100}
            required
          />
          <textarea
            value={descInput}
            onChange={(e) => setDescInput(e.target.value)}
            placeholder="Description (optional)"
            maxLength={500}
            rows={3}
          />
          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              cursor: 'pointer',
              fontSize: '0.9rem',
            }}
          >
            <input
              type="checkbox"
              checked={publicInput}
              onChange={(e) => setPublicInput(e.target.checked)}
            />
            <span>Make playlist public (visible on your profile)</span>
          </label>

          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="submit" disabled={saving}>
              <IconCheck size={15} />
              <span>{saving ? 'Saving...' : 'Save changes'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setEditing(false);
                setNameInput(playlist.name || '');
                setDescInput(playlist.description || '');
                setPublicInput(!!playlist.isPublic);
              }}
              disabled={saving}
            >
              <IconClose size={15} />
              <span>Cancel</span>
            </button>
          </div>
        </form>
      )}

      {!tracks.length ? (
        <div className="np-empty">
          <div className="np-placeholder-art">
            <IconMusic size={40} />
          </div>
          <h3>No tracks yet</h3>
          <p className="muted">
            {isOwner
              ? (
                <>
                  Search music and click <strong>Playlist</strong> on any song
                  to add it here.
                </>
              )
              : 'This playlist does not have any tracks yet.'}
          </p>
        </div>
      ) : (
        <div className="track-list">
          {tracks.map((t, idx) => (
            <TrackRow
              key={t.audiusId}
              index={idx + 1}
              track={t}
              queue={tracks}
              onRemoved={isOwner ? removeTrack : undefined}
              contextQuery={playlist.name}
            />
          ))}
        </div>
      )}
    </section>
  );
}