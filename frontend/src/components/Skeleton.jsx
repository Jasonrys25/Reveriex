import React from 'react';

export function SkeletonLine({ width = '100%', height = 14, radius = 6, style = {} }) {
  return (
    <div
      className="skeleton-shimmer"
      style={{
        width,
        height,
        borderRadius: radius,
        ...style,
      }}
    />
  );
}

export function SkeletonTrackRow({ count = 6 }) {
  return (
    <div className="track-list">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="track-row skeleton-track-row">
          <div className="skeleton-shimmer skeleton-index" />
          <div className="skeleton-shimmer skeleton-art" />
          <div className="skeleton-track-info">
            <SkeletonLine width="55%" height={14} />
            <SkeletonLine width="32%" height={11} />
          </div>
          <SkeletonLine width={36} height={12} />
          <div className="skeleton-actions">
            <div className="skeleton-shimmer skeleton-pill" />
            <div className="skeleton-shimmer skeleton-pill" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function SkeletonCardGrid({ count = 6, aspect = '16 / 9' }) {
  return (
    <div className="media-card-grid">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="media-card skeleton-card">
          <div
            className="skeleton-shimmer skeleton-card-thumb"
            style={{ aspectRatio: aspect }}
          />
          <SkeletonLine width="85%" height={13} style={{ marginTop: 10 }} />
          <SkeletonLine width="55%" height={11} style={{ marginTop: 6 }} />
        </div>
      ))}
    </div>
  );
}

export function SkeletonMixRow({ count = 5 }) {
  return (
    <div className="mix-row">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="mix-card skeleton-card">
          <div
            className="skeleton-shimmer skeleton-card-thumb"
            style={{ aspectRatio: '1 / 1' }}
          />
          <SkeletonLine width="70%" height={13} style={{ marginTop: 10 }} />
          <SkeletonLine width="90%" height={11} style={{ marginTop: 6 }} />
        </div>
      ))}
    </div>
  );
}

export function SkeletonUserCards({ count = 6 }) {
  return (
    <div className="people-grid">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="people-card skeleton-card">
          <div className="people-link">
            <div className="skeleton-shimmer skeleton-avatar" />
            <div style={{ flex: 1 }}>
              <SkeletonLine width="55%" height={14} />
              <SkeletonLine width="80%" height={11} style={{ marginTop: 6 }} />
            </div>
          </div>
          <div className="skeleton-shimmer skeleton-follow-btn" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonPlaylistsGrid({ count = 4 }) {
  return (
    <div className="playlist-grid">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="playlist-card skeleton-card">
          <div className="skeleton-shimmer skeleton-playlist-icon" />
          <SkeletonLine width="70%" height={15} />
          <SkeletonLine width="40%" height={11} />
        </div>
      ))}
    </div>
  );
}

export function SkeletonProfile() {
  return (
    <div className="profile-page">
      <div className="profile-hero skeleton-profile-hero">
        <div className="skeleton-shimmer skeleton-profile-avatar" />
        <div style={{ flex: 1, minWidth: 220 }}>
          <SkeletonLine width={90} height={11} />
          <SkeletonLine width={200} height={26} style={{ marginTop: 10 }} />
          <SkeletonLine width="65%" height={14} style={{ marginTop: 12 }} />
          <div style={{ display: 'flex', gap: 10, marginTop: 14 }}>
            <div className="skeleton-shimmer skeleton-pill" />
            <div className="skeleton-shimmer skeleton-pill" />
          </div>
        </div>
      </div>
      <SkeletonPlaylistsGrid count={3} />
    </div>
  );
}