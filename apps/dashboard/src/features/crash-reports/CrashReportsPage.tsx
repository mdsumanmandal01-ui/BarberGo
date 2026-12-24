import { CRASH_SEVERITIES, CRASH_STATUSES, type PaginatedResponse } from '@barbergo/shared';
import { useState } from 'react';
import { Badge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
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
import type { CrashReportItem } from '../../types';

export function CrashReportsPage() {
  const { activeProject } = useAuth();
  const [page, setPage] = useState(1);
  const [severity, setSeverity] = useState('');
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<CrashReportItem | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const { data, loading, error, reload } = useAsync<PaginatedResponse<CrashReportItem> | null>(
    async () => {
      if (!activeProject) return null;
      const params = new URLSearchParams({ page: String(page), pageSize: '20' });
      if (severity) params.set('severity', severity);
      if (status) params.set('status', status);
      if (search.trim()) params.set('search', search.trim());
      return api.get<PaginatedResponse<CrashReportItem>>(
        `/projects/${activeProject.id}/crashes?${params.toString()}`,
      );
    },
    [activeProject?.id, page, severity, status, search],
  );

  const handleStatusChange = async (crashId: string, nextStatus: string) => {
    if (!activeProject) return;
    setActionError(null);
    try {
      const res = await api.patch<{ crash: CrashReportItem }>(
        `/projects/${activeProject.id}/crashes/${crashId}`,
        { status: nextStatus },
      );
      setSelected(res.crash);
      await reload();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update status');
    }
  };

  if (!activeProject) return <NoProjectState />;

  return (
    <div className="stack">
      <div>
        <h1 className="page-title">Crash Reports</h1>
        <p className="page-subtitle">Grouped exceptions, stack traces, and release context</p>
      </div>

      <div className="card row">
        <input
          className="input"
          placeholder="Search error type or message..."
          value={search}
          onChange={(e) => {
            setPage(1);
            setSearch(e.target.value);
          }}
          style={{ flex: 1, minWidth: 200 }}
        />
        <select
          className="select"
          value={severity}
          onChange={(e) => {
            setPage(1);
            setSeverity(e.target.value);
          }}
        >
          <option value="">All severities</option>
          {CRASH_SEVERITIES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          className="select"
          value={status}
          onChange={(e) => {
            setPage(1);
            setStatus(e.target.value);
          }}
        >
          <option value="">All statuses</option>
          {CRASH_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {actionError && <ErrorBanner message={actionError} />}
      {error && <ErrorBanner message={error} />}

      {loading ? (
        <LoadingState />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          title="No crash reports found"
          description="Send crash events via the BarberGo SDK or adjust your filters."
        />
      ) : (
        <div className="card">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Error</th>
                  <th>Severity</th>
                  <th>Status</th>
                  <th>Occurrences</th>
                  <th>Release</th>
                  <th>Last Seen</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((crash) => (
                  <tr
                    key={crash.id}
                    style={{ cursor: 'pointer' }}
                    onClick={() => setSelected(crash)}
                  >
                    <td>
                      <div className="mono" style={{ fontWeight: 600 }}>
                        {crash.errorType}
                      </div>
                      <div style={{ color: 'var(--text-secondary)', fontSize: 12.5 }}>
                        {crash.message}
                      </div>
                    </td>
                    <td>
                      <Badge label={crash.severity} />
                    </td>
                    <td>
                      <Badge label={crash.status} />
                    </td>
                    <td>{crash.occurrenceCount}</td>
                    <td className="mono">{crash.release ?? '-'}</td>
                    <td>{new Date(crash.lastSeenAt).toLocaleString()}</td>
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

      {selected && (
        <Modal title={`${selected.errorType}`} onClose={() => setSelected(null)}>
          <div className="stack">
            <div className="row" style={{ justifyContent: 'space-between' }}>
              <div className="row">
                <Badge label={selected.severity} />
                <Badge label={selected.status} />
                <span className="mono">{selected.environment}</span>
              </div>
              <select
                className="select"
                value={selected.status}
                onChange={(e) => handleStatusChange(selected.id, e.target.value)}
              >
                {CRASH_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>{selected.message}</div>
            <div>
              <div style={{ fontWeight: 600, marginBottom: 6 }}>Stack Trace</div>
              <pre className="code-block">{selected.stackTrace ?? 'No stack trace provided'}</pre>
            </div>
            <div>
              <div style={{ fontWeight: 600, marginBottom: 6 }}>Sanitized Context</div>
              <pre className="code-block">{JSON.stringify(selected.context, null, 2)}</pre>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
