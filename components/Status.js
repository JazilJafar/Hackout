const LABELS = {
  draft: 'Draft', submitted: 'First review', fraud_check: 'Fraud check', final_check: 'Final check', changes: 'Needs changes', approved: 'Approved', rejected: 'Not approved',
  pending: 'Packing', shipped: 'Shipped', delivered: 'Delivered', cancelled: 'Cancelled',
};

export function Status({ s }) {
  return <span className={`status status--${s}`}>{LABELS[s] || s}</span>;
}
