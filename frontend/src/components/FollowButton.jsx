import { IconUserPlus, IconUserCheck } from './Icons';

export default function FollowButton({
  isFollowing,
  disabled = false,
  onClick,
  large = false,
}) {
  const size = large ? 18 : 15;
  return (
    <button
      type="button"
      className={`follow-btn ${isFollowing ? 'following' : ''} ${large ? 'lg' : ''}`}
      disabled={disabled}
      onClick={onClick}
    >
      {isFollowing ? (
        <>
          <IconUserCheck size={size} />
          <span>Following</span>
        </>
      ) : (
        <>
          <IconUserPlus size={size} />
          <span>Follow</span>
        </>
      )}
    </button>
  );
}