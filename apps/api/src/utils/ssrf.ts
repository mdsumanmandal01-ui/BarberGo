import dns from 'node:dns/promises';
import http from 'node:http';
import https from 'node:https';
import net from 'node:net';

const BLOCKED_HOSTNAMES = new Set([
  'localhost',
  'localhost.localdomain',
  'metadata.google.internal',
  'metadata',
]);

export interface ResolvedWebhookTarget {
  url: URL;
  pinnedIp: string;
  family: 4 | 6;
}

export type DnsLookupFn = (
  hostname: string,
) => Promise<Array<{ address: string; family?: number }>>;

function ipv4ToInt(ip: string): number {
  const parts = ip.split('.').map(Number);
  return (
    (((parts[0] ?? 0) << 24) >>> 0) +
    (((parts[1] ?? 0) << 16) >>> 0) +
    (((parts[2] ?? 0) << 8) >>> 0) +
    (parts[3] ?? 0)
  );
}

function inCidr4(ip: string, base: string, maskBits: number): boolean {
  const ipInt = ipv4ToInt(ip);
  const baseInt = ipv4ToInt(base);
  const mask = maskBits === 0 ? 0 : (~0 << (32 - maskBits)) >>> 0;
  return (ipInt & mask) === (baseInt & mask);
}

export function isPrivateOrReservedIp(rawIp: string): boolean {
  const ip = rawIp.split('%')[0]!.toLowerCase();

  if (net.isIPv4(ip)) {
    return (
      inCidr4(ip, '0.0.0.0', 8) || // Current network
      inCidr4(ip, '10.0.0.0', 8) || // RFC1918 private
      inCidr4(ip, '100.64.0.0', 10) || // CGNAT
      inCidr4(ip, '127.0.0.0', 8) || // Loopback
      inCidr4(ip, '169.254.0.0', 16) || // Link-local / Cloud metadata
      inCidr4(ip, '172.16.0.0', 12) || // RFC1918 private
      inCidr4(ip, '192.0.0.0', 24) || // IETF protocol assignments
      inCidr4(ip, '192.0.2.0', 24) || // TEST-NET-1
      inCidr4(ip, '192.168.0.0', 16) || // RFC1918 private
      inCidr4(ip, '198.18.0.0', 15) || // Benchmarking
      inCidr4(ip, '198.51.100.0', 24) || // TEST-NET-2
      inCidr4(ip, '203.0.113.0', 24) || // TEST-NET-3
      inCidr4(ip, '224.0.0.0', 4) || // Multicast
      inCidr4(ip, '240.0.0.0', 4) // Reserved / Broadcast
    );
  }

  if (net.isIPv6(ip)) {
    if (ip === '::' || ip === '::1') return true;

    // IPv4-mapped IPv6 (::ffff:127.0.0.1 or normalized ::ffff:7f00:1)
    if (ip.startsWith('::ffff:')) {
      const mapped = ip.slice('::ffff:'.length);
      if (net.isIPv4(mapped)) {
        return isPrivateOrReservedIp(mapped);
      }
      const hexParts = mapped.split(':');
      if (hexParts.length === 2) {
        const hi = parseInt(hexParts[0]!, 16);
        const lo = parseInt(hexParts[1]!, 16);
        if (!Number.isNaN(hi) && !Number.isNaN(lo) && hi <= 0xffff && lo <= 0xffff) {
          const ipv4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
          return isPrivateOrReservedIp(ipv4);
        }
      }
      return true;
    }

    // NAT64 (64:ff9b::/96), Documentation (2001:db8::/32), ULA (fc00::/7), Link-local (fe80::/10), Multicast (ff00::/8)
    if (
      ip.startsWith('64:ff9b:') ||
      ip.startsWith('2001:db8:') ||
      ip.startsWith('fc') ||
      ip.startsWith('fd') ||
      ip.startsWith('fe8') ||
      ip.startsWith('fe9') ||
      ip.startsWith('fea') ||
      ip.startsWith('feb') ||
      ip.startsWith('ff')
    ) {
      return true;
    }
    return false;
  }

  return true;
}

