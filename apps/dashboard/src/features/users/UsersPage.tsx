import { useState, type FormEvent } from 'react';
import { Badge } from '../../components/common/Badge';
import { ErrorBanner, LoadingState, NoProjectState } from '../../components/common/States';
import { useAsync } from '../../hooks/use-async';
import { api } from '../../services/api';
import { useAuth } from '../../stores/auth-store';
import type { ProjectMemberItem } from '../../types';

export function UsersPage() {
  const { activeProject } = useAuth();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<'admin' | 'member' | 'viewer'>('member');
  const [actionError, setActionError] = useState<string | null>(null);

  const { data, loading, error, reload } = useAsync<{ items: ProjectMemberItem[] } | null>(
    async () => {
      if (!activeProject) return null;
      return api.get<{ items: ProjectMemberItem[] }>(`/projects/${activeProject.id}/members`);
    },
    [activeProject?.id],
  );

  if (!activeProject) return <NoProjectState />;

  const handleAddMember = async (e: FormEvent) => {
    e.preventDefault();
    setActionError(null);
    try {
      await api.post(`/projects/${activeProject.id}/members`, { email, role });
      setEmail('');
      await reload();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to add member');
    }
  };

  const handleRoleChange = async (userId: string, nextRole: string) => {
    setActionError(null);
    try {
      await api.patch(`/projects/${activeProject.id}/members/${userId}`, { role: nextRole });
      await reload();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to update role');
    }
  };

  const handleRemove = async (userId: string) => {
    setActionError(null);
    try {
      await api.del(`/projects/${activeProject.id}/members/${userId}`);
      await reload();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Failed to remove member');
    }
  };

  return (
    <div className="stack">
      <div>
        <h1 className="page-title">Users & Project Access</h1>
        <p className="page-subtitle">Control who can view or manage {activeProject.name}</p>
      </div>

      {actionError && <ErrorBanner message={actionError} />}
      {error && <ErrorBanner message={error} />}

      <div className="card">
        <h2 className="card-title" style={{ marginBottom: 12 }}>
          Add Project Member
        </h2>
        <form className="row" onSubmit={handleAddMember}>
          <input
            type="email"
            className="input"
            required
            placeholder="Registered user email..."
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={{ flex: 1, minWidth: 220 }}
          />
          <select
            className="select"
            value={role}
            onChange={(e) => setRole(e.target.value as 'admin' | 'member' | 'viewer')}
          >
            <option value="viewer">viewer</option>
            <option value="member">member</option>
            <option value="admin">admin</option>
          </select>
          <button type="submit" className="btn btn-primary">
            Add Member
          </button>
        </form>
      </div>

      {loading ? (
        <LoadingState />
      ) : (
        <div className="card">
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Role</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {(data?.items ?? []).map((m) => (
                  <tr key={m.id}>
                    <td>{m.name}</td>
                    <td className="mono">{m.email}</td>
                    <td>
                      {m.role === 'owner' ? (
                        <Badge label="owner" />
                      ) : (
                        <select
                          className="select"
                          value={m.role}
                          onChange={(e) => handleRoleChange(m.userId, e.target.value)}
                        >
                          <option value="viewer">viewer</option>
                          <option value="member">member</option>
                          <option value="admin">admin</option>
                        </select>
                      )}
                    </td>
                    <td>
                      {m.role !== 'owner' && (
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          onClick={() => handleRemove(m.userId)}
                        >
                          Remove
                        </button>
                      )}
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
