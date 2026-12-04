import React, { useEffect, useState } from 'react';
import { X, Check, Copy, Download, Upload, RotateCcw } from 'lucide-react';
import type { SyncConfig, TripState } from '../types/trip';
import { buildInviteUrl } from '../lib/sync';

interface SyncModalProps {
  open: boolean;
  onClose: () => void;
  syncConfig: SyncConfig;
  backendLabel: string;
  trip: TripState;
  onSaveConfig: (cfg: SyncConfig) => void;
  onImportTrip: (trip: TripState) => void;
  onResetTrip: () => void;
}

export const SyncModal: React.FC<SyncModalProps> = ({
  open,
  onClose,
  syncConfig,
  backendLabel,
  trip,
  onSaveConfig,
  onImportTrip,
  onResetTrip,
}) => {
  const [mode, setMode] = useState<SyncConfig['mode']>(syncConfig.mode);
  const [upstashUrl, setUpstashUrl] = useState(syncConfig.upstashUrl || '');
  const [upstashToken, setUpstashToken] = useState(syncConfig.upstashToken || '');
  const [upstashKey, setUpstashKey] = useState(
    syncConfig.upstashKey || 'sapporo_2027_trip_state_v1',
  );
  const [copiedInvite, setCopiedInvite] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);
  const [importText, setImportText] = useState('');
  const [importError, setImportError] = useState('');

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveConfig({
      mode,
      upstashUrl: upstashUrl.trim(),
      upstashToken: upstashToken.trim(),
      upstashKey: upstashKey.trim() || 'sapporo_2027_trip_state_v1',
    });
    onClose();
  };

  const handleCopyInvite = async () => {
    const url = buildInviteUrl({
      mode: 'upstash',
      upstashUrl: upstashUrl.trim(),
      upstashToken: upstashToken.trim(),
      upstashKey: upstashKey.trim() || 'sapporo_2027_trip_state_v1',
    });
    await navigator.clipboard.writeText(url);
    setCopiedInvite(true);
    setTimeout(() => setCopiedInvite(false), 2200);
  };

  const handleDownloadBackup = () => {
    const blob = new Blob([JSON.stringify(trip, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sapporo-2027-trip-v${trip.version}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopySnapshot = async () => {
    await navigator.clipboard.writeText(JSON.stringify(trip));
    setCopiedJson(true);
    setTimeout(() => setCopiedJson(false), 2000);
  };

  const handleImport = () => {
    try {
      const parsed = JSON.parse(importText) as TripState;
      if (!parsed.days || !Array.isArray(parsed.days) || !parsed.travelers) {
        setImportError('这段数据不是有效的北国纪行备份格式。');
        return;
      }
      setImportError('');
      onImportTrip({ ...parsed, version: Math.max(trip.version + 1, (parsed.version || 1) + 1) });
      setImportText('');
      onClose();
    } catch {
      setImportError('JSON 格式解析失败，请确认已完整复制备份内容。');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sync-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#101418]/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="alpine-scroll max-h-[90vh] w-full max-w-[540px] overflow-y-auto bg-[#FCFCFA] p-6 pb-[max(1.75rem,env(safe-area-inset-bottom))] sm:p-9"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-[#E2E4DF] pb-4">
          <div>
            <h2
              id="sync-modal-title"
              className="font-editorial text-[24px] font-normal tracking-[0.04em] text-[#171A1D]"
            >
              双人同步与离线备份
            </h2>
            <p className="mt-1 text-[12.5px] text-[#616A70]">
              当前通道：{backendLabel} · 版本 v{trip.version}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center text-[#525A60] active:scale-90 hover:text-[#171A1D]"
            aria-label="关闭"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="mt-6 space-y-5">
          <div className="flex gap-8 border-b border-[#E9EBE6] pb-3 text-[13px] tracking-[0.06em]">
            <button
              type="button"
              onClick={() => setMode('api')}
              className={`pb-1 transition-colors ${
                mode === 'api'
                  ? 'border-b border-[#171A1D] font-medium text-[#171A1D]'
                  : 'text-[#616A70] hover:text-[#171A1D]'
              }`}
            >
              默认服务同步
            </button>
            <button
              type="button"
              onClick={() => setMode('upstash')}
              className={`pb-1 transition-colors ${
                mode === 'upstash'
                  ? 'border-b border-[#171A1D] font-medium text-[#171A1D]'
                  : 'text-[#616A70] hover:text-[#171A1D]'
              }`}
            >
              自定义 Upstash 房间
            </button>
          </div>

          {mode === 'api' ? (
            <p className="text-[13px] leading-[1.8] text-[#4C5459]">
              自动连接内置 `/api/trip` 接口（本地局域网或 Vercel 关联 Upstash Redis 即开即用）。
            </p>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="block text-[11.5px] tracking-[0.08em] text-[#616A70]">
                  Upstash REST URL
                </label>
                <input
                  type="url"
                  value={upstashUrl}
                  onChange={(e) => setUpstashUrl(e.target.value)}
                  placeholder="https://xxxx.upstash.io"
                  className="folio-input mt-1 w-full py-1.5 text-[13.5px]"
                />
              </div>
              <div>
                <label className="block text-[11.5px] tracking-[0.08em] text-[#616A70]">
                  Upstash REST Token
                </label>
                <input
                  type="password"
                  value={upstashToken}
                  onChange={(e) => setUpstashToken(e.target.value)}
                  placeholder="粘贴 Upstash 控制台的 REST Token"
                  className="folio-input mt-1 w-full py-1.5 text-[13.5px]"
                />
              </div>
              <div>
                <label className="block text-[11.5px] tracking-[0.08em] text-[#616A70]">
                  房间 Key
                </label>
                <input
                  type="text"
                  value={upstashKey}
                  onChange={(e) => setUpstashKey(e.target.value)}
                  className="folio-input mt-1 w-full py-1.5 text-[13.5px]"
                />
              </div>
              {upstashUrl && upstashToken && (
                <button
                  type="button"
                  onClick={handleCopyInvite}
                  className="link-editorial inline-flex items-center gap-1.5 text-[12.5px]"
                >
                  {copiedInvite ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copiedInvite ? '已复制双人绑定链接' : '复制双人绑定链接发给另一半'}
                </button>
              )}
            </div>
          )}

          <div className="flex items-center justify-end gap-6 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="text-[12.5px] text-[#616A70] hover:text-[#171A1D]"
            >
              取消
            </button>
            <button
              type="submit"
              className="btn-ink px-5 py-2 text-[12.5px] tracking-[0.1em]"
            >
              保存同步方式
            </button>
          </div>
        </form>

        <div className="mt-8 border-t border-[#E2E4DF] pt-6">
          <div className="font-editorial text-[17px] text-[#171A1D]">离线快照备份与互传</div>
          <p className="mt-1 text-[12.5px] text-[#616A70]">
            飞行无网模式下也可导出 JSON 备份，或粘贴对方发来的行程快照。
          </p>
          <div className="mt-4 flex flex-wrap gap-6 text-[12.5px]">
            <button
              type="button"
              onClick={handleDownloadBackup}
              className="link-editorial inline-flex items-center gap-1.5"
            >
              <Download className="h-3.5 w-3.5" />
              下载 JSON 备份
            </button>
            <button
              type="button"
              onClick={handleCopySnapshot}
              className="link-editorial inline-flex items-center gap-1.5"
            >
              {copiedJson ? (
                <Check className="h-3.5 w-3.5 text-[#2B5C4D]" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              {copiedJson ? '已复制行程 JSON' : '复制当前行程码'}
            </button>
          </div>

          <div className="mt-5">
            <textarea
              rows={2}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder="粘贴对方发来的行程 JSON 快照，点击下方导入"
              className="folio-input w-full resize-none py-2 text-[12.5px]"
            />
            {importError && <p className="mt-1 text-[12px] text-[#B4342B]">{importError}</p>}
            <div className="mt-4 flex items-center justify-between text-[12.5px]">
              <button
                type="button"
                onClick={handleImport}
                disabled={!importText.trim()}
                className="link-editorial inline-flex items-center gap-1.5 disabled:opacity-35"
              >
                <Upload className="h-3.5 w-3.5" />
                导入快照
              </button>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm('确定恢复为初始模板吗？（会保留 4 程航班和 16 个精选候选）')) {
                    onResetTrip();
                    onClose();
                  }
                }}
                className="inline-flex items-center gap-1 text-[#616A70] hover:text-[#B4342B]"
              >
                <RotateCcw className="h-3 w-3" />
                恢复初始数据
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
