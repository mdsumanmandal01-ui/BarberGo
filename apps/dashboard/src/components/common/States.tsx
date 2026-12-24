import React from 'react';
import { Link } from 'react-router-dom';

export function LoadingState({ message = 'Loading diagnostics...' }: { message?: string }) {
  return (
    <div className="card" style={{ textAlign: 'center', padding: '36px 20px', color: 'var(--text-muted)' }}>
      {message}
    </div>
  );
}

export function ErrorBanner({ message }: { message: string }) {
  return (
    <div className="banner-error" role="alert">
      {message}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="card" style={{ textAlign: 'center', padding: '40px 20px' }}>
      <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 6 }}>{title}</div>
      <div style={{ color: 'var(--text-secondary)', fontSize: 13, marginBottom: action ? 16 : 0 }}>
        {description}
      </div>
      {action}
    </div>
  );
}

export function NoProjectState() {
  return (
    <EmptyState
      title="No project selected"
      description="Create a project first to ingest crashes, logs, and login audit events."
      action={
        <Link to="/projects" className="btn btn-primary">
          Go to Projects
        </Link>
      }
    />
  );
}
