import { useEffect, useState, type FormEvent } from 'react';
import { ErrorBanner } from '../../components/common/States';
import { api } from '../../services/api';
import { useAuth } from '../../stores/auth-store';

export function SettingsPage() {
  const { user, activeProject, refreshSession } = useAuth();
  const [projName, setProjName] = useState(activeProject?.name ?? '');
  const [projEnv, setProjEnv] = useState(activeProject?.environment ?? 'production');
  const [retentionDays, setRetentionDays] = useState(activeProject?.retentionDays ?? 90);
  const [profileName, setProfileName] = useState(user?.name ?? '');
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (activeProject) {
      setProjName(activeProject.name);
      setProjEnv(activeProject.environment);
      setRetentionDays(activeProject.retentionDays);
    }
  }, [activeProject]);

  useEffect(() => {
    if (user) {
      setProfileName(user.name);
    }
  }, [user]);

  const handleSaveProject = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeProject) return;
    setError(null);
    setMessage(null);
    try {
      await api.patch(`/projects/${activeProject.id}`, {
        name: projName,
        environment: projEnv,
        retentionDays: Number(retentionDays),
      });
      await refreshSession();
      setMessage('Project settings updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update project settings');
    }
  };

  const handlePurgeNow = async () => {
    if (!activeProject) return;
    setError(null);
    setMessage(null);
    try {
      const res = await api.post<{
        purged: { crashesDeleted: number; logsDeleted: number; loginEventsDeleted: number };
      }>(`/projects/${activeProject.id}/purge`, {});
      setMessage(
        `Purged ${res.purged.crashesDeleted} crashes, ${res.purged.logsDeleted} logs, and ${res.purged.loginEventsDeleted} login events.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to run retention purge');
    }
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    try {
      await api.patch('/auth/profile', { name: profileName });
      await refreshSession();
      setMessage('Profile updated.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to update profile');
    }
  };

  return (
    <div className="stack">
      <div>
        <h1 className="page-title">Settings</h1>
        <p className="page-subtitle">Manage account profile, project configuration, and data retention</p>
      </div>

      {error && <ErrorBanner message={error} />}
      {message && <div className="banner-success">{message}</div>}

      <div className="grid-2">
        <div className="card">
          <h2 className="card-title" style={{ marginBottom: 12 }}>
            Account Profile
          </h2>
          <form className="stack" onSubmit={handleSaveProfile}>
            <div className="field">
              <label htmlFor="prof-email">Email</label>
              <input id="prof-email" className="input" disabled value={user?.email ?? ''} />
            </div>
            <div className="field">
              <label htmlFor="prof-name">Display Name</label>
              <input
                id="prof-name"
                className="input"
                required
                minLength={2}
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary">
              Save Profile
            </button>
          </form>
        </div>

        {activeProject && (
          <div className="card">
            <h2 className="card-title" style={{ marginBottom: 12 }}>
              Project & Data Retention ({activeProject.name})
            </h2>
            <form className="stack" onSubmit={handleSaveProject}>
              <div className="field">
                <label htmlFor="set-proj-name">Project Name</label>
                <input
                  id="set-proj-name"
                  className="input"
                  required
                  value={projName}
                  onChange={(e) => setProjName(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="set-proj-env">Environment</label>
                <input
                  id="set-proj-env"
                  className="input"
                  required
                  value={projEnv}
                  onChange={(e) => setProjEnv(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="set-proj-ret">Retention Period (days)</label>
                <input
                  id="set-proj-ret"
                  type="number"
                  min={1}
                  max={3650}
                  className="input"
                  value={retentionDays}
                  onChange={(e) => setRetentionDays(Number(e.target.value))}
                />
              </div>
              <div className="row">
                <button type="submit" className="btn btn-primary">
                  Save Project Settings
                </button>
                <button type="button" className="btn" onClick={handlePurgeNow}>
                  Run Retention Purge Now
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
