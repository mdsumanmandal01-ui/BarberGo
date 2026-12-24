type BadgeVariant = 'danger' | 'warning' | 'success' | 'info' | 'neutral';

const LEVEL_MAP: Record<string, BadgeVariant> = {
  fatal: 'danger',
  error: 'danger',
  failure: 'danger',
  mfa_failure: 'danger',
  locked_out: 'danger',
  open: 'danger',
  warn: 'warning',
  warning: 'warning',
  investigating: 'warning',
  mfa_challenge: 'warning',
  success: 'success',
  resolved: 'success',
  info: 'info',
  owner: 'info',
  admin: 'info',
  debug: 'neutral',
  ignored: 'neutral',
  member: 'neutral',
  viewer: 'neutral',
};

export function Badge({ label, variant }: { label: string; variant?: BadgeVariant }) {
  const resolved = variant ?? LEVEL_MAP[label.toLowerCase()] ?? 'neutral';
  return <span className={`badge badge-${resolved}`}>{label}</span>;
}
