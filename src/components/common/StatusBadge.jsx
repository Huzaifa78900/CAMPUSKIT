import { AlertCircle, CheckCircle2, Clock, XCircle } from 'lucide-react';

const STATUS_MAP = {
  Completed: { cls: 'success', Icon: CheckCircle2 },
  Approved: { cls: 'success', Icon: CheckCircle2 },
  approved: { cls: 'success', Icon: CheckCircle2 },
  active: { cls: 'success', Icon: CheckCircle2 },
  Paid: { cls: 'success', Icon: CheckCircle2 },
  Resolved: { cls: 'success', Icon: CheckCircle2 },
  Returned: { cls: 'success', Icon: CheckCircle2 },
  Ready: { cls: 'success', Icon: CheckCircle2 },
  'Ready for Pickup': { cls: 'success', Icon: CheckCircle2 },
  Pending: { cls: 'warning', Icon: Clock },
  pending: { cls: 'warning', Icon: Clock },
  Preparing: { cls: 'warning', Icon: Clock },
  Accepted: { cls: 'warning', Icon: Clock },
  Active: { cls: 'warning', Icon: Clock },
  'Out for Delivery': { cls: 'warning', Icon: Clock },
  Open: { cls: 'warning', Icon: Clock },
  'In Progress': { cls: 'warning', Icon: Clock },
  Cancelled: { cls: 'danger', Icon: XCircle },
  rejected: { cls: 'danger', Icon: XCircle },
  suspended: { cls: 'danger', Icon: XCircle },
  disabled: { cls: 'danger', Icon: XCircle },
  Overdue: { cls: 'danger', Icon: AlertCircle },
  Refunded: { cls: 'neutral', Icon: CheckCircle2 },
};

export default function StatusBadge({ status }) {
  const cfg = STATUS_MAP[status] || { cls: 'neutral', Icon: Clock };
  const { cls, Icon } = cfg;
  return (
    <span className={`ck-status ck-status--${cls}`}>
      <Icon size={13} aria-hidden="true" />
      <span>{status}</span>
    </span>
  );
}
