import { useState, type FormEvent } from 'react';
import { Badge } from '../../components/common/Badge';
import { Modal } from '../../components/common/Modal';
import { ErrorBanner, LoadingState } from '../../components/common/States';
import { useAsync } from '../../hooks/use-async';
import { api } from '../../services/api';
import { useAuth } from '../../stores/auth-store';
import type { ApiKeyItem } from '../../types';

export function ProjectsPage() {
  const { projects, activeProject, setActiveProjectId, refreshSession } = useAuth();
  const [name, setName] = useState('');
  const [environment, setEnvironment] = useState('production');
  const [keyName, setKeyName] = useState('');
  const [revealedKey, setRevealedKey] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const {
    data: keysData,
    loading: keysLoading,
    reload: reloadKeys,
  } = useAsync<{ items: ApiKeyItem[] } | null>(
    async () => {
      if (!activeProject) return null;
      return api.get<{ items: ApiKeyItem[] }>(`/projects/${activeProject.id}/api-keys`);
    },
    [activeProject?.id],
  );

  const handleCreateProject = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    try {
      const res = await api.post<{ project: { id: string } }>('/projects', {
        name,
        environment,
      });
      setName('');
      await refreshSession();
      setActiveProjectId(res.project.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create project');
    }
  };

  const handleCreateKey = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeProject) return;
    setError(null);
    try {
      const res = await api.post<{ rawKey: string }>(
        `/projects/${activeProject.id}/api-keys`,
        { name: keyName },
      );
      setKeyName('');
      setRevealedKey(res.rawKey);
      await reloadKeys();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create API key');
    }
  };

  const handleRotateKey = async (keyId: string) => {
    if (!activeProject) return;
    setError(null);
    try {
      const res = await api.post<{ rawKey: string }>(
        `/projects/${activeProject.id}/api-keys/${keyId}/rotate`,
      );
      setRevealedKey(res.rawKey);
      await reloadKeys();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to rotate API key');
    }
  };

  const handleRevokeKey = async (keyId: string) => {
    if (!activeProject) return;
    setError(null);
    try {
      await api.post(`/projects/${activeProject.id}/api-keys/${keyId}/revoke`);
      await reloadKeys();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to revoke API key');
    }
  };

  return (
    <div className="stack">
      <div>
        <h1 className="page-title">Projects & API Keys</h1>
        <p className="page-subtitle">
          Manage isolated diagnostic projects and SHA-256 hashed ingestion keys.
        </p>
      </div>

      {error && <ErrorBanner message={error} />}

      <div className="grid-2">
        <div className="card">
          <h2 className="card-title" style={{ marginBottom: 12 }}>
            Create Project
          </h2>
          <form className="stack" onSubmit={handleCreateProject}>
            <div className="field">
              <label htmlFor="proj-name">Project Name</label>
              <input
                id="proj-name"
                className="input"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. billing-api"
              />
            </div>
            <div className="field">
              <label htmlFor="proj-env">Default Environment</label>
              <input
                id="proj-env"
                className="input"
                required
                value={environment}
                onChange={(e) => setEnvironment(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary">
              Create Project
            </button>
          </form>
        </div>

        <div className="card">
          <h2 className="card-title" style={{ marginBottom: 12 }}>
            Your Projects ({projects.length})
          </h2>
          {projects.length === 0 ? (
            <div style={{ color: 'var(--text-muted)' }}>No projects created yet.</div>
          ) : (
            <div className="stack" style={{ gap: 8 }}>
              {projects.map((p) => (
                <div
                  key={p.id}
                  className="row"
                  style={{
                    justifyContent: 'space-between',
                    padding: '8px 10px',
                    border: '1px solid var(--border-color)',
                    borderRadius: 6,
                    background: p.id === activeProject?.id ? 'var(--info-bg)' : undefined,
                  }}
                >
                  <div>
                    <strong>{p.name}</strong>{' '}
                    <span className="mono" style={{ color: 'var(--text-muted)' }}>
                      ({p.slug})
                    </span>
                  </div>
                  <div className="row">
                    <Badge label={p.role} />
                    {p.id !== activeProject?.id && (
                      <button
                        type="button"
                        className="btn btn-sm"
                        onClick={() => setActiveProjectId(p.id)}
                      >
                        Select
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {activeProject && (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">API Keys for {activeProject.name}</h2>
          </div>

          <form className="row" style={{ marginBottom: 16 }} onSubmit={handleCreateKey}>
            <input
              className="input"
              required
              minLength={2}
              value={keyName}
              onChange={(e) => setKeyName(e.target.value)}
              placeholder="Key label (e.g. Production Backend SDK)"
              style={{ flex: 1, minWidth: 220 }}
            />
            <button type="submit" className="btn btn-primary">
              Generate API Key
            </button>
          </form>

          {keysLoading ? (
            <LoadingState message="Loading API keys..." />
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Prefix</th>
                    <th>Status</th>
                    <th>Last Used</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {(keysData?.items ?? []).map((k) => (
                    <tr key={k.id}>
                      <td>{k.name}</td>
                      <td className="mono">{k.keyPrefix}...</td>
                      <td>
                        <Badge
                          label={k.revokedAt ? 'revoked' : 'active'}
                          variant={k.revokedAt ? 'danger' : 'success'}
                        />
                      </td>
                      <td>{k.lastUsedAt ? new Date(k.lastUsedAt).toLocaleString() : 'Never'}</td>
                      <td>
                        {!k.revokedAt && (
                          <div className="row">
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() => handleRotateKey(k.id)}
                            >
                              Rotate
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-danger"
                              onClick={() => handleRevokeKey(k.id)}
                            >
                              Revoke
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {revealedKey && (
        <Modal title="Copy Your New API Key" onClose={() => setRevealedKey(null)}>
          <div className="stack">
            <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
              Store this key securely now. BarberGo hashes API keys with SHA-256 and will never
              display the full key again.
            </p>
            <pre className="code-block">{revealedKey}</pre>
          </div>
        </Modal>
      )}
    </div>
  );
}
