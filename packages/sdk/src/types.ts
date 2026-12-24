import type {
  CrashIngestInput,
  LoginEventIngestInput,
  LogIngestInput,
} from '@barbergo/shared';

export interface BarberGoClientConfig {
  endpoint: string;
  apiKey: string;
  environment?: string;
  release?: string;
  service?: string;
  timeoutMs?: number;
  maxRetries?: number;
  retryBaseDelayMs?: number;
  fetchImpl?: typeof fetch;
  onError?: (error: Error) => void;
}

export interface TransportResult {
  ok: boolean;
  status: number;
  attempts: number;
  data?: unknown;
  error?: string;
}

export type CaptureCrashInput = Omit<CrashIngestInput, 'environment'> & {
  environment?: string;
};

export type CaptureLogInput = Omit<LogIngestInput, 'environment'> & {
  environment?: string;
};

export type CaptureLoginEventInput = Omit<LoginEventIngestInput, 'environment'> & {
  environment?: string;
};
