export interface User {
  id: string;
  email: string;
  name: string;
  accountId: string;
  accountName: string;
  createdAt: string;
}

export interface Project {
  id: string;
  name: string;
  slug: string;
  environment: string;
  retentionDays: number;
  role: string;
  createdAt: string;
  updatedAt: string;
}

export interface ApiKeyItem {
  id: string;
  name: string;
  keyPrefix: string;
  lastUsedAt: string | null;
  expiresAt: string | null;
  revokedAt: string | null;
  createdAt: string;
}

export interface CrashReportItem {
  id: string;
  projectId: string;
  errorType: string;
  message: string;
  stackTrace: string | null;
  severity: string;
  status: string;
  release: string | null;
  environment: string;
  platform: string | null;
  runtime: string | null;
  fingerprint: string;
  occurrenceCount: number;
  context: Record<string, unknown>;
  occurredAt: string;
  lastSeenAt: string;
}

export interface ApplicationLogItem {
  id: string;
  projectId: string;
  level: string;
  message: string;
  service: string | null;
  environment: string;
  traceId: string | null;
  requestId: string | null;
  context: Record<string, unknown>;
  timestamp: string;
}

export interface LoginAuditEventItem {
  id: string;
  projectId: string;
  outcome: string;
  actorIdentifier: string;
  authMethod: string;
  ipAddress: string | null;
  userAgent: string | null;
  country: string | null;
  failureReason: string | null;
  environment: string;
  metadata: Record<string, unknown>;
  occurredAt: string;
}

export interface ProjectMemberItem {
  id: string;
  userId: string;
  email: string;
  name: string;
  role: string;
  createdAt: string;
}

export interface AlertRuleItem {
  id: string;
  projectId: string;
  name: string;
  eventType: string;
  thresholdCount: number;
  windowMinutes: number;
  channel: string;
  target: string;
  enabled: boolean;
  lastTriggeredAt: string | null;
  createdAt: string;
}

export interface ProjectOverview {
  summary: {
    openCrashes: number;
    fatalCrashes: number;
    totalLogs24h: number;
    errorLogs24h: number;
    loginSuccess24h: number;
    loginFailure24h: number;
  };
  recentCrashes: CrashReportItem[];
  recentLogins: LoginAuditEventItem[];
}
