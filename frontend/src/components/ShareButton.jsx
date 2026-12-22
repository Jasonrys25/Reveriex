import { useToast } from './ToastContext';
import { IconShare } from './Icons';

export default function ShareButton({
  title = 'Reverie',
  text = 'Check this out on Reverie',
  url,
  className = 'row-action-btn share-btn',
  compact = false,
}) {
  const { toast } = useToast();

  async function handleShare(e) {
    e.stopPropagation();
    const shareUrl = url || window.location.href;

    try {
      if (navigator.share) {
        await navigator.share({ title, text, url: shareUrl });
        return;
      }

      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        toast('Link copied to clipboard!', 'success');
        return;
      }

      window.prompt('Copy this link:', shareUrl);
    } catch (err) {
      if (err?.name === 'AbortError') return;
      try {
        await navigator.clipboard.writeText(shareUrl);
        toast('Link copied!', 'success');
      } catch (_) {
        toast('Could not share link', 'error');
      }
    }
  }

  return (
    <button type="button" className={className} onClick={handleShare} title="Share">
      <IconShare size={15} />
      {!compact && <span>Share</span>}
    </button>
  );
}