export default function EmptyState({ icon, title, description, action }) {
  return (
    <div className="np-empty">
      <div className="np-placeholder-art">{icon}</div>
      <h3>{title}</h3>
      {description && <p className="muted">{description}</p>}
      {action && <div style={{ marginTop: 12 }}>{action}</div>}
    </div>
  );
}