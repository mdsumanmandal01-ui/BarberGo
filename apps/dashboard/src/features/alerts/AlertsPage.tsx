import { ALERT_CHANNELS, ALERT_EVENT_TYPES } from '@barbergo/shared';
import { useState, type FormEvent } from 'react';
import { Badge } from '../../components/common/Badge';
import {
  EmptyState,
  ErrorBanner,
  LoadingState,
  NoProjectState,
} from '../../components/common/States';
import { useAsync } from '../../hooks/use-async';
import { api } from '../../services/api';
import { useAuth } from '../../stores/auth-store';
import type { AlertRuleItem } from '../../types';

export function AlertsPage() {
  const { activeProject } = useAuth();
  const [name, setName] = useState('');
  const [eventType, setEventType] = useState<string>(ALERT_EVENT_TYPES[0]);
  const [thresholdCount, setThresholdCount] = useState(5);
  const [windowMinutes, setWindowMinutes] = useState(15);
  const [channel, setChannel] = useState<string>(ALERT_CHANNELS[0]);
  const [target, setTarget] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  const { data, loading, error, reload } = useAsync<{ items: AlertRuleItem[] } | null>(
    async () => {
      if (!activeProject) return null;
      return api.get<{ items: AlertRuleItem[] }>(`/projects/${activeProject.id}/alerts`);
    },
    [activeProject?.id],
  );

  if (!activeProject) return <NoProjectState />;

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setActionError(null);
    try {
      await api.post(`/projects/${activeProject.id}/alerts`, {
        name,
        eventType,
        thresholdCount: Number(thresholdCount),
        windowMinutes: Number(windowMinutes),
        channel,
        target,
        enabled: true,
      });
      setName('');
      setTarget('');
      await reload();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to create alert rule');
    }
  };

  const handleToggle = async (rule: AlertRuleItem) => {
    setActionError(null);
    try {
      await api.patch(`/projects/${activeProject.id}/alerts/${rule.id}`, {
        enabled: !rule.enabled,
      });
      await reload();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update alert rule');
    }
  };

  const handleDelete = async (ruleId: string) => {
    setActionError(null);
    try {
      await api.del(`/projects/${activeProject.id}/alerts/${ruleId}`);
      await reload();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to delete alert rule');
    }
  };

  return (
    <div className="stack">
      <div>
        <h1 className="page-title">Alert Rules</h1>
        <p className="page-subtitle">Configure thresholds for crashes, fatal logs, and login spikes</p>
      </div>

      {actionError && <ErrorBanner message={actionError} />}
      {error && <ErrorBanner message={error} />}

      <div className="card">
        <h2 className="card-title" style={{ marginBottom: 12 }}>
          Create Alert Rule
        </h2>
        <form className="stack" onSubmit={handleCreate}>
          <div className="grid-2">
            <div className="field">
              <label htmlFor="alert-name">Rule Name</label>
              <input
                id="alert-name"
                className="input"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Production Crash Spike"
              />
            </div>
            <div className="field">
              <label htmlFor="alert-event">Event Type</label>
              <select
                id="alert-event"
                className="select"
                value={eventType}
                onChange={(e) => setEventType(e.target.value)}
              >
                {ALERT_EVENT_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid-4">
            <div className="field">
              <label htmlFor="alert-threshold">Threshold Count</label>
              <input
                id="alert-threshold"
                type="number"
                min={1}
                className="input"
                value={thresholdCount}
                onChange={(e) => setThresholdCount(Number(e.target.value))}
              />
            </div>
            <div className="field">
              <label htmlFor="alert-window">Window (minutes)</label>
              <input
                id="alert-window"
                type="number"
                min={1}
                className="input"
                value={windowMinutes}
                onChange={(e) => setWindowMinutes(Number(e.target.value))}
              />
            </div>
            <div className="field">
              <label htmlFor="alert-channel">Channel</label>
              <select
                id="alert-channel"
                className="select"
                value={channel}
                onChange={(e) => setChannel(e.target.value)}
              >
                {ALERT_CHANNELS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label htmlFor="alert-target">Target (email / URL)</label>
              <input
                id="alert-target"
                className="input"
                required
                value={target}
                onChange={(e) => setTarget(e.target.value)}
                placeholder="oncall@company.com"
              />
            </div>
          </div>

          <div>
            <button type="submit" className="btn btn-primary">
              Create Alert Rule
            </button>
          </div>
        </form>
      </div>

      {loading ? (
        <LoadingState />
      ) : !data || data.items.length === 0 ? (
        <EmptyState
          title="No alert rules configured"
          description="Create a rule above to monitor spikes in crashes or failed logins."
        />
      ) : (
        <div className="card">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Condition</th>
                  <th>Channel</th>
                  <th>Status</th>
                  <th>Last Triggered</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((rule) => (
                  <tr key={rule.id}>
                    <td>{rule.name}</td>
                    <td className="mono">
                      {rule.eventType} &ge; {rule.thresholdCount} / {rule.windowMinutes}m
                    </td>
                    <td className="mono">
                      {rule.channel}: {rule.target}
                    </td>
                    <td>
                      <Badge
                        label={rule.enabled ? 'enabled' : 'disabled'}
                        variant={rule.enabled ? 'success' : 'neutral'}
                      />
                    </td>
                    <td>
                      {rule.lastTriggeredAt
                        ? new Date(rule.lastTriggeredAt).toLocaleString()
                        : 'Never'}
                    </td>
                    <td>
                      <div className="row">
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => handleToggle(rule)}
                        >
                          {rule.enabled ? 'Disable' : 'Enable'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          onClick={() => handleDelete(rule.id)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
