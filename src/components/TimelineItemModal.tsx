import React, { useState, useEffect } from 'react';
import { X, Star, Check } from 'lucide-react';
import type { AreaTag, TimelineItem, TimelineItemKind, TripDay } from '../types/trip';
import { buildGoogleMapsUrl } from '../data/initialTrip';

interface TimelineItemModalProps {
  open: boolean;
  onClose: () => void;
  days: TripDay[];
  currentDayId: string;
  initialItem?: TimelineItem | null;
  onSave: (targetDayId: string, item: Omit<TimelineItem, 'id' | 'addedBy'>, existingId?: string) => void;
}

const KIND_OPTIONS: { value: TimelineItemKind; label: string }[] = [
  { value: 'spot', label: '雪景' },
  { value: 'food', label: '美食' },
  { value: 'onsen', label: '温泉' },
  { value: 'stay', label: '住宿' },
  { value: 'transit', label: '交通' },
  { value: 'shopping', label: '购物' },
  { value: 'note', label: '备忘' },
];

const AREA_OPTIONS: AreaTag[] = ['札幌', '小樽', '定山溪', '登别', '新千岁', '近郊', '其他'];

export const TimelineItemModal: React.FC<TimelineItemModalProps> = ({
  open,
  onClose,
  days,
  currentDayId,
  initialItem,
  onSave,
}) => {
  const [targetDayId, setTargetDayId] = useState(currentDayId);
  const [kind, setKind] = useState<TimelineItemKind>('spot');
  const [time, setTime] = useState('10:00');
  const [endTime, setEndTime] = useState('');
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [area, setArea] = useState<AreaTag>('札幌');
  const [location, setLocation] = useState('');
  const [transitFromPrev, setTransitFromPrev] = useState('');
  const [bookingCode, setBookingCode] = useState('');
  const [mapUrl, setMapUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [isKeyEvent, setIsKeyEvent] = useState(false);

  useEffect(() => {
    if (!open) return;
    setTargetDayId(currentDayId);
    if (initialItem) {
      setKind(initialItem.kind === 'flight' ? 'note' : initialItem.kind);
      setTime(initialItem.time || '10:00');
      setEndTime(initialItem.endTime || '');
      setTitle(initialItem.title || '');
      setSubtitle(initialItem.subtitle || '');
      setArea(initialItem.area || '札幌');
      setLocation(initialItem.location || '');
      setTransitFromPrev(initialItem.transitFromPrev || '');
      setBookingCode(initialItem.bookingCode || '');
      setMapUrl(initialItem.mapUrl || '');
      setNotes(initialItem.notes || '');
      setIsKeyEvent(Boolean(initialItem.isKeyEvent));
    } else {
      setKind('spot');
      setTime('10:30');
      setEndTime('');
      setTitle('');
      setSubtitle('');
      setArea('札幌');
      setLocation('');
      setTransitFromPrev('');
      setBookingCode('');
      setMapUrl('');
      setNotes('');
      setIsKeyEvent(false);
    }
  }, [open, initialItem, currentDayId]);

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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const resolvedMap =
      mapUrl.trim() || (location.trim() ? buildGoogleMapsUrl(`${location.trim()} Hokkaido`) : '');

    onSave(
      targetDayId,
      {
        kind,
        time: time.trim() || '待定',
        endTime: endTime.trim() || undefined,
        title: title.trim(),
        subtitle: subtitle.trim() || undefined,
        area,
        location: location.trim() || undefined,
        transitFromPrev: transitFromPrev.trim() || undefined,
        bookingCode: bookingCode.trim() || undefined,
        mapUrl: resolvedMap || undefined,
        lat: initialItem?.lat,
        lng: initialItem?.lng,
        notes: notes.trim() || undefined,
        isKeyEvent,
        wishlistOriginId: initialItem?.wishlistOriginId,
      },
      initialItem?.id,
    );
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="timeline-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#101418]/50 p-0 backdrop-blur-xs sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="alpine-scroll max-h-[92vh] w-full max-w-[560px] overflow-y-auto bg-[#FCFCFA] p-6 pb-[max(1.75rem,env(safe-area-inset-bottom))] sm:p-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[#E2E4DF] pb-4">
          <h2
            id="timeline-modal-title"
            className="font-editorial text-[24px] font-normal tracking-[0.04em] text-[#171A1D]"
          >
            {initialItem ? '编辑行程节点' : '添加行程节点'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 w-10 items-center justify-center text-[#525A60] active:scale-90 hover:text-[#171A1D]"
            aria-label="关闭"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-[11.5px] tracking-[0.08em] text-[#616A70]">日期</label>
              <select
                value={targetDayId}
                onChange={(e) => setTargetDayId(e.target.value)}
                className="folio-input mt-1 w-full py-1.5 text-[13.5px]"
              >
                {days.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.dateLabel} {d.weekday} · {d.tag}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11.5px] tracking-[0.08em] text-[#616A70]">
                开始时间
              </label>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="folio-input tabular mt-1 w-full py-1.5 text-[13.5px]"
              />
            </div>
            <div>
              <label className="block text-[11.5px] tracking-[0.08em] text-[#616A70]">
                结束时间（可选）
              </label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="folio-input tabular mt-1 w-full py-1.5 text-[13.5px]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[12px] text-[#525A60]">
            <span className="text-[11.5px] tracking-[0.06em]">快捷时段</span>
            {['09:00', '11:30', '14:00', '17:30', '19:30'].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setTime(preset)}
                className={`tabular inline-flex min-h-[34px] items-center pb-0.5 transition-colors ${
                  time === preset
                    ? 'border-b border-[#171A1D] font-medium text-[#171A1D]'
                    : 'hover:text-[#171A1D]'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          <div>
            <label className="block text-[11.5px] tracking-[0.08em] text-[#616A70]">类别</label>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2 text-[12.5px] tracking-[0.06em]">
              {KIND_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setKind(opt.value)}
                  className={`pb-0.5 transition-colors ${
                    kind === opt.value
                      ? 'border-b border-[#171A1D] font-medium text-[#171A1D]'
                      : 'text-[#616A70] hover:text-[#171A1D]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-[1fr_132px]">
            <div>
              <label className="block text-[11.5px] tracking-[0.08em] text-[#616A70]">名称 *</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="例如：小樽运河散步 / 汤咖喱 GARAKU"
                className="folio-input mt-1 w-full py-1.5 text-[14px]"
              />
            </div>
            <div>
              <label className="block text-[11.5px] tracking-[0.08em] text-[#616A70]">区域</label>
              <select
                value={area}
                onChange={(e) => setArea(e.target.value as AreaTag)}
                className="folio-input mt-1 w-full py-1.5 text-[13.5px]"
              >
                {AREA_OPTIONS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11.5px] tracking-[0.08em] text-[#616A70]">
              从上一站前往方式与耗时（可选）
            </label>
            <input
              type="text"
              value={transitFromPrev}
              onChange={(e) => setTransitFromPrev(e.target.value)}
              placeholder="例如：JR 快速 Airport · 37 分钟 / 地铁南北线 2 站"
              className="folio-input mt-1 w-full py-1.5 text-[13.5px]"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-[11.5px] tracking-[0.08em] text-[#616A70]">
                地点 / 日文店名
              </label>
              <input
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="填地点可自动生成 Google Maps 导航"
                className="folio-input mt-1 w-full py-1.5 text-[13.5px]"
              />
            </div>
            <div>
              <label className="block text-[11.5px] tracking-[0.08em] text-[#616A70]">
                预约号 / 凭证号
              </label>
              <input
                type="text"
                value={bookingCode}
                onChange={(e) => setBookingCode(e.target.value)}
                placeholder="选填：餐厅或酒店确认号"
                className="folio-input mt-1 w-full py-1.5 text-[13.5px]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11.5px] tracking-[0.08em] text-[#616A70]">
              备注与营业时间提醒
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="记录排队攻略、必点菜、年末年始营业变动等"
              className="folio-input mt-1 w-full resize-none py-1.5 text-[13.5px]"
            />
          </div>

          <div>
            <label className="block text-[11.5px] tracking-[0.08em] text-[#616A70]">
              地图链接（留空将自动按地点生成 Google Maps）
            </label>
            <input
              type="url"
              value={mapUrl}
              onChange={(e) => setMapUrl(e.target.value)}
              placeholder="https://maps.google.com/..."
              className="folio-input mt-1 w-full py-1.5 text-[13px]"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 pt-1 text-[13px] text-[#171A1D]">
            <input
              type="checkbox"
              checked={isKeyEvent}
              onChange={(e) => setIsKeyEvent(e.target.checked)}
              className="peer sr-only"
            />
            <span
              aria-hidden="true"
              className={`inline-flex h-4 w-4 shrink-0 items-center justify-center border transition-colors peer-focus-visible:outline peer-focus-visible:outline-[1.5px] peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#2B5972] ${
                isKeyEvent
                  ? 'border-[#171A1D] bg-[#171A1D] text-[#FCFCFA]'
                  : 'border-[#A7AEA9] bg-transparent text-transparent'
              }`}
            >
              <Check className="h-3 w-3" />
            </span>
            <Star className="h-3.5 w-3.5 text-[#B4342B]" />
            <span>标记为当天重点行程</span>
          </label>

          <div className="flex items-center justify-end gap-6 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="text-[12.5px] text-[#616A70] hover:text-[#171A1D]"
            >
              取消
            </button>
            <button
              type="submit"
              className="btn-ink px-6 py-2.5 text-[12.5px] tracking-[0.1em]"
            >
              {initialItem ? '保存修改' : '加入当天行程'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
