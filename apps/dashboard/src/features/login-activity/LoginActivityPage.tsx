import { LOGIN_OUTCOMES, type PaginatedResponse } from '@barbergo/shared';
import { useState } from 'react';
import { Badge } from '../../components/common/Badge';
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  NoProjectState,
} from '../../components/common/States';
import { Pagination } from '../../components/tables/Pagination';
import { useAsync } from '../../hooks/use-async';
import { api } from '../../services/api';
import { useAuth } from '../../stores/auth-store';
import type { LoginAuditEventItem } from '../../types';

export function LoginActivityPage() {
  const { activeProject } = useAuth();
  const [page, setPage] = useState(1);
  const [outcome, setOutcome] = useState('');
  const [search, setSearch] = useState('');

  const { data, loading, error } = useAsync<PaginatedResponse<LoginAuditEventItem> | null>(
    async () => {
      if (!activeProject) return null;
      const params = new URLSearchParams({ page: String(page), pageSize: '25' });
      if (outcome) params.set('outcome', outcome);
      if (search.trim()) params.set('search', search.trim());
      return api.get<PaginatedResponse<LoginAuditEventItem>>(
        `/projects/${activeProject.id}/login-events?${params.toString()}`,
      );
    },
    [activeProject?.id, page, outcome, search],
  );

  if (!activeProject) return <NoProjectState />;

  return (
    <div className="stack">
      <div>
        <h1 className="page-title">Login & Auth Audit Activity</h1>
        <p className="page-subtitle">
          Authentication outcomes and security audit trail (credentials are never stored)
        </p>
      </div>

      <div className="card row">
        <input
          className="input"
          placeholder="Search actor, IP, or failure reason..."
          value={search}
          onChange={(e) => {
            setPage(1);
            setSearch(e.target.value);
          }}
          style={{ flex: 1, minWidth: 200 }}
        />
        <select
          className="select"
          value={outcome}
          onChange={(e) => {
            setPage(1);
            setOutcome(e.target.value);
          }}
        >
          <option value="">All outcomes</option>
          {LOGIN_OUTCOMES.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      </div>

      {error && <ErrorBanner message={error} />}

      {loading ? (
        <LoadingState />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          title="No login audit events"
          description="Authentication audit events sent by your application will appear here."
        />
      ) : (
        <div className="card">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Actor</th>
                  <th>Outcome</th>
                  <th>Method</th>
                  <th>IP Address</th>
                  <th>Failure Reason</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((ev) => (
                  <tr key={ev.id}>
                    <td className="mono">{new Date(ev.occurredAt).toLocaleString()}</td>
                    <td className="mono">{ev.actorIdentifier}</td>
                    <td>
                      <Badge label={ev.outcome} />
                    </td>
                    <td className="mono">{ev.authMethod}</td>
                    <td className="mono">{ev.ipAddress ?? '-'}</td>
                    <td>{ev.failureReason ?? '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            page={data.pagination.page}
            totalPages={data.pagination.totalPages}
            total={data.pagination.total}
            onPageChange={setPage}
          />
        </div>
      )}
    </div>
  );
}
