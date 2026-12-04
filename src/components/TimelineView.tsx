import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  DndContext,
  PointerSensor,
  TouchSensor,
  KeyboardSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  Plus,
  GripVertical,
  Edit3,
  Trash2,
  ChevronUp,
  ChevronDown,
  Heart,
  ExternalLink,
  Check,
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUpDown,
  X,
} from 'lucide-react';
import type {
  AreaTag,
  FlightDetails,
  TimelineItem,
  TimelineItemKind,
  TravelerId,
  TripDay,
  TripState,
  WishlistItem,
} from '../types/trip';
import { DAY_SCENES, HERO_ALPINE, getWishlistScene } from '../lib/scenes';
import { FlightTicketCard } from './FlightTicketCard';
import { TimelineItemModal } from './TimelineItemModal';

interface TimelineViewProps {
  trip: TripState;
  activeTraveler: TravelerId;
  selectedDayId: string;
  onSelectDay: (dayId: string) => void;
  onSaveItem: (
    targetDayId: string,
    item: Omit<TimelineItem, 'id' | 'addedBy'>,
    existingId?: string,
  ) => void;
  onDeleteItem: (dayId: string, itemId: string) => void;
  onReorderItems: (dayId: string, activeId: string, overId: string) => void;
  onMoveItemStep: (dayId: string, itemId: string, direction: 'up' | 'down') => void;
  onUpdateFlightMeta: (dayId: string, itemId: string, patch: Partial<FlightDetails>) => void;
  onUpdateDayMeta: (dayId: string, patch: Partial<Pick<TripDay, 'themeTitle' | 'sharedNote'>>) => void;
  onPromoteWishlistToDay: (wish: WishlistItem, dayId: string) => void;
  onToggleWishlistVote: (wishId: string) => void;
  onJumpToWishlist: () => void;
}

const KIND_LABELS: Record<Exclude<TimelineItemKind, 'flight'>, string> = {
  spot: '雪景',
  food: '美食',
  onsen: '温泉',
  stay: '住宿',
  transit: '交通',
  shopping: '购物',
  note: '备忘',
};

const DAY_SCOPE_LABELS: Record<string, string> = {
  '2026-12-30': 'CAN → HKG → CTS',
  '2026-12-31': '小樽运河 · 札幌大晦日',
  '2027-01-01': '札幌 · 北海道神宫初诣',
  '2027-01-02': '定山溪雪见温泉 · 札幌',
  '2027-01-03': 'CTS → HKG → CAN',
  '2027-01-04': 'HKG → CAN · 抵穗',
};

interface SortableNodeProps {
  item: TimelineItem;
  index: number;
  total: number;
  reordering: boolean;
  trip: TripState;
  onEdit: (item: TimelineItem) => void;
  onDelete: (itemId: string) => void;
  onMoveStep: (itemId: string, dir: 'up' | 'down') => void;
  onUpdateFlightMeta: (itemId: string, patch: Partial<FlightDetails>) => void;
}

