import type { IncomingMessage, ServerResponse } from 'node:http';

const REDIS_KEY = 'sapporo_2027_trip_state_v1';

interface ApiReq extends IncomingMessage {
  method?: string;
  body?: unknown;
}

interface ApiRes extends ServerResponse {
  status?: (code: number) => ApiRes;
  json?: (payload: unknown) => void;
}

function sendJson(res: ApiRes, statusCode: number, payload: unknown) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

async function readBody(req: ApiReq): Promise<any> {
  if (req.body && typeof req.body === 'object') return req.body;
  if (typeof req.body === 'string') return JSON.parse(req.body);
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf-8');
  return raw ? JSON.parse(raw) : {};
}

function getUpstashConfig() {
  const url =
    process.env.KV_REST_API_URL ||
    process.env.UPSTASH_REDIS_REST_URL ||
    '';
  const token =
    process.env.KV_REST_API_TOKEN ||
    process.env.UPSTASH_REDIS_REST_TOKEN ||
    '';
  if (url && token) {
    return { url: url.replace(/\/$/, ''), token };
  }
  return null;
}

async function upstashGet(url: string, token: string) {
  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(['GET', REDIS_KEY]),
  });
  if (!resp.ok) {
    throw new Error(`Upstash GET failed: ${resp.status}`);
  }
  const json = (await resp.json()) as { result: string | null };
  if (!json.result) return null;
  return typeof json.result === 'string' ? JSON.parse(json.result) : json.result;
}

async function upstashSet(url: string, token: string, value: unknown) {
  const resp = await fetch(url, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(['SET', REDIS_KEY, JSON.stringify(value)]),
  });
  if (!resp.ok) {
    throw new Error(`Upstash SET failed: ${resp.status}`);
  }
}

export default async function handler(req: ApiReq, res: ApiRes) {
  const upstash = getUpstashConfig();

  if (!upstash) {
    // Gracefully report that cloud KV env vars are not attached yet
    // so the frontend can offer in-app Upstash/JSONBin sync or local mode without crashing.
    return sendJson(res, 200, {
      ok: true,
      backend: 'unconfigured',
      configured: false,
      data: null,
    });
  }

  try {
    if (req.method === 'GET') {
      const data = await upstashGet(upstash.url, upstash.token);
      return sendJson(res, 200, {
        ok: true,
        backend: 'upstash-kv',
        configured: true,
        data,
      });
    }

    if (req.method === 'PUT' || req.method === 'POST') {
      const body = await readBody(req);
      const incoming = body?.data ?? body;
      const existing = await upstashGet(upstash.url, upstash.token);
      const nextVersion = Math.max(
        (existing?.version ?? 0) + 1,
        (incoming?.version ?? 0) + 1,
      );
      const saved = {
        ...incoming,
        version: nextVersion,
        updatedAt: new Date().toISOString(),
      };
      await upstashSet(upstash.url, upstash.token, saved);
      return sendJson(res, 200, {
        ok: true,
        backend: 'upstash-kv',
        configured: true,
        data: saved,
      });
    }

    return sendJson(res, 405, { ok: false, error: 'Method not allowed' });
  } catch (err) {
    return sendJson(res, 500, {
      ok: false,
      error: err instanceof Error ? err.message : 'Sync server error',
    });
  }
}
