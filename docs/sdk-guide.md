# BarberGo TypeScript SDK Guide

## Installation

```bash
npm install @barbergo/sdk
```

## Quick Start

```ts
import { createBarberGoClient } from '@barbergo/sdk';

const barbergo = createBarberGoClient({
  endpoint: 'https://api.barbergo.example.com',
  apiKey: process.env.BARBERGO_API_KEY!,
  environment: 'production',
  release: '2.4.1',
  service: 'checkout-api',
  timeoutMs: 5000,
  maxRetries: 2,
});

// 1. Capture an exception or crash
try {
  throw new Error('Payment gateway timeout');
} catch (err) {
  await barbergo.captureCrash(err);
}

// 2. Capture structured application logs
await barbergo.captureLog({
  level: 'warn',
  message: 'High retry rate on inventory service',
  traceId: 'req-98412',
  context: { retryCount: 3 },
});

// 3. Capture login audit events (NEVER include passwords, OTPs, or tokens)
await barbergo.captureLoginEvent({
  outcome: 'failure',
  actorIdentifier: 'user@example.com',
  authMethod: 'password',
  ipAddress: '203.0.113.10',
  failureReason: 'invalid_credentials',
});
```

## Platform Limitations

- `@barbergo/sdk` is a JavaScript/TypeScript SDK for Node.js and browser/web runtimes.
- **Native mobile crashes**: A JavaScript SDK does **not** automatically capture native Android (Java/Kotlin/NDK) or iOS (Swift/Objective-C) crashes. To monitor native crashes, forward crash reports from your native crash handler to `/api/v1/ingest/crashes` using your project API key.
- **Sensitive data**: The SDK automatically redacts common secret keys (`password`, `token`, `secret`, `apiKey`, `otp`, `cookie`, `authorization`) before transmission, but applications should still avoid passing PII or raw credentials into `context` or `message`.
