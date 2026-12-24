import { LOG_LEVELS, type PaginatedResponse } from '@barbergo/shared';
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
import type { ApplicationLogItem } from '../../types';

export function ApplicationLogsPage() {
  const { activeProject } = useAuth();
  const [page, setPage] = useState(1);
  const [level, setLevel] = useState('');
  const [service, setService] = useState('');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<ApplicationLogItem | null>(null);

  const { data, loading, error } = useAsync<PaginatedResponse<ApplicationLogItem> | null>(
    async () => {
      if (!activeProject) return null;
      const params = new URLSearchParams({ page: String(page), pageSize: '25' });
      if (level) params.set('level', level);
      if (service.trim()) params.set('service', service.trim());
      if (search.trim()) params.set('search', search.trim());
      return api.get<PaginatedResponse<ApplicationLogItem>>(
        `/projects/${activeProject.id}/logs?${params.toString()}`,
      );
    },
    [activeProject?.id, page, level, service, search],
  );

  if (!activeProject) return <NoProjectState />;

  return (
    <div className="stack">
      <div>
        <h1 className="page-title">Application Logs</h1>
        <p className="page-subtitle">Structured log stream with trace correlation</p>
      </div>

      <div className="card row">
        <input
          className="input"
          placeholder="Search message or traceId..."
          value={search}
          onChange={(e) => {
            setPage(1);
            setSearch(e.target.value);
          }}
          style={{ flex: 1, minWidth: 200 }}
        />
        <input
          className="input"
          placeholder="Service name..."
          value={service}
          onChange={(e) => {
            setPage(1);
            setService(e.target.value);
          }}
          style={{ width: 160 }}
        />
        <select
          className="select"
          value={level}
          onChange={(e) => {
            setPage(1);
            setLevel(e.target.value);
          }}
        >
          <option value="">All levels</option>
          {LOG_LEVELS.map((l) => (
            <option key={l} value={l}>
              {l}
            </option>
          ))}
        </select>
      </div>

      {error && <ErrorBanner message={error} />}

      {loading ? (
        <LoadingState />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          title="No logs recorded"
          description="Logs ingested via the BarberGo SDK will appear here."
        />
      ) : (
        <div className="card">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Timestamp</th>
                  <th>Level</th>
                  <th>Service</th>
                  <th>Message</th>
                  <th>Trace ID</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((log) => (
                  <tr
                    key={log.id}
                    style={{ cursor: 'pointer' }}
                    onClick={() => setSelected(log)}
                  >
                    <td className="mono">{new Date(log.timestamp).toLocaleString()}</td>
                    <td>
                      <Badge label={log.level} />
                    </td>
                    <td className="mono">{log.service ?? '-'}</td>
                    <td>{log.message}</td>
                    <td className="mono">{log.traceId ?? '-'}</td>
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
        <Modal title="Log Entry Details" onClose={() => setSelected(null)}>
          <div className="stack">
            <div className="row">
              <Badge label={selected.level} />
              <span className="mono">{selected.service ?? 'unknown-service'}</span>
              <span className="mono">{selected.environment}</span>
            </div>
            <div>{selected.message}</div>
            <pre className="code-block">{JSON.stringify(selected.context, null, 2)}</pre>
          </div>
        </Modal>
      )}
    </div>
  );
}
