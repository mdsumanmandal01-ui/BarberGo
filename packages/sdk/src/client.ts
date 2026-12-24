import { buildCrashPayload } from './capture-crash.js';
import { buildLogPayload } from './capture-log.js';
import { buildLoginEventPayload } from './capture-login-event.js';
import { sendEvent, type TransportOptions } from './transport.js';
import type {
  BarberGoClientConfig,
  CaptureCrashInput,
  CaptureLoginEventInput,
  CaptureLogInput,
  TransportResult,
} from './types.js';

export class BarberGoClient {
  private readonly environment: string;
  private readonly release?: string;
  private readonly service?: string;
  private readonly transport: TransportOptions;
  private readonly onError?: (error: Error) => void;

  constructor(config: BarberGoClientConfig) {
    if (!config.endpoint) {
      throw new Error('BarberGoClient requires an endpoint URL');
    }
    if (!config.apiKey) {
      throw new Error('BarberGoClient requires a project apiKey');
    }

    this.environment = config.environment ?? 'production';
    this.release = config.release;
    this.service = config.service;
    this.onError = config.onError;

    this.transport = {
      endpoint: config.endpoint,
      apiKey: config.apiKey,
      timeoutMs: config.timeoutMs ?? 5000,
      maxRetries: config.maxRetries ?? 2,
      retryBaseDelayMs: config.retryBaseDelayMs ?? 250,
      fetchImpl: config.fetchImpl ?? globalThis.fetch.bind(globalThis),
    };
  }

  async captureCrash(input: CaptureCrashInput | Error): Promise<TransportResult> {
    try {
      const payload = buildCrashPayload(input, {
        environment: this.environment,
        release: this.release,
      });
      return await sendEvent(this.transport, '/api/v1/ingest/crashes', payload);
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      this.onError?.(error);
      return { ok: false, status: 0, attempts: 0, error: error.message };
    }
  }

  async captureLog(input: CaptureLogInput): Promise<TransportResult> {
    try {
      const payload = buildLogPayload(input, {
        environment: this.environment,
        service: this.service,
      });
      return await sendEvent(this.transport, '/api/v1/ingest/logs', payload);
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      this.onError?.(error);
      return { ok: false, status: 0, attempts: 0, error: error.message };
    }
  }

  async captureLoginEvent(input: CaptureLoginEventInput): Promise<TransportResult> {
    try {
      const payload = buildLoginEventPayload(input, {
        environment: this.environment,
      });
      return await sendEvent(this.transport, '/api/v1/ingest/login-events', payload);
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      this.onError?.(error);
      return { ok: false, status: 0, attempts: 0, error: error.message };
    }
  }
}

export function createBarberGoClient(config: BarberGoClientConfig): BarberGoClient {
  return new BarberGoClient(config);
}
