import type { SyncConfig, TripState } from '../types/trip';

const STORAGE_STATE_KEY = 'sapporo_2027_trip_state_cache_v1';
const STORAGE_SYNC_CFG_KEY = 'sapporo_2027_sync_config_v1';
const DEFAULT_UPSTASH_KEY = 'sapporo_2027_trip_state_v1';

export interface RemoteResult {
  ok: boolean;
  configured: boolean;
  backend: 'local-file' | 'node-file' | 'upstash-kv' | 'upstash-direct' | 'unconfigured' | 'offline';
  data: TripState | null;
  error?: string;
}

export function loadLocalCache(): TripState | null {
  try {
    const raw = localStorage.getItem(STORAGE_STATE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as TripState;
  } catch {
    return null;
  }
}

export function saveLocalCache(state: TripState): void {
  try {
    localStorage.setItem(STORAGE_STATE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

export function loadSyncConfig(): SyncConfig {
  try {
    const raw = localStorage.getItem(STORAGE_SYNC_CFG_KEY);
    if (raw) {
      return JSON.parse(raw) as SyncConfig;
    }
  } catch {
    // ignore
  }
  return { mode: 'api' };
}

export function saveSyncConfig(cfg: SyncConfig): void {
  try {
    localStorage.setItem(STORAGE_SYNC_CFG_KEY, JSON.stringify(cfg));
  } catch {
    // ignore
  }
}

/**
 * Checks URL hash for #sync=<base64-json> so Partner B can open one invite link
 * and immediately connect to the same cloud room.
 */
export function absorbInviteHash(): SyncConfig | null {
  if (typeof window === 'undefined') return null;
  const hash = window.location.hash;
  if (!hash.startsWith('#sync=')) return null;
  try {
    const encoded = hash.slice('#sync='.length);
    const json = decodeURIComponent(escape(atob(encoded)));
    const parsed = JSON.parse(json) as SyncConfig;
    if (parsed.mode === 'upstash' && parsed.upstashUrl && parsed.upstashToken) {
      saveSyncConfig(parsed);
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
      return parsed;
    }
  } catch {
    // ignore malformed hash
  }
  return null;
}

export function buildInviteUrl(cfg: SyncConfig): string {
  const payload = btoa(unescape(encodeURIComponent(JSON.stringify(cfg))));
  return `${window.location.origin}${window.location.pathname}#sync=${payload}`;
}

async function fetchDirectUpstash(cfg: SyncConfig): Promise<RemoteResult> {
  const url = (cfg.upstashUrl || '').replace(/\/$/, '');
  const token = cfg.upstashToken || '';
  const key = cfg.upstashKey || DEFAULT_UPSTASH_KEY;
  if (!url || !token) {
    return { ok: false, configured: false, backend: 'unconfigured', data: null, error: '未填完整云端凭证' };
  }
  try {
    const resp = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(['GET', key]),
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const json = (await resp.json()) as { result: string | null };
    const data = json.result ? (JSON.parse(json.result) as TripState) : null;
    return { ok: true, configured: true, backend: 'upstash-direct', data };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      backend: 'offline',
      data: null,
      error: err instanceof Error ? err.message : '连接失败',
    };
  }
}

async function pushDirectUpstash(cfg: SyncConfig, state: TripState): Promise<RemoteResult> {
  const url = (cfg.upstashUrl || '').replace(/\/$/, '');
  const token = cfg.upstashToken || '';
  const key = cfg.upstashKey || DEFAULT_UPSTASH_KEY;
  if (!url || !token) {
    return { ok: false, configured: false, backend: 'unconfigured', data: null };
  }
  try {
    const saved: TripState = {
      ...state,
      version: state.version + 1,
      updatedAt: new Date().toISOString(),
    };
    const resp = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(['SET', key, JSON.stringify(saved)]),
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    return { ok: true, configured: true, backend: 'upstash-direct', data: saved };
  } catch (err) {
    return {
      ok: false,
      configured: true,
      backend: 'offline',
      data: null,
      error: err instanceof Error ? err.message : '保存失败',
    };
  }
}

export async function pullTripState(cfg: SyncConfig): Promise<RemoteResult> {
  if (cfg.mode === 'local') {
    return { ok: true, configured: false, backend: 'unconfigured', data: null };
  }
  if (cfg.mode === 'upstash') {
    return fetchDirectUpstash(cfg);
  }
  try {
    const resp = await fetch('/api/trip', {
      method: 'GET',
      cache: 'no-store',
    });
    if (resp.status === 404 || resp.status === 405) {
      return { ok: true, configured: false, backend: 'unconfigured', data: null };
    }
    if (!resp.ok) {
      return { ok: false, configured: false, backend: 'offline', data: null, error: `HTTP ${resp.status}` };
    }
    const contentType = resp.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return { ok: true, configured: false, backend: 'unconfigured', data: null };
    }
    const json = (await resp.json()) as RemoteResult;
    return json;
  } catch {
    return { ok: false, configured: false, backend: 'offline', data: null, error: '离线模式' };
  }
}

export async function pushTripState(cfg: SyncConfig, state: TripState): Promise<RemoteResult> {
  if (cfg.mode === 'local') {
    return { ok: true, configured: false, backend: 'unconfigured', data: state };
  }
  if (cfg.mode === 'upstash') {
    return pushDirectUpstash(cfg, state);
  }
  try {
    const resp = await fetch('/api/trip', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: state }),
    });
    if (resp.status === 404 || resp.status === 405) {
      return { ok: true, configured: false, backend: 'unconfigured', data: state };
    }
    if (!resp.ok) {
      return { ok: false, configured: false, backend: 'offline', data: null, error: `HTTP ${resp.status}` };
    }
    return (await resp.json()) as RemoteResult;
  } catch {
    return { ok: false, configured: false, backend: 'offline', data: null, error: '同步中断' };
  }
}
