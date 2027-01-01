import { Link } from 'react-router-dom';
import FollowButton from './FollowButton';

function followerLabel(n) {
  return `${n} follower${n === 1 ? '' : 's'}`;
}

export default function PeopleCard({ user, busy = false, onToggleFollow }) {
  const initials = (user?.username || '?').slice(0, 2).toUpperCase();
  const hasCounts = typeof user?.followersCount === 'number';

  return (
    <div className="people-card">
      <Link to={`/profile/${user.username}`} className="people-link">
        <div className="people-avatar">
          {user.avatarUrl ? (
            <img src={user.avatarUrl} alt={user.username} />
          ) : (
            <span>{initials}</span>
          )}
        </div>
        <div className="people-info">
          <div className="people-name">@{user.username}</div>
          <div className="people-bio">
            {user.bio || 'Music lover on Reverie'}
          </div>
        </div>
      </Link>

      <div className="people-card-footer">
        <div className="people-counts">
          {hasCounts
            ? `${followerLabel(user.followersCount)} • ${user.followingCount ?? 0} following`
            : 'Reverie listener'}
        </div>
        {!user.isSelf && onToggleFollow && (
          <FollowButton
            isFollowing={!!user.isFollowing}
            disabled={busy}
            onClick={() => onToggleFollow(user)}
          />
        )}
      </div>
    </div>
  );
}