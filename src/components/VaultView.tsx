import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Copy, Check, ExternalLink, Edit3, Trash2, X } from 'lucide-react';
import type {
  FlightDetails,
  ReservationItem,
  ReservationStatus,
  ReservationType,
  TripState,
} from '../types/trip';
import { FlightTicketCard } from './FlightTicketCard';
import { buildGoogleMapsUrl } from '../data/initialTrip';

interface VaultViewProps {
  trip: TripState;
  onUpdateFlightMeta: (dayId: string, itemId: string, patch: Partial<FlightDetails>) => void;
  onSaveReservation: (
    item: Omit<ReservationItem, 'id' | 'addedBy'>,
    existingId?: string,
  ) => void;
  onDeleteReservation: (id: string) => void;
  onCycleReservationStatus: (id: string) => void;
}

const TYPE_LABEL: Record<ReservationType, string> = {
  hotel: '酒店住宿',
  dining: '餐厅预约',
  transport: '交通车票',
  ticket: '门票体验',
};

const STATUS_META: Record<ReservationStatus, { label: string; colorClass: string }> = {
  confirmed: { label: '已预订', colorClass: 'text-[#2B5C4D]' },
  ticketed: { label: '已出票', colorClass: 'text-[#2B5972]' },
  pending: { label: '待确认', colorClass: 'text-[#B4342B]' },
};