const SortableTimelineNode: React.FC<SortableNodeProps> = ({
  item,
  index,
  total,
  reordering,
  trip,
  onEdit,
  onDelete,
  onMoveStep,
  onUpdateFlightMeta,
}) => {
  const [noteExpanded, setNoteExpanded] = useState(false);
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: item.id,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    zIndex: isDragging ? 30 : 'auto',
    opacity: isDragging ? 0.85 : 1,
  };

  const addedByProfile =
    item.addedBy === 'a' || item.addedBy === 'b' ? trip.travelers[item.addedBy] : null;

  const reorderControls =
    reordering && total > 1 ? (
      <div className="flex items-center gap-0.5 border-l border-[#E2E5DE] pl-1.5">
        <button
          type="button"
          onClick={() => onMoveStep(item.id, 'up')}
          disabled={index === 0}
          aria-label="上移此节点"
          className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[#525A60] active:scale-90 hover:bg-[#ECEEE8] hover:text-[#171A1D] disabled:opacity-25"
        >
          <ChevronUp className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => onMoveStep(item.id, 'down')}
          disabled={index === total - 1}
          aria-label="下移此节点"
          className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] text-[#525A60] active:scale-90 hover:bg-[#ECEEE8] hover:text-[#171A1D] disabled:opacity-25"
        >
          <ChevronDown className="h-4 w-4" />
        </button>
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label="拖拽调整顺序"
          className="inline-flex h-8 w-8 cursor-grab items-center justify-center rounded-[6px] text-[#525A60] hover:bg-[#ECEEE8] active:cursor-grabbing"
        >
          <GripVertical className="h-4 w-4" />
        </button>
      </div>
    ) : null;

  const hasLongNotes = Boolean(item.notes && item.notes.length > 56);

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={item.kind === 'flight' && item.flight?.transferAfter ? 'mb-0' : 'mb-4 last:mb-0'}
    >
      {item.kind === 'flight' && item.flight ? (
        <FlightTicketCard
          flight={item.flight}
          notes={item.notes}
          travelers={trip.travelers}
          legLabel={String(index + 1).padStart(2, '0')}
          headerRight={reorderControls}
          onUpdateFlightMeta={(patch) => onUpdateFlightMeta(item.id, patch)}
        />
      ) : (
        <article className="overflow-hidden rounded-[14px] border border-[#D8DBD4] bg-[#FFFFFF] shadow-[0_1px_2px_rgba(23,26,29,0.04)]">
          {/* Clean Card Header Strip — Time & Category on Left, Actions on Right */}
          <div className="flex items-center justify-between gap-2 border-b border-[#ECEEE9] bg-[#F7F8F5] px-4 py-2 sm:px-5">
            <div className="flex min-w-0 items-baseline gap-2.5">
              <span className="font-numeral text-[20px] leading-none font-normal tracking-[-0.02em] text-[#171A1D] sm:text-[22px]">
                {item.time}
              </span>
              {item.endTime && (
                <span className="tabular text-[12px] text-[#616A70]">– {item.endTime}</span>
              )}
              <span className="truncate text-[11.5px] tracking-[0.06em] text-[#525A60]">
                {KIND_LABELS[item.kind === 'flight' ? 'note' : item.kind]}
                {item.area && item.area !== '其他' ? ` · ${item.area}` : ''}
              </span>
              {item.isKeyEvent && (
                <span className="shrink-0 rounded-full bg-[#FCF4F2] px-2 py-0.5 text-[11px] font-medium text-[#B4342B]">
                  重点
                </span>
              )}
            </div>

            {reorderControls ? (
              reorderControls
            ) : (
              <div className="flex shrink-0 items-center gap-0.5 text-[12px]">
                {item.mapUrl && (
                  <a
                    href={item.mapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 items-center gap-1 rounded-[6px] px-2 text-[#2B5972] hover:bg-[#ECEEE8]"
                  >
                    <span>地图</span>
                    <ExternalLink className="h-3 w-3 opacity-70" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => onEdit(item)}
                  aria-label="编辑行程节点"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-[6px] text-[#525A60] transition-colors active:scale-90 hover:bg-[#ECEEE8] hover:text-[#171A1D]"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(item.id)}
                  aria-label="删除行程节点"
                  className="inline-flex h-9 w-9 items-center justify-center rounded-[6px] text-[#525A60] transition-colors active:scale-90 hover:bg-[#FCF4F2] hover:text-[#B4342B]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Card Content Body — Calm & Uncluttered */}
          <div className="px-4 py-3.5 sm:px-5 sm:py-4">
            <h3 className="font-editorial text-[19px] leading-snug font-normal tracking-[0.02em] text-[#171A1D] sm:text-[21px]">
              {item.title}
            </h3>

            {(item.subtitle || item.location) && (
              <p className="mt-1 text-[12.5px] text-[#616A70]">
                {[item.subtitle, item.location].filter(Boolean).join(' · ')}
              </p>
            )}

            {item.transitFromPrev && (
              <p className="mt-2 inline-flex items-center rounded-[6px] bg-[#F2F6F8] px-2.5 py-1 text-[12px] text-[#2B5972]">
                前往 · {item.transitFromPrev}
              </p>
            )}

            {item.notes && (
              <div className="mt-2.5">
                <p
                  className={`text-[13px] leading-[1.7] text-[#4C5459] ${
                    hasLongNotes && !noteExpanded ? 'line-clamp-2' : ''
                  }`}
                >
                  {item.notes}
                </p>
                {hasLongNotes && (
                  <button
                    type="button"
                    onClick={() => setNoteExpanded((v) => !v)}
                    className="mt-1 text-[12px] text-[#2B5972] hover:underline"
                  >
                    {noteExpanded ? '收起说明' : '展开全部'}
                  </button>
                )}
              </div>
            )}

            {(item.bookingCode || addedByProfile) && (
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#F0F2ED] pt-2.5 text-[11.5px] text-[#616A70]">
                {item.bookingCode ? (
                  <span>
                    凭证号{' '}
                    <span className="font-numeral ml-1 text-[15px] tracking-[0.05em] text-[#2B5972]">
                      {item.bookingCode}
                    </span>
                  </span>
                ) : (
                  <span />
                )}
                {addedByProfile && (
                  <span className="inline-flex items-center gap-1.5">
                    <span
                      className={`h-1.5 w-1.5 rounded-full ${
                        addedByProfile.id === 'a' ? 'bg-[#2B5972]' : 'bg-[#2B5C4D]'
                      }`}
                    />
                    {addedByProfile.name}
                  </span>
                )}
              </div>
            )}
          </div>
        </article>
      )}
    </div>
  );
};

export const TimelineView: React.FC<TimelineViewProps> = ({
  trip,
  activeTraveler,
  selectedDayId,
  onSelectDay,
  onSaveItem,
  onDeleteItem,
  onReorderItems,
  onMoveItemStep,
  onUpdateFlightMeta,
  onUpdateDayMeta,
  onPromoteWishlistToDay,
  onToggleWishlistVote,
  onJumpToWishlist,
}) => {
  const [modalOpen, setModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<TimelineItem | null>(null);
  const [editingTheme, setEditingTheme] = useState(false);
  const [themeDraft, setThemeDraft] = useState('');
  const [noteDraft, setNoteDraft] = useState('');
  const [quickArea, setQuickArea] = useState<'全部' | '双方心动' | AreaTag>('全部');
  const [drawerQuery, setDrawerQuery] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [reordering, setReordering] = useState(false);
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);

  const selectedDay = useMemo(
    () => trip.days.find((d) => d.id === selectedDayId) || trip.days[0],
    [trip.days, selectedDayId],
  );

  const dayScene = DAY_SCENES[selectedDay.id] || HERO_ALPINE;

  const countdownText = useMemo(() => {
    const now = new Date();
    const depart = new Date('2026-12-30T05:45:00+08:00');
    const end = new Date('2027-01-04T02:00:00+08:00');
    const diffMs = depart.getTime() - now.getTime();
    if (diffMs > 0) return `距出发 ${Math.ceil(diffMs / (1000 * 60 * 60 * 24))} 天`;
    if (now.getTime() <= end.getTime()) {
      const idx = Math.floor((now.getTime() - depart.getTime()) / (1000 * 60 * 60 * 24)) + 1;
      return `雪国第 ${Math.min(6, Math.max(1, idx))} 日`;
    }
    return '冬日圆满归程';
  }, []);

  useEffect(() => {
    setThemeDraft(selectedDay.themeTitle);
    setNoteDraft(selectedDay.sharedNote);
    setEditingTheme(false);
    setReordering(false);
  }, [selectedDay.id, selectedDay.themeTitle, selectedDay.sharedNote]);

  useEffect(() => {
    if (!drawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [drawerOpen]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      onReorderItems(selectedDay.id, String(active.id), String(over.id));
    }
  };

  const quickCandidates = useMemo(() => {
    return trip.wishlist
      .filter((w) => {
        if (quickArea === '全部') return true;
        if (quickArea === '双方心动') return w.votes.length === 2;
        return w.area === quickArea;
      })
      .sort((a, b) => {
        const aScheduled = a.scheduledDayId ? 1 : 0;
        const bScheduled = b.scheduledDayId ? 1 : 0;
        if (aScheduled !== bScheduled) return aScheduled - bScheduled;
        return b.votes.length - a.votes.length;
      });
  }, [trip.wishlist, quickArea]);

  const drawerCandidates = useMemo(() => {
    const q = drawerQuery.trim().toLowerCase();
    if (!q) return quickCandidates;
    return quickCandidates.filter((w) =>
      `${w.title} ${w.jpName || ''} ${w.area} ${w.category} ${w.notes} ${w.holidayNote || ''}`
        .toLowerCase()
        .includes(q),
    );
  }, [quickCandidates, drawerQuery]);

  const dayDateLookup = useMemo(() => {
    const map: Record<string, string> = {};
    trip.days.forEach((d) => {
      map[d.id] = d.dateLabel;
    });
    return map;
  }, [trip.days]);

  const isHazardDay = selectedDay.id === '2026-12-30' || selectedDay.id === '2027-01-03';

  const scrollToWorkspace = () => {
    const aperture = document.getElementById('alpine-aperture');
    if (aperture) {
      window.scrollTo({ top: Math.max(0, aperture.offsetHeight - 64), behavior: 'smooth' });
      return;
    }
    document.getElementById('day-workspace')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleStickySelectDay = (dayId: string) => {
    onSelectDay(dayId);
    const aperture = document.getElementById('alpine-aperture');
    if (aperture && window.scrollY > aperture.offsetHeight + 120) {
      window.scrollTo({ top: Math.max(0, aperture.offsetHeight - 64), behavior: 'smooth' });
    }
  };

  const handleHeroTouchStart = (e: React.TouchEvent) => {
    const t = e.touches[0];
    if (t) swipeStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleHeroTouchEnd = (e: React.TouchEvent) => {
    const start = swipeStartRef.current;
    swipeStartRef.current = null;
    const t = e.changedTouches[0];
    if (!start || !t) return;
    const dx = t.clientX - start.x;
    const dy = t.clientY - start.y;
    if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.35) return;
    const idx = trip.days.findIndex((d) => d.id === selectedDay.id);
    if (idx < 0) return;
    const nextIdx = dx < 0 ? Math.min(trip.days.length - 1, idx + 1) : Math.max(0, idx - 1);
    if (nextIdx !== idx) onSelectDay(trip.days[nextIdx].id);
  };

  return (
    <div>
      {/* 100svh PURE FORESTIS FULL-BLEED SNOW APERTURE — swipe left/right on mobile to switch days */}
      <section
        id="alpine-aperture"
        aria-label="北海道当日全幅雪境画幅"
        onTouchStart={handleHeroTouchStart}
        onTouchEnd={handleHeroTouchEnd}
        className="relative flex h-[calc(100svh-56px)] min-h-[600px] flex-col justify-end overflow-hidden bg-[#101418] lg:h-[100svh] lg:min-h-[680px]"
      >
        <div className="pointer-events-none absolute inset-0" aria-hidden="true">
          <img
            key={selectedDay.id}
            src={dayScene.src}
            alt=""
            className="alpine-aperture-enter h-full w-full object-cover"
            style={{ objectPosition: dayScene.position || 'center 44%' }}
          />
          {/* Whisper-clean top sky veil for crisp floating nav over overcast snow skies, unobstructed mountain center, deepened twilight snow bottom */}
          <div
            className="absolute inset-0"
            style={{
              background:
                'linear-gradient(180deg, rgba(14, 18, 22, 0.58) 0%, rgba(14, 18, 22, 0.28) 12%, rgba(14, 18, 22, 0.04) 26%, rgba(14, 18, 22, 0.14) 44%, rgba(14, 18, 22, 0.56) 68%, rgba(14, 18, 22, 0.87) 100%)',
            }}
          />
        </div>

        {/* Centered Editorial Title & Gossamer 6-Day Thread Floating Over Dark Snow */}
        <div className="relative mx-auto flex w-full max-w-[1040px] flex-col items-center px-5 pb-6 text-center sm:px-10 sm:pb-10">
          <h1 className="font-numeral text-[66px] leading-[0.84] font-normal tracking-[0.04em] text-[#F6F7F5] drop-shadow-[0_2px_24px_rgba(10,14,18,0.5)] sm:text-[116px]">
            {selectedDay.dateLabel.replace('/', '.')}
          </h1>

          <div className="mt-3.5 sm:mt-5">
            {editingTheme ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  onUpdateDayMeta(selectedDay.id, {
                    themeTitle: themeDraft.trim() || selectedDay.themeTitle,
                  });
                  setEditingTheme(false);
                }}
                className="flex items-center justify-center gap-3"
              >
                <input
                  type="text"
                  value={themeDraft}
                  onChange={(e) => setThemeDraft(e.target.value)}
                  autoFocus
                  className="w-[260px] border-b border-[#F6F7F5]/70 bg-transparent py-1 text-center text-[18px] text-[#F6F7F5] sm:w-[380px] sm:text-[24px]"
                />
                <button
                  type="submit"
                  className="text-[12px] tracking-[0.14em] text-[#F6F7F5] underline underline-offset-4"
                >
                  保存
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setEditingTheme(true)}
                className="group relative inline-flex items-center justify-center text-center"
              >
                <span className="font-editorial pl-[0.12em] text-[20px] leading-snug font-normal tracking-[0.12em] text-[#F6F7F5]/96 drop-shadow-[0_2px_18px_rgba(10,14,18,0.55)] sm:pl-[0.16em] sm:text-[30px] sm:tracking-[0.16em]">
                  {selectedDay.themeTitle}
                </span>
                <Edit3 className="pointer-events-none absolute top-1/2 -right-6 h-3.5 w-3.5 -translate-y-1/2 text-[#F6F7F5]/65 opacity-0 transition-opacity group-hover:opacity-100" />
              </button>
            )}
          </div>

          <p className="mt-2.5 flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-[11px] tracking-[0.16em] text-[#F6F7F5]/86 sm:mt-3 sm:gap-x-3 sm:text-[12px] sm:tracking-[0.2em]">
            <span>
              DAY 0{selectedDay.dayNumber} · {selectedDay.weekday} · {selectedDay.tag}
            </span>
            <span className="hidden opacity-45 sm:inline" aria-hidden="true">
              /
            </span>
            <span className="inline-flex items-center gap-2.5 sm:gap-3">
              <span className="tabular">
                {DAY_SCOPE_LABELS[selectedDay.id] || '北海道 · 札幌'}
              </span>
              <span className="opacity-45" aria-hidden="true">
                /
              </span>
              <span>{countdownText}</span>
            </span>
          </p>

          {/* Gossamer Translucent 6-Day Thread — all 6 days visible on mobile (3x2) and desktop (6x1) */}
          <div
            role="tablist"
            aria-label="六日行程切换"
            className="mt-7 grid w-full grid-cols-3 gap-x-2.5 gap-y-3 sm:mt-14 sm:grid-cols-6 sm:gap-4"
          >
            {trip.days.map((day) => {
              const active = day.id === selectedDay.id;
              const hazardShort =
                day.id === '2026-12-30' ? '44% 准点' : day.id === '2027-01-03' ? '55m 转机' : null;
              return (
                <button
                  key={day.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => onSelectDay(day.id)}
                  className={`group flex flex-col items-center border-t pt-2.5 pb-1 text-center transition-colors sm:pt-4 ${
                    active
                      ? 'border-[#F6F7F5]'
                      : 'border-[#F6F7F5]/24 hover:border-[#F6F7F5]/60'
                  }`}
                >
                  <span
                    className={`font-numeral text-[19px] leading-none tracking-[0.04em] transition-colors sm:text-[22px] ${
                      active
                        ? 'text-[#F6F7F5]'
                        : 'text-[#F6F7F5]/82 group-hover:text-[#F6F7F5]'
                    }`}
                  >
                    {day.dateLabel.replace('/', '.')}
                  </span>
                  <span
                    className={`mt-1.5 text-[11px] leading-tight tracking-[0.08em] transition-colors sm:tracking-[0.12em] ${
                      active
                        ? 'text-[#F6F7F5]/95'
                        : 'text-[#F6F7F5]/80 group-hover:text-[#F6F7F5]'
                    }`}
                  >
                    {day.tag}
                    {hazardShort && (
                      <span className="ml-1 font-medium text-[#FFB4AC] sm:ml-1.5">
                        · {hazardShort}
                      </span>
                    )}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Quiet Scroll Breath Trigger */}
          <button
            type="button"
            onClick={scrollToWorkspace}
            className="mt-4 inline-flex min-h-[40px] items-center gap-2 px-3 text-[11.5px] tracking-[0.18em] text-[#F6F7F5]/86 transition-colors active:opacity-70 hover:text-[#F6F7F5] sm:mt-6"
          >
            <span>
              {selectedDay.items.length > 0
                ? `翻阅今日 ${selectedDay.items.length} 项安排`
                : '向下翻阅今日排期'}
            </span>
            <ArrowDown className="h-3.5 w-3.5" />
          </button>
        </div>
      </section>

      {/* STICKY WHISPER-MINIMAL DAY CHAPTER BAR (distinct warm-stone surface between header and cards) */}
      <div className="sticky top-[68px] z-30 border-b border-[#D8DBD4] bg-[#F5F6F2]/96 backdrop-blur-md">
        <div className="mx-auto flex max-w-[980px] items-center justify-between gap-3 px-4 py-2 sm:gap-4 sm:px-8 sm:py-3">
          <div className="no-scrollbar flex min-w-0 flex-1 items-center gap-4 overflow-x-auto pr-5 [mask-image:linear-gradient(to_right,black_84%,transparent)] sm:gap-7 sm:pr-0 sm:[mask-image:none]">
            {trip.days.map((day) => {
              const active = day.id === selectedDay.id;
              return (
                <button
                  key={day.id}
                  type="button"
                  onClick={() => handleStickySelectDay(day.id)}
                  className={`relative inline-flex min-h-[40px] shrink-0 items-center pb-0.5 text-left transition-colors ${
                    active ? 'text-[#171A1D]' : 'text-[#525A60] hover:text-[#171A1D]'
                  }`}
                >
                  <span className="font-numeral text-[17px] tracking-[0.02em]">
                    {day.dateLabel.replace('/', '.')}
                  </span>
                  <span
                    className={`ml-1.5 hidden text-[11px] tracking-[0.06em] md:inline ${
                      day.isSpecial ? 'text-[#B4342B]' : ''
                    }`}
                  >
                    {day.tag}
                  </span>
                  {active && (
                    <span
                      className="absolute right-0 bottom-0 left-0 h-[1.5px] bg-[#171A1D]"
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </div>

          <div className="flex shrink-0 items-center gap-5 text-[12px] tracking-[0.08em]">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="link-editorial hidden sm:inline-flex"
            >
              从画册排入
            </button>
            <button
              id="primary-add-item"
              type="button"
              onClick={() => {
                setEditingItem(null);
                setModalOpen(true);
              }}
              className="btn-ink inline-flex items-center gap-1.5 rounded-[8px] px-3 py-1.5 text-[12px] tracking-[0.06em] sm:px-4 sm:tracking-[0.08em]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>添加行程</span>
            </button>
          </div>
        </div>
      </div>

      {/* STRUCTURED PAPER-ON-LIMESTONE FOLIO — CRYSTAL-CLEAR BOUNDARIES */}
      <div
        id="day-workspace"
        className="mx-auto max-w-[980px] scroll-mt-[124px] px-4 pt-8 sm:px-8 sm:pt-12"
      >
        <section key={selectedDay.id} className="folio-settle">
          {/* Quiet Chapter Header */}
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-editorial text-[24px] leading-tight font-normal tracking-[0.04em] text-[#171A1D] sm:text-[30px]">
                {selectedDay.fullDate} · {selectedDay.weekday}
              </h2>
              <p className="mt-1 text-[12.5px] tracking-[0.03em] text-[#616A70]">
                {dayScene.poeticTag}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-3 text-[12px]">
              {selectedDay.items.length > 1 && (
                <button
                  type="button"
                  onClick={() => setReordering((v) => !v)}
                  aria-pressed={reordering}
                  className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-full border px-3 py-1 transition-colors ${
                    reordering
                      ? 'border-[#171A1D] bg-[#171A1D] text-[#FFFFFF]'
                      : 'border-[#D4D7CE] bg-[#FFFFFF] text-[#4C5459] hover:border-[#171A1D] hover:text-[#171A1D]'
                  }`}
                >
                  <ArrowUpDown className="h-3 w-3" />
                  <span>{reordering ? '完成' : '排序'}</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="inline-flex min-h-[34px] items-center rounded-full border border-[#D4D7CE] bg-[#FFFFFF] px-3 py-1 text-[#171A1D] sm:hidden"
              >
                + 画册
              </button>
            </div>
          </div>

          {/* Compact Bounded Day Advisory */}
          {selectedDay.holidayTip && (
            <div
              className={`mt-5 flex items-start gap-2.5 rounded-[12px] border px-4 py-3 text-[13px] leading-[1.65] ${
                isHazardDay
                  ? 'border-[#E7CFCB] bg-[#FCF4F2] text-[#9E2B23]'
                  : 'border-[#DCE0D8] bg-[#F7F8F5] text-[#4C5459]'
              }`}
            >
              {isHazardDay && (
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#B4342B]" />
              )}
              <span>{selectedDay.holidayTip}</span>
            </div>
          )}

          {/* Clearly Bounded Itinerary Cards Stack or Empty State Card */}
          {selectedDay.items.length === 0 ? (
            <div className="mt-6 rounded-[14px] border border-[#D8DBD4] bg-[#FFFFFF] px-6 py-14 text-center shadow-[0_1px_2px_rgba(23,26,29,0.04)] sm:py-20">
              <p className="font-editorial text-[22px] font-normal tracking-[0.06em] text-[#171A1D]">
                {selectedDay.fullDate} · 留白待排
              </p>
              <p className="mx-auto mt-2.5 max-w-[40ch] text-[13px] leading-[1.75] text-[#616A70]">
                这一天尚未排入节点。可直接在下方精选画册一键排入，或点击右上角手动添加。
              </p>
              <div className="mt-7 flex items-center justify-center gap-6 text-[13px] tracking-[0.06em]">
                <button
                  type="button"
                  onClick={() => {
                    setEditingItem(null);
                    setModalOpen(true);
                  }}
                  className="btn-ink inline-flex items-center gap-1.5 rounded-[8px] px-4 py-2.5 text-[12.5px] tracking-[0.08em]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  手动添加节点
                </button>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  className="link-editorial"
                >
                  展开候选清单
                </button>
              </div>
            </div>
          ) : (
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext
                items={selectedDay.items.map((i) => i.id)}
                strategy={verticalListSortingStrategy}
              >
                <div className="mt-5">
                  {selectedDay.items.map((item, idx) => (
                    <SortableTimelineNode
                      key={item.id}
                      item={item}
                      index={idx}
                      total={selectedDay.items.length}
                      reordering={reordering}
                      trip={trip}
                      onEdit={(target) => {
                        setEditingItem(target);
                        setModalOpen(true);
                      }}
                      onDelete={(id) => onDeleteItem(selectedDay.id, id)}
                      onMoveStep={(id, dir) => onMoveItemStep(selectedDay.id, id, dir)}
                      onUpdateFlightMeta={(id, patch) =>
                        onUpdateFlightMeta(selectedDay.id, id, patch)
                      }
                    />
                  ))}
                </div>
              </SortableContext>
            </DndContext>
          )}

          {/* Dedicated Bounded Shared Day Note Card */}
          <div className="mt-6 rounded-[14px] border border-[#D8DBD4] bg-[#FFFFFF] p-4 shadow-[0_1px_2px_rgba(23,26,29,0.04)] sm:p-5">
            <div className="flex items-baseline justify-between gap-2">
              <label
                htmlFor={`day-note-${selectedDay.id}`}
                className="font-editorial text-[16px] font-normal tracking-[0.05em] text-[#171A1D]"
              >
                {selectedDay.dateLabel} 双人备忘
              </label>
              <span className="text-[11.5px] tracking-[0.06em] text-[#616A70]">失焦自动同步</span>
            </div>
            <textarea
              id={`day-note-${selectedDay.id}`}
              rows={2}
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              onBlur={() => {
                if (noteDraft !== selectedDay.sharedNote) {
                  onUpdateDayMeta(selectedDay.id, { sharedNote: noteDraft });
                }
              }}
              placeholder="随手记下穿衣提醒、雪天备选方案、JR 末班车时间或行李寄存点..."
              className="folio-input mt-2 w-full resize-none py-2 text-[13.5px] leading-[1.75]"
            />
          </div>
        </section>

        {/* BOTTOM CURATED GALLERY — CLEARLY SEPARATED SECTION WITH FRAMED SNOW-PAPER CARDS */}
        <section
          aria-label="为当天挑选去处"
          className="mt-14 border-t border-[#D2D5CE] pt-10 sm:mt-16 sm:pt-12"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-4">
            <div>
              <h2 className="font-editorial text-[24px] font-normal tracking-[0.06em] text-[#171A1D] sm:text-[28px]">
                为 {selectedDay.dateLabel} 挑选去处
              </h2>
              <p className="mt-1.5 text-[13px] text-[#616A70]">
                从 {trip.wishlist.length} 处北海道实景跨年候选中点亮心动，或一键排入当天
              </p>
            </div>
            <button
              type="button"
              onClick={onJumpToWishlist}
              className="link-editorial inline-flex items-center gap-1.5 text-[12.5px] tracking-[0.08em]"
            >
              <span>浏览全部 {trip.wishlist.length} 处画册</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Pure-text Filter Bar — single-line swipeable on mobile */}
          <div className="no-scrollbar mt-7 flex flex-nowrap items-center gap-x-5 overflow-x-auto pr-5 pb-1 text-[12.5px] tracking-[0.08em] [mask-image:linear-gradient(to_right,black_88%,transparent)] sm:flex-wrap sm:gap-x-6 sm:gap-y-2 sm:overflow-visible sm:pr-0 sm:[mask-image:none]">
            {(['全部', '双方心动', '札幌', '小樽', '定山溪', '登别', '新千岁', '近郊'] as const).map((tag) => {
              const active = quickArea === tag;
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => setQuickArea(tag)}
                  className={`inline-flex min-h-[38px] shrink-0 items-center pb-1 transition-colors ${
                    active
                      ? 'border-b border-[#171A1D] font-medium text-[#171A1D]'
                      : 'text-[#525A60] hover:text-[#171A1D]'
                  }`}
                >
                  {tag}
                </button>
              );
            })}
          </div>

          {/* Wide 3-Column Frameless Photography Plates */}
          {quickCandidates.length === 0 ? (
            <p className="py-12 text-[13.5px] text-[#616A70]">
              当前筛选下暂无候选地，可切回「全部」或前往愿望画册新增。
            </p>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
              {quickCandidates.slice(0, 9).map((wish) => {
                const scene = getWishlistScene(wish.id, wish.area, wish.category);
                const myVoted = wish.votes.includes(activeTraveler);
                const bothVoted = wish.votes.length === 2;
                const scheduled = Boolean(wish.scheduledDayId);

                return (
                  <article
                    key={wish.id}
                    className="group flex flex-col overflow-hidden rounded-[12px] border border-[#D8DBD4] bg-[#FFFFFF] shadow-[0_1px_2px_rgba(23,26,29,0.04)]"
                  >
                    <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#E8EAE4]">
                      <img
                        src={scene.src}
                        alt={scene.alt}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]"
                        style={{ objectPosition: scene.position }}
                      />
                      <span className="absolute bottom-2.5 left-2.5 rounded-full bg-[#101418]/60 px-2.5 py-0.5 text-[11px] tracking-[0.04em] text-[#F6F7F5] backdrop-blur-xs">
                        {wish.area} · {wish.category}
                      </span>
                      <button
                        type="button"
                        onClick={() => onToggleWishlistVote(wish.id)}
                        aria-label={myVoted ? '取消心动' : '点亮心动'}
                        className={`absolute top-2.5 right-2.5 inline-flex h-10 w-10 items-center justify-center rounded-full backdrop-blur-xs transition-all active:scale-90 ${
                          myVoted
                            ? 'bg-[#B4342B] text-[#FAFBF9]'
                            : 'bg-[#101418]/45 text-[#F6F7F5] hover:bg-[#101418]/75'
                        }`}
                      >
                        <Heart className={`h-4 w-4 ${myVoted ? 'fill-current' : ''}`} />
                      </button>
                    </div>

                    <div className="flex flex-1 flex-col p-4">
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="font-editorial text-[17px] leading-snug font-normal tracking-[0.02em] text-[#171A1D]">
                          {wish.title}
                        </h3>
                        {bothVoted && (
                          <span className="shrink-0 text-[11px] font-medium text-[#B4342B]">
                            双方心动
                          </span>
                        )}
                      </div>
                      <p className="mt-1.5 line-clamp-2 flex-1 text-[12.5px] leading-[1.65] text-[#616A70]">
                        {wish.holidayNote || wish.notes}
                      </p>
                    </div>

                    <div className="flex items-center justify-between border-t border-[#ECEEE9] bg-[#FAFBF8] px-4 py-2 text-[12px]">
                      {scheduled ? (
                        <button
                          type="button"
                          onClick={() => onPromoteWishlistToDay(wish, selectedDay.id)}
                          className="inline-flex min-h-[36px] items-center gap-1.5 font-medium text-[#2B5C4D] hover:underline"
                        >
                          <Check className="h-3.5 w-3.5" />
                          已排 {dayDateLookup[wish.scheduledDayId!] || ''}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onPromoteWishlistToDay(wish, selectedDay.id)}
                          className="inline-flex min-h-[36px] items-center font-medium text-[#171A1D] hover:text-[#2B5972]"
                        >
                          + 排入 {selectedDay.dateLabel}
                        </button>
                      )}
                      {wish.mapUrl && (
                        <a
                          href={wish.mapUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex min-h-[36px] items-center gap-1 text-[#525A60] hover:text-[#171A1D]"
                        >
                          <span>地图</span>
                          <ExternalLink className="h-3 w-3 opacity-75" />
                        </a>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {quickCandidates.length > 9 && (
            <div className="mt-12 text-center">
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="link-editorial text-[13px] tracking-[0.1em]"
              >
                在抽屉中展开全部 {quickCandidates.length} 处候选
              </button>
            </div>
          )}
        </section>
      </div>

      {/* ON-DEMAND SERENE SLIDE-OVER CANDIDATE DRAWER */}
      {drawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="候选地快速排入抽屉"
          className="fixed inset-0 z-50 flex justify-end bg-[#101418]/45 backdrop-blur-xs"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="alpine-scroll flex h-full w-full max-w-[440px] flex-col bg-[#FCFCFA] pb-[env(safe-area-inset-bottom)]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E2E4DF] px-6 py-5 sm:px-7 sm:py-6">
              <div>
                <h2 className="font-editorial text-[22px] font-normal tracking-[0.04em] text-[#171A1D]">
                  快速排入 {selectedDay.dateLabel}
                </h2>
                <p className="mt-1 text-[12px] text-[#616A70]">
                  共 {drawerCandidates.length} 处可选 · 点一下即落位至当天
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="关闭抽屉"
                className="inline-flex h-10 w-10 items-center justify-center text-[#525A60] active:scale-90 hover:text-[#171A1D]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-2.5 border-b border-[#E9EBE6] px-6 py-3.5 text-[12px] sm:px-7">
              <input
                type="search"
                value={drawerQuery}
                onChange={(e) => setDrawerQuery(e.target.value)}
                placeholder="检索景点、拉面、温泉或关键词..."
                aria-label="在抽屉中检索候选地"
                className="folio-input w-full py-2 text-[13px]"
              />
              <div className="no-scrollbar flex flex-nowrap gap-x-4 overflow-x-auto pr-5 pb-0.5 [mask-image:linear-gradient(to_right,black_88%,transparent)] sm:flex-wrap sm:gap-y-1.5 sm:overflow-visible sm:pr-0 sm:[mask-image:none]">
                {(['全部', '双方心动', '札幌', '小樽', '定山溪', '登别', '新千岁', '近郊'] as const).map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => setQuickArea(tag)}
                    className={`inline-flex min-h-[34px] shrink-0 items-center pb-0.5 transition-colors ${
                      quickArea === tag
                        ? 'border-b border-[#171A1D] font-medium text-[#171A1D]'
                        : 'text-[#525A60] hover:text-[#171A1D]'
                    }`}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            </div>

            <div className="alpine-scroll flex-1 divide-y divide-[#E9EBE6] overflow-y-auto px-6 sm:px-7">
              {drawerCandidates.map((wish) => {
                const scene = getWishlistScene(wish.id, wish.area, wish.category);
                const myVoted = wish.votes.includes(activeTraveler);
                const scheduled = Boolean(wish.scheduledDayId);
                return (
                  <div key={wish.id} className="flex gap-4 py-4">
                    <div className="h-[64px] w-[88px] shrink-0 overflow-hidden bg-[#E8EAE4]">
                      <img
                        src={scene.src}
                        alt={scene.alt}
                        loading="lazy"
                        className="h-full w-full object-cover"
                        style={{ objectPosition: scene.position }}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div className="truncate font-editorial text-[16px] text-[#171A1D]">
                          {wish.title}
                        </div>
                        <button
                          type="button"
                          onClick={() => onToggleWishlistVote(wish.id)}
                          aria-label={myVoted ? '取消心动' : '点亮心动'}
                          className={`-mt-1.5 -mr-1.5 inline-flex h-9 w-9 shrink-0 items-center justify-center active:scale-90 ${
                            myVoted ? 'text-[#B4342B]' : 'text-[#525A60] hover:text-[#B4342B]'
                          }`}
                        >
                          <Heart className={`h-4 w-4 ${myVoted ? 'fill-current' : ''}`} />
                        </button>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-[12px] leading-relaxed text-[#616A70]">
                        {wish.holidayNote || wish.notes}
                      </p>
                      <div className="mt-2 flex items-center justify-between text-[12px]">
                        <span className="text-[11px] text-[#616A70]">
                          {wish.area} · {wish.category}
                        </span>
                        <button
                          type="button"
                          onClick={() => onPromoteWishlistToDay(wish, selectedDay.id)}
                          className={`inline-flex min-h-[36px] items-center px-1 ${
                            scheduled
                              ? 'text-[#2B5C4D] hover:underline'
                              : 'link-editorial tracking-[0.04em]'
                          }`}
                        >
                          {scheduled
                            ? `已排 ${dayDateLookup[wish.scheduledDayId!] || ''}`
                            : `+ 排入 ${selectedDay.dateLabel}`}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <TimelineItemModal
        open={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingItem(null);
        }}
        days={trip.days}
        currentDayId={selectedDay.id}
        initialItem={editingItem}
        onSave={onSaveItem}
      />
    </div>
  );
};
