import { Inbox } from 'lucide-react';

export default function EmptyState({ icon: Icon = Inbox, title, description, action = null }) {
  return (
    <div className="ck-empty">
      <Icon size={34} color="var(--ck-teal)" strokeWidth={1.6} />
      <h3 style={{ fontSize: 18 }}>{title}</h3>
      {description && (
        <p style={{ color: 'var(--ck-text-secondary)', maxWidth: 440, fontSize: 14 }}>{description}</p>
      )}
      {action && <div style={{ marginTop: 6 }}>{action}</div>}
    </div>
  );
}