export const VaultView: React.FC<VaultViewProps> = ({
  trip,
  onUpdateFlightMeta,
  onSaveReservation,
  onDeleteReservation,
  onCycleReservationStatus,
}) => {
  const [filterType, setFilterType] = useState<'all' | ReservationType>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ReservationItem | null>(null);

  const [type, setType] = useState<ReservationType>('hotel');
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [dateRange, setDateRange] = useState('');
  const [timeInfo, setTimeInfo] = useState('');
  const [address, setAddress] = useState('');
  const [confirmationCode, setConfirmationCode] = useState('');
  const [status, setStatus] = useState<ReservationStatus>('confirmed');
  const [mapUrl, setMapUrl] = useState('');
  const [linkUrl, setLinkUrl] = useState('');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!modalOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [modalOpen]);

  const flightEntries = useMemo(() => {
    const list: { dayId: string; itemId: string; flight: FlightDetails; notes?: string }[] = [];
    trip.days.forEach((day) => {
      day.items.forEach((item) => {
        if (item.kind === 'flight' && item.flight) {
          list.push({
            dayId: day.id,
            itemId: item.id,
            flight: item.flight,
            notes: item.notes,
          });
        }
      });
    });
    return list;
  }, [trip.days]);

  const visibleReservations = useMemo(() => {
    if (filterType === 'all') return trip.reservations;
    return trip.reservations.filter((r) => r.type === filterType);
  }, [trip.reservations, filterType]);

  const openModal = (item?: ReservationItem) => {
    if (item) {
      setEditing(item);
      setType(item.type);
      setTitle(item.title);
      setSubtitle(item.subtitle || '');
      setDateRange(item.dateRange);
      setTimeInfo(item.timeInfo || '');
      setAddress(item.address || '');
      setConfirmationCode(item.confirmationCode || '');
      setStatus(item.status);
      setMapUrl(item.mapUrl || '');
      setLinkUrl(item.linkUrl || '');
      setNotes(item.notes || '');
    } else {
      setEditing(null);
      setType('hotel');
      setTitle('');
      setSubtitle('');
      setDateRange('12/30 — 01/03');
      setTimeInfo('');
      setAddress('');
      setConfirmationCode('');
      setStatus('confirmed');
      setMapUrl('');
      setLinkUrl('');
      setNotes('');
    }
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const resolvedMap =
      mapUrl.trim() || (address.trim() ? buildGoogleMapsUrl(`${address.trim()} Hokkaido`) : '');
    onSaveReservation(
      {
        type,
        title: title.trim(),
        subtitle: subtitle.trim() || undefined,
        dateRange: dateRange.trim() || '行程期间',
        timeInfo: timeInfo.trim() || undefined,
        address: address.trim() || undefined,
        confirmationCode: confirmationCode.trim() || undefined,
        status,
        mapUrl: resolvedMap || undefined,
        linkUrl: linkUrl.trim() || undefined,
        notes: notes.trim() || undefined,
      },
      editing?.id,
    );
    setModalOpen(false);
  };

  const handleCopyCode = async (id: string, code: string) => {
    await navigator.clipboard.writeText(code);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 1800);
  };

  return (
    <div className="mx-auto max-w-[1040px] px-4 pt-8 sm:px-10 sm:pt-14">
      {/* Structured Header */}
      <header>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-editorial text-[32px] leading-tight font-normal tracking-[0.06em] text-[#171A1D] sm:text-[42px]">
              住行与预约凭证
            </h1>
            <p className="mt-2 text-[13px] leading-relaxed text-[#616A70]">
              集中收纳酒店订单、确认码、交通车票与四段国泰联程航班。
            </p>
          </div>
          <button
            type="button"
            onClick={() => openModal()}
            className="btn-ink inline-flex items-center gap-1.5 rounded-[8px] px-4 py-2 text-[12.5px] tracking-[0.08em]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>添加预约凭证</span>
          </button>
        </div>

        <div className="no-scrollbar mt-6 flex flex-nowrap items-center gap-x-5 overflow-x-auto border-b border-[#D8DBD4] pr-5 pb-1 text-[12.5px] tracking-[0.06em] [mask-image:linear-gradient(to_right,black_88%,transparent)] sm:flex-wrap sm:gap-x-6 sm:overflow-visible sm:pr-0 sm:[mask-image:none]">
          {(
            [
              { key: 'all', label: `全部 (${trip.reservations.length})` },
              { key: 'hotel', label: '酒店住宿' },
              { key: 'transport', label: '交通车票' },
              { key: 'dining', label: '餐厅预约' },
              { key: 'ticket', label: '门票体验' },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setFilterType(item.key)}
              className={`inline-flex min-h-[38px] shrink-0 items-center pb-1 transition-colors ${
                filterType === item.key
                  ? 'border-b-[1.5px] border-[#171A1D] font-medium text-[#171A1D]'
                  : 'text-[#616A70] hover:text-[#171A1D]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {/* Crisp Bounded Snow-Paper Reservation Voucher Cards */}
      <section className="mt-6 space-y-4">
        {visibleReservations.length === 0 ? (
          <div className="rounded-[14px] border border-[#D8DBD4] bg-[#FFFFFF] px-6 py-14 text-center text-[13.5px] text-[#616A70] shadow-[0_1px_2px_rgba(23,26,29,0.04)]">
            当前分类下暂无预约凭证，点击右上角「添加预约凭证」录入酒店或餐厅订单。
          </div>
        ) : (
          visibleReservations.map((res) => {
            const statusMeta = STATUS_META[res.status];
            return (
              <article
                key={res.id}
                className="overflow-hidden rounded-[14px] border border-[#D8DBD4] bg-[#FFFFFF] shadow-[0_1px_2px_rgba(23,26,29,0.04)]"
              >
                {/* Header Strip */}
                <div className="flex items-center justify-between gap-2 border-b border-[#ECEEE9] bg-[#F7F8F5] px-4 py-2 sm:px-5">
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[12px]">
                    <span className="text-[#525A60]">{TYPE_LABEL[res.type]}</span>
                    <button
                      type="button"
                      onClick={() => onCycleReservationStatus(res.id)}
                      title="点击切换状态（待确认 / 已预订 / 已出票）"
                      className={`font-medium hover:underline ${statusMeta.colorClass}`}
                    >
                      {statusMeta.label}
                    </button>
                    <span className="font-numeral text-[15px] text-[#171A1D]">
                      {res.dateRange}
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-0.5 text-[#525A60]">
                    <button
                      type="button"
                      onClick={() => openModal(res)}
                      aria-label="编辑凭证"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-[6px] active:scale-90 hover:bg-[#ECEEE8] hover:text-[#171A1D]"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteReservation(res.id)}
                      aria-label="删除凭证"
                      className="inline-flex h-9 w-9 items-center justify-center rounded-[6px] active:scale-90 hover:bg-[#FCF4F2] hover:text-[#B4342B]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>

                {/* Body */}
                <div className="px-4 py-4 sm:px-5">
                  <h2 className="font-editorial text-[20px] leading-snug font-normal tracking-[0.02em] text-[#171A1D] sm:text-[22px]">
                    {res.title}
                  </h2>
                  {(res.subtitle || res.timeInfo) && (
                    <p className="mt-1 text-[12.5px] text-[#616A70]">
                      {[res.subtitle, res.timeInfo].filter(Boolean).join(' · ')}
                    </p>
                  )}

                  {res.confirmationCode && (
                    <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 rounded-[8px] bg-[#F7F8F5] px-3.5 py-2.5">
                      <div className="flex items-baseline gap-3">
                        <span className="text-[11.5px] tracking-[0.06em] text-[#616A70]">
                          确认码
                        </span>
                        <span className="font-numeral text-[22px] tracking-[0.06em] text-[#171A1D]">
                          {res.confirmationCode}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleCopyCode(res.id, res.confirmationCode!)}
                        className="inline-flex min-h-[34px] items-center gap-1.5 text-[12px] font-medium text-[#2B5972] hover:underline"
                      >
                        {copiedId === res.id ? (
                          <>
                            <Check className="h-3.5 w-3.5 text-[#2B5C4D]" />
                            已复制
                          </>
                        ) : (
                          <>
                            <Copy className="h-3.5 w-3.5" />
                            复制
                          </>
                        )}
                      </button>
                    </div>
                  )}

                  {res.address && (
                    <p className="mt-3 text-[13px] text-[#4C5459]">
                      <span className="mr-2 text-[11.5px] text-[#616A70]">地址</span>
                      {res.address}
                    </p>
                  )}

                  {res.notes && (
                    <p className="mt-2 text-[13px] leading-[1.7] text-[#4C5459]">{res.notes}</p>
                  )}
                </div>

                {(res.mapUrl || res.linkUrl) && (
                  <div className="flex flex-wrap items-center gap-5 border-t border-[#ECEEE9] bg-[#FAFBF8] px-4 py-2 text-[12px] sm:px-5">
                    {res.mapUrl && (
                      <a
                        href={res.mapUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[34px] items-center gap-1 font-medium text-[#171A1D] hover:text-[#2B5972]"
                      >
                        打开 Google Maps
                        <ExternalLink className="h-3 w-3 opacity-60" />
                      </a>
                    )}
                    {res.linkUrl && (
                      <a
                        href={res.linkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[34px] items-center gap-1 text-[#525A60] hover:text-[#171A1D]"
                      >
                        预订原链接
                        <ExternalLink className="h-3 w-3 opacity-60" />
                      </a>
                    )}
                  </div>
                )}
              </article>
            );
          })
        )}
      </section>

      {/* Four Cathay Pacific Boarding Manifests */}
      <section className="mt-12 border-t border-[#D2D5CE] pt-10">
        <h2 className="font-editorial text-[24px] font-normal tracking-[0.05em] text-[#171A1D] sm:text-[28px]">
          国泰航空联程登机档案
        </h2>
        <p className="mt-1 text-[12.5px] text-[#616A70]">
          广州白云 — 香港国际 — 札幌新千岁 · 往返四段联程
        </p>

        <div className="mt-6">
          {flightEntries.map((entry, idx) => (
            <div
              key={entry.itemId}
              className={entry.flight.transferAfter ? 'mb-0' : 'mb-4 last:mb-0'}
            >
              <FlightTicketCard
                flight={entry.flight}
                notes={entry.notes}
                travelers={trip.travelers}
                legLabel={String(idx + 1).padStart(2, '0')}
                compact
                onUpdateFlightMeta={(patch) =>
                  onUpdateFlightMeta(entry.dayId, entry.itemId, patch)
                }
              />
            </div>
          ))}
        </div>
      </section>

      {/* Frameless Alabaster Dialog */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="vault-modal-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-[#101418]/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="alpine-scroll max-h-[92vh] w-full max-w-[560px] overflow-y-auto bg-[#FCFCFA] p-6 pb-[max(1.75rem,env(safe-area-inset-bottom))] sm:p-9"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E2E4DF] pb-4">
              <h2
                id="vault-modal-title"
                className="font-editorial text-[24px] font-normal tracking-[0.04em] text-[#171A1D]"
              >
                {editing ? '编辑预约凭证' : '添加预约凭证'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="关闭"
                className="inline-flex h-10 w-10 items-center justify-center text-[#525A60] active:scale-90 hover:text-[#171A1D]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-6 space-y-5">
              <div className="grid grid-cols-2 gap-5">
                <div>
                  <label className="block text-[11.5px] tracking-[0.08em] text-[#616A70]">类型</label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value as ReservationType)}
                    className="folio-input mt-1 w-full py-2 text-[13.5px]"
                  >
                    <option value="hotel">酒店住宿</option>
                    <option value="dining">餐厅预约</option>
                    <option value="transport">交通车票</option>
                    <option value="ticket">门票体验</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11.5px] tracking-[0.08em] text-[#616A70]">状态</label>
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value as ReservationStatus)}
                    className="folio-input mt-1 w-full py-2 text-[13.5px]"
                  >
                    <option value="confirmed">已预订</option>
                    <option value="ticketed">已出票</option>
                    <option value="pending">待确认</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11.5px] tracking-[0.08em] text-[#616A70]">名称 *</label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="例如：JR Tower Hotel Nikko Sapporo"
                  className="folio-input mt-1 w-full py-2 text-[14px]"
                />
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <label className="block text-[11.5px] tracking-[0.08em] text-[#616A70]">
                    日期范围
                  </label>
                  <input
                    type="text"
                    value={dateRange}
                    onChange={(e) => setDateRange(e.target.value)}
                    placeholder="如 12/30 — 01/03（4 晚）"
                    className="folio-input mt-1 w-full py-2 text-[13.5px]"
                  />
                </div>
                <div>
                  <label className="block text-[11.5px] tracking-[0.08em] text-[#616A70]">
                    确认号 / 订单码
                  </label>
                  <input
                    type="text"
                    value={confirmationCode}
                    onChange={(e) => setConfirmationCode(e.target.value)}
                    placeholder="如 #BK-9028374"
                    className="folio-input mt-1 w-full py-2 text-[13.5px]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <label className="block text-[11.5px] tracking-[0.08em] text-[#616A70]">
                    时间说明
                  </label>
                  <input
                    type="text"
                    value={timeInfo}
                    onChange={(e) => setTimeInfo(e.target.value)}
                    placeholder="如 15:00 入住 / 11:00 退房"
                    className="folio-input mt-1 w-full py-2 text-[13.5px]"
                  />
                </div>
                <div>
                  <label className="block text-[11.5px] tracking-[0.08em] text-[#616A70]">
                    房型 / 副标题
                  </label>
                  <input
                    type="text"
                    value={subtitle}
                    onChange={(e) => setSubtitle(e.target.value)}
                    placeholder="如 禁烟双床房 · 含早"
                    className="folio-input mt-1 w-full py-2 text-[13.5px]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11.5px] tracking-[0.08em] text-[#616A70]">
                  地址（用于生成导航）
                </label>
                <input
                  type="text"
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="日文或英文地址"
                  className="folio-input mt-1 w-full py-2 text-[13.5px]"
                />
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <label className="block text-[11.5px] tracking-[0.08em] text-[#616A70]">
                    地图链接（选填）
                  </label>
                  <input
                    type="url"
                    value={mapUrl}
                    onChange={(e) => setMapUrl(e.target.value)}
                    placeholder="https://maps.google.com/..."
                    className="folio-input mt-1 w-full py-2 text-[13px]"
                  />
                </div>
                <div>
                  <label className="block text-[11.5px] tracking-[0.08em] text-[#616A70]">
                    订单网页链接（选填）
                  </label>
                  <input
                    type="url"
                    value={linkUrl}
                    onChange={(e) => setLinkUrl(e.target.value)}
                    placeholder="https://..."
                    className="folio-input mt-1 w-full py-2 text-[13px]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11.5px] tracking-[0.08em] text-[#616A70]">备注</label>
                <textarea
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="取消政策、行李寄存说明、到达出口等"
                  className="folio-input mt-1 w-full resize-none py-2 text-[13.5px]"
                />
              </div>

              <div className="flex items-center justify-end gap-6 pt-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="text-[12.5px] text-[#616A70] hover:text-[#171A1D]"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="btn-ink px-6 py-2.5 text-[12.5px] tracking-[0.1em]"
                >
                  {editing ? '保存修改' : '存入凭证夹'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
