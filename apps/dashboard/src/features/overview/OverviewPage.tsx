import { Link } from 'react-router-dom';
import { MetricBar } from '../../components/charts/MetricBar';
import { Badge } from '../../components/common/Badge';
import { ErrorBanner, LoadingState, NoProjectState } from '../../components/common/States';
import { useAsync } from '../../hooks/use-async';
import { api } from '../../services/api';
import { useAuth } from '../../stores/auth-store';
import type { ProjectOverview } from '../../types';

export function OverviewPage() {
  const { activeProject } = useAuth();

  const { data, loading, error } = useAsync<ProjectOverview | null>(
    async () => {
      if (!activeProject) return null;
      return api.get<ProjectOverview>(`/projects/${activeProject.id}/overview`);
    },
    [activeProject?.id],
  );

  if (!activeProject) return <NoProjectState />;
  if (loading) return <LoadingState />;
  if (error) return <ErrorBanner message={error} />;
  if (!data) return null;

  const { summary, recentCrashes, recentLogins } = data;

  return (
    <div className="stack">
      <div>
        <h1 className="page-title">Overview — {activeProject.name}</h1>
        <p className="page-subtitle">
          24-hour diagnostic activity for environment <span className="mono">{activeProject.environment}</span>
        </p>
      </div>

      <div className="grid-4">
        <div className="card">
          <div className="metric-label">Open Crashes</div>
          <div className="metric-value">{summary.openCrashes}</div>
        </div>
        <div className="card">
          <div className="metric-label">Fatal Crashes</div>
          <div className="metric-value" style={{ color: summary.fatalCrashes > 0 ? 'var(--danger)' : undefined }}>
            {summary.fatalCrashes}
          </div>
        </div>
        <div className="card">
          <div className="metric-label">Logs (24h)</div>
          <div className="metric-value">{summary.totalLogs24h}</div>
        </div>
        <div className="card">
          <div className="metric-label">Login Failures (24h)</div>
          <div className="metric-value" style={{ color: summary.loginFailure24h > 0 ? 'var(--warning)' : undefined }}>
            {summary.loginFailure24h}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h2 className="card-title">24h Authentication & Log Health</h2>
        </div>
        <MetricBar
          segments={[
            { label: 'Successful Logins', value: summary.loginSuccess24h, color: '#059669' },
            { label: 'Failed Logins', value: summary.loginFailure24h, color: '#dc2626' },
            { label: 'Error/Fatal Logs', value: summary.errorLogs24h, color: '#d97706' },
          ]}
        />
      </div>

      <div className="grid-2">
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Recent Crash Reports</h2>
            <Link to="/crashes" style={{ fontSize: 12.5 }}>
              View all
            </Link>
          </div>
          {recentCrashes.length === 0 ? (
            <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>No crash reports recorded.</div>
          ) : (
            <div className="stack" style={{ gap: 10 }}>
              {recentCrashes.map((c) => (
                <div
                  key={c.id}
                  style={{
                    borderBottom: '1px solid var(--border-color)',
                    paddingBottom: 8,
                  }}
                >
                  <div className="row" style={{ justifyContent: 'space-between' }}>
                    <strong className="mono">{c.errorType}</strong>
                    <div className="row">
                      <Badge label={c.severity} />
                      <Badge label={c.status} />
                    </div>
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 4 }}>
                    {c.message}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Recent Login Activity</h2>
            <Link to="/login-activity" style={{ fontSize: 12.5 }}>
              View all
            </Link>
          </div>
          {recentLogins.length === 0 ? (
            <div style={{ color: 'var(--text-muted)', fontSize: 13 }}>No login events recorded.</div>
          ) : (
            <div className="stack" style={{ gap: 10 }}>
              {recentLogins.map((ev) => (
                <div
                  key={ev.id}
                  style={{
                    borderBottom: '1px solid var(--border-color)',
                    paddingBottom: 8,
                  }}
                >
                  <div className="row" style={{ justifyContent: 'space-between' }}>
                    <span className="mono">{ev.actorIdentifier}</span>
                    <Badge label={ev.outcome} />
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 3 }}>
                    {ev.authMethod} {ev.ipAddress ? `• ${ev.ipAddress}` : ''} •{' '}
                    {new Date(ev.occurredAt).toLocaleString()}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