const defaultLookup: DnsLookupFn = (hostname) => dns.lookup(hostname, { all: true });

export async function assertSafeWebhookUrl(
  rawUrl: string,
  lookupFn: DnsLookupFn = defaultLookup,
): Promise<URL> {
  const resolved = await resolveAndValidateWebhookUrl(rawUrl, lookupFn);
  return resolved.url;
}

export async function resolveAndValidateWebhookUrl(
  rawUrl: string,
  lookupFn: DnsLookupFn = defaultLookup,
): Promise<ResolvedWebhookTarget> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error('Invalid webhook URL');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error(`Unsupported webhook protocol: ${parsed.protocol}`);
  }

  if (parsed.username || parsed.password) {
    throw new Error('Webhook URL must not contain embedded credentials');
  }

  const hostname = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (
    !hostname ||
    BLOCKED_HOSTNAMES.has(hostname) ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname.endsWith('.localhost')
  ) {
    throw new Error('Webhook target hostname is not allowed');
  }

  const ipVersion = net.isIP(hostname);
  if (ipVersion === 4 || ipVersion === 6) {
    if (isPrivateOrReservedIp(hostname)) {
      throw new Error('Webhook target IP address is private or reserved');
    }
    return { url: parsed, pinnedIp: hostname, family: ipVersion };
  }

  const records = await lookupFn(hostname);
  if (records.length === 0) {
    throw new Error('Webhook hostname did not resolve to any IP address');
  }

  for (const record of records) {
    if (isPrivateOrReservedIp(record.address)) {
      throw new Error('Webhook hostname resolves to a private or reserved IP address');
    }
  }

  const first = records[0]!;
  const detectedFamily = net.isIP(first.address);
  if (detectedFamily !== 4 && detectedFamily !== 6) {
    throw new Error('Webhook hostname resolved to an invalid IP address');
  }

  return {
    url: parsed,
    pinnedIp: first.address,
    family: detectedFamily,
  };
}

export async function postPinnedJson(
  rawUrl: string,
  body: unknown,
  options: { timeoutMs?: number; lookupFn?: DnsLookupFn } = {},
): Promise<{ statusCode: number }> {
  const timeoutMs = options.timeoutMs ?? 5000;
  const { url, pinnedIp, family } = await resolveAndValidateWebhookUrl(
    rawUrl,
    options.lookupFn,
  );

  const payload = JSON.stringify(body);
  const transport = url.protocol === 'https:' ? https : http;
  const port = url.port
    ? Number(url.port)
    : url.protocol === 'https:'
      ? 443
      : 80;

  return new Promise((resolve, reject) => {
    const req = transport.request(
      {
        hostname: url.hostname,
        port,
        path: `${url.pathname}${url.search}`,
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Content-Length': Buffer.byteLength(payload),
        },
        // Pin the already-validated IP so no second DNS lookup (TOCTOU/rebinding) can occur,
        // while preserving url.hostname for TLS SNI and certificate verification.
        lookup: ((_hostname: string, opts: unknown, cb?: unknown) => {
          const callback = (typeof opts === 'function' ? opts : cb) as (
            err: NodeJS.ErrnoException | null,
            address: string | Array<{ address: string; family: number }>,
            family?: number,
          ) => void;
          if (typeof opts === 'object' && opts !== null && (opts as { all?: boolean }).all) {
            callback(null, [{ address: pinnedIp, family }]);
          } else {
            callback(null, pinnedIp, family);
          }
        }) as any,
        timeout: timeoutMs,
      },
      (res) => {
        const statusCode = res.statusCode ?? 0;
        res.resume();
        if (statusCode >= 300 && statusCode < 400) {
          reject(new Error(`Alert webhook redirect (${statusCode}) is not allowed`));
          return;
        }
        if (statusCode < 200 || statusCode >= 300) {
          reject(new Error(`Alert webhook responded with HTTP ${statusCode}`));
          return;
        }
        resolve({ statusCode });
      },
    );

    req.on('timeout', () => {
      req.destroy(new Error(`Alert webhook timed out after ${timeoutMs}ms`));
    });
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}
