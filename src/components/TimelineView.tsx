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
  ArrowUpDown,
  X,
  MapPin,
  Map as MapIcon,
  List,
  Compass,
  Route,
  ChevronRight,
  Search,
  Sparkles,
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
import { getWishlistScene } from '../lib/scenes';
import {
  DAY_ROUTE_COLORS,
  estimateTransitBetween,
  resolveTimelineItemCoords,
  resolveWishlistCoords,
  type RegionPreset,
} from '../data/placeCoords';
import {
  DAY_ROUTE_PRESETS,
  FULL_TRIP_PLANS,
  buildDayGoogleMapsDirUrl,
} from '../lib/routePlanner';
import { FlightTicketCard } from './FlightTicketCard';
import { ScenePicture } from './ScenePicture';
import { TimelineItemModal } from './TimelineItemModal';
import { TripMapPane, type MapRoutePreview, type MapSelection } from './TripMapPane';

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
  onOptimizeDayRoute: (dayId: string) => void;
  onApplyStarterRoute: (dayId: string, presetId?: string) => void;
  onApplyFullTripPlan: (planId: string) => void;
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

const QUICK_REGION_CARDS: {
  regionId: RegionPreset['id'];
  area: AreaTag;
  title: string;
  hint: string;
}[] = [
  { regionId: 'sapporo', area: '札幌', title: '札幌市区', hint: '大通 · 薄野 · 圆山 · 美食' },
  { regionId: 'otaru', area: '小樽', title: '小樽运河', hint: 'JR 35分 · 运河 · 堺町通' },
  { regionId: 'jozankei', area: '定山溪', title: '定山溪温泉', hint: '巴士 60分 · 雪见露天汤' },
  { regionId: 'noboribetsu', area: '登别', title: '登别地狱谷', hint: 'JR+巴士 90分 · 火山温泉' },
];

interface SortableNodeProps {
  item: TimelineItem;
  index: number;
  total: number;
  mapSeq?: number;
  stationHint?: string;
  isSelectedOnMap: boolean;
  reordering: boolean;
  trip: TripState;
  onFocusOnMap: () => void;
  onEdit: (item: TimelineItem) => void;
  onDelete: (itemId: string) => void;
  onMoveStep: (itemId: string, dir: 'up' | 'down') => void;
  onUpdateFlightMeta: (itemId: string, patch: Partial<FlightDetails>) => void;
}

const SortableTimelineNode: React.FC<SortableNodeProps> = ({
  item,
  index,
  total,
  mapSeq,
  stationHint,
  isSelectedOnMap,
  reordering,
  trip,
  onFocusOnMap,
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
          onClick={(e) => {
            e.stopPropagation();
            onMoveStep(item.id, 'up');
          }}
          disabled={index === 0}
          aria-label="上移此节点"
          className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] text-[#525A60] active:scale-90 hover:bg-[#ECEEE8] hover:text-[#171A1D] disabled:opacity-25"
        >
          <ChevronUp className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onMoveStep(item.id, 'down');
          }}
          disabled={index === total - 1}
          aria-label="下移此节点"
          className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] text-[#525A60] active:scale-90 hover:bg-[#ECEEE8] hover:text-[#171A1D] disabled:opacity-25"
        >
          <ChevronDown className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label="拖拽调整顺序"
          className="inline-flex h-7 w-7 cursor-grab items-center justify-center rounded-[6px] text-[#525A60] hover:bg-[#ECEEE8] active:cursor-grabbing"
        >
          <GripVertical className="h-3.5 w-3.5" />
        </button>
      </div>
    ) : null;

  const hasLongNotes = Boolean(item.notes && item.notes.length > 52);

  return (
    <div ref={setNodeRef} style={style} data-timeline-item-id={item.id}>
      {item.kind === 'flight' && item.flight ? (
        <div
          onClick={mapSeq ? onFocusOnMap : undefined}
          className={mapSeq ? 'cursor-pointer' : ''}
        >
          <FlightTicketCard
            flight={item.flight}
            notes={item.notes}
            travelers={trip.travelers}
            compact
            legLabel={mapSeq ? `#${mapSeq}` : String(index + 1).padStart(2, '0')}
            headerRight={reorderControls}
            onUpdateFlightMeta={(patch) => onUpdateFlightMeta(item.id, patch)}
          />
        </div>
      ) : (
        <article
          onClick={onFocusOnMap}
          className={`group cursor-pointer overflow-hidden rounded-[12px] border bg-[#FFFFFF] transition-colors ${
            isSelectedOnMap
              ? 'border-[#2B5972] ring-1 ring-[#2B5972]/25'
              : 'border-[#D8DBD4] hover:border-[#A7AEA9]'
          }`}
        >
          {/* Compact Card Header */}
          <div className="flex items-center justify-between gap-2 border-b border-[#EFEFE9] bg-[#F8F9F6] px-3.5 py-2">
            <div className="flex min-w-0 items-center gap-2">
              {mapSeq ? (
                <span
                  className={`font-numeral inline-flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-full text-[12px] font-medium ${
                    isSelectedOnMap
                      ? 'bg-[#2B5972] text-[#FFFFFF]'
                      : 'bg-[#171A1D] text-[#FFFFFF]'
                  }`}
                >
                  {mapSeq}
                </span>
              ) : null}
              <span className="font-numeral text-[17px] leading-none font-normal tracking-[-0.02em] text-[#171A1D]">
                {item.time}
              </span>
              {item.endTime && (
                <span className="tabular text-[11.5px] text-[#616A70]">– {item.endTime}</span>
              )}
              <span className="truncate text-[11px] tracking-[0.04em] text-[#525A60]">
                {KIND_LABELS[item.kind === 'flight' ? 'note' : item.kind]}
                {item.area && item.area !== '其他' ? ` · ${item.area}` : ''}
              </span>
              {item.isKeyEvent && (
                <span className="shrink-0 rounded-full bg-[#FCF4F2] px-1.5 py-0.5 text-[10.5px] font-medium text-[#B4342B]">
                  重点
                </span>
              )}
            </div>

            {reorderControls ? (
              reorderControls
            ) : (
              <div
                className="flex shrink-0 items-center gap-0.5 text-[11.5px]"
                onClick={(e) => e.stopPropagation()}
              >
                {item.mapUrl && (
                  <a
                    href={item.mapUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="在 Google Maps 中打开"
                    className="inline-flex h-7 items-center gap-0.5 rounded-[6px] px-1.5 text-[#2B5972] hover:bg-[#ECEEE8]"
                  >
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => onEdit(item)}
                  aria-label="编辑行程节点"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] text-[#525A60] transition-colors hover:bg-[#ECEEE8] hover:text-[#171A1D]"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => onDelete(item.id)}
                  aria-label="删除行程节点"
                  className="inline-flex h-7 w-7 items-center justify-center rounded-[6px] text-[#525A60] transition-colors hover:bg-[#FCF4F2] hover:text-[#B4342B]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Card Content Body */}
          <div className="px-3.5 py-3">
            <h3 className="font-editorial text-[16.5px] leading-snug font-normal tracking-[0.02em] text-[#171A1D]">
              {item.title}
            </h3>

            {(stationHint || item.subtitle) && (
              <p className="mt-1 flex items-center gap-1.5 text-[11.5px] text-[#616A70]">
                {stationHint && (
                  <span className="inline-flex items-center gap-1 text-[#2B5972]">
                    <MapPin className="h-3 w-3 shrink-0" />
                    <span>{stationHint}</span>
                  </span>
                )}
                {stationHint && item.subtitle && <span className="opacity-45">·</span>}
                {item.subtitle && <span className="truncate">{item.subtitle}</span>}
              </p>
            )}

            {item.transitFromPrev && (
              <p className="mt-2 inline-flex items-center rounded-[6px] bg-[#F2F6F8] px-2 py-0.5 text-[11.5px] text-[#2B5972]">
                交通备注 · {item.transitFromPrev}
              </p>
            )}

            {item.notes && (
              <div className="mt-2" onClick={(e) => e.stopPropagation()}>
                <p
                  className={`text-[12.5px] leading-[1.65] text-[#4C5459] ${
                    hasLongNotes && !noteExpanded ? 'line-clamp-2' : ''
                  }`}
                >
                  {item.notes}
                </p>
                {hasLongNotes && (
                  <button
                    type="button"
                    onClick={() => setNoteExpanded((v) => !v)}
                    className="mt-0.5 text-[11.5px] text-[#2B5972] hover:underline"
                  >
                    {noteExpanded ? '收起' : '展开全部'}
                  </button>
                )}
              </div>
            )}

            {(item.bookingCode || addedByProfile) && (
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[#F0F2ED] pt-2 text-[11px] text-[#616A70]">
                {item.bookingCode ? (
                  <span>
                    凭证号{' '}
                    <span className="font-numeral ml-1 text-[14px] tracking-[0.05em] text-[#2B5972]">
                      {item.bookingCode}
                    </span>
                  </span>
                ) : (
                  <span />
                )}
                {addedByProfile && (
                  <span className="inline-flex items-center gap-1">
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
  onOptimizeDayRoute,
  onApplyStarterRoute,
  onApplyFullTripPlan,
  onToggleWishlistVote,
  onJumpToWishlist,
}) => {
  const [isSplitLayout, setIsSplitLayout] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true,
  );
  const [viewMode, setViewMode] = useState<'day' | 'overview'>('day');
  const [mobilePane, setMobilePane] = useState<'list' | 'map'>('list');
  const [mobileMiniMapOpen, setMobileMiniMapOpen] = useState(true);

  useEffect(() => {
    const mql = window.matchMedia('(min-width: 768px)');
    const onChange = (e: MediaQueryListEvent) => setIsSplitLayout(e.matches);
    setIsSplitLayout(mql.matches);
    mql.addEventListener('change', onChange);
    return () => mql.removeEventListener('change', onChange);
  }, []);
  const [mapSelection, setMapSelection] = useState<MapSelection>(null);
  const [focusRequest, setFocusRequest] = useState<{
    lat: number;
    lng: number;
    zoom?: number;
    nonce: number;
  } | null>(null);
  const [regionRequest, setRegionRequest] = useState<{
    regionId: RegionPreset['id'];
    nonce: number;
  } | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [modalTargetDayId, setModalTargetDayId] = useState(selectedDayId);
  const [editingItem, setEditingItem] = useState<TimelineItem | null>(null);
  const [editingTheme, setEditingTheme] = useState(false);
  const [themeDraft, setThemeDraft] = useState('');
  const [noteDraft, setNoteDraft] = useState('');
  const [quickArea, setQuickArea] = useState<'全部' | '双方心动' | AreaTag>('全部');
  const [drawerQuery, setDrawerQuery] = useState('');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [routePickerOpen, setRoutePickerOpen] = useState(false);
  const [selectedPresetByDay, setSelectedPresetByDay] = useState<Record<string, string>>({});
  const [previewingDayPreset, setPreviewingDayPreset] = useState(false);
  const [fullPlanOpen, setFullPlanOpen] = useState(false);
  const [selectedFullPlanId, setSelectedFullPlanId] = useState<string>(FULL_TRIP_PLANS[0].id);
  const [fullPlanSoloDayId, setFullPlanSoloDayId] = useState<string | null>(null);
  const [autoHideCandidatesNonce, setAutoHideCandidatesNonce] = useState(0);

  const listScrollRef = useRef<HTMLDivElement | null>(null);

  const selectedDay = useMemo(
    () => trip.days.find((d) => d.id === selectedDayId) || trip.days[0],
    [trip.days, selectedDayId],
  );

  useEffect(() => {
    setThemeDraft(selectedDay.themeTitle);
    setNoteDraft(selectedDay.sharedNote);
    setEditingTheme(false);
    setReordering(false);
    setPreviewingDayPreset(false);
    setRoutePickerOpen(false);
  }, [selectedDay.id, selectedDay.themeTitle, selectedDay.sharedNote]);

  // Live map preview specification whenever previewing a full plan (A/B/C/D) or a specific day route template
  const activeMapPreview = useMemo<MapRoutePreview | null>(() => {
    if (fullPlanOpen) {
      const plan =
        FULL_TRIP_PLANS.find((p) => p.id === selectedFullPlanId) || FULL_TRIP_PLANS[0];
      const days = trip.days
        .filter((d) => Boolean(plan.days[d.id]) && (!fullPlanSoloDayId || fullPlanSoloDayId === d.id))
        .map((d) => {
          const spec = plan.days[d.id];
          const stops = spec.stops
            .map((st) => {
              const wish = trip.wishlist.find((w) => w.id === st.wishId);
              if (!wish) return null;
              const coords = resolveWishlistCoords(wish);
              return {
                wishId: wish.id,
                time: st.time,
                title: wish.title,
                lat: coords.lat,
                lng: coords.lng,
                note: st.customNote,
              };
            })
            .filter((s): s is NonNullable<typeof s> => Boolean(s));
          return {
            dayId: d.id,
            dayNumber: d.dayNumber,
            dateLabel: d.dateLabel,
            color: DAY_ROUTE_COLORS[d.id] || '#2B5972',
            stops,
          };
        })
        .filter((d) => d.stops.length > 0);

      if (days.length === 0) return null;
      const soloDay = fullPlanSoloDayId
        ? trip.days.find((d) => d.id === fullPlanSoloDayId)
        : null;
      return {
        kind: 'full-plan',
        id: `${plan.id}:${fullPlanSoloDayId || 'all'}`,
        title: soloDay
          ? `${plan.code} · ${soloDay.dateLabel} 单日路线`
          : `${plan.code} · ${plan.title}`,
        subtitle: plan.subtitle,
        days,
      };
    }

    if (viewMode === 'day' && (routePickerOpen || previewingDayPreset)) {
      const presets = DAY_ROUTE_PRESETS[selectedDay.id];
      if (!presets || presets.length === 0) return null;
      const activePreset =
        presets.find((p) => p.id === selectedPresetByDay[selectedDay.id]) || presets[0];
      const stops = activePreset.stops
        .map((st) => {
          const wish = trip.wishlist.find((w) => w.id === st.wishId);
          if (!wish) return null;
          const coords = resolveWishlistCoords(wish);
          return {
            wishId: wish.id,
            time: st.time,
            title: wish.title,
            lat: coords.lat,
            lng: coords.lng,
            note: st.customNote,
          };
        })
        .filter((s): s is NonNullable<typeof s> => Boolean(s));
      if (stops.length === 0) return null;
      return {
        kind: 'day-preset',
        id: `${selectedDay.id}:${activePreset.id}`,
        title: `${selectedDay.dateLabel} · ${activePreset.title}`,
        subtitle: activePreset.summary,
        days: [
          {
            dayId: selectedDay.id,
            dayNumber: selectedDay.dayNumber,
            dateLabel: selectedDay.dateLabel,
            color: DAY_ROUTE_COLORS[selectedDay.id] || '#2B5972',
            stops,
          },
        ],
      };
    }

    return null;
  }, [
    fullPlanOpen,
    selectedFullPlanId,
    fullPlanSoloDayId,
    viewMode,
    routePickerOpen,
    previewingDayPreset,
    selectedDay,
    selectedPresetByDay,
    trip.days,
    trip.wishlist,
  ]);

  const handleExitRoutePreview = () => {
    setFullPlanOpen(false);
    setFullPlanSoloDayId(null);
    setRoutePickerOpen(false);
    setPreviewingDayPreset(false);
  };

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

  // Scroll left card into view when a timeline pin is clicked on the map
  useEffect(() => {
    if (mapSelection?.type !== 'timeline') return;
    if (viewMode === 'day' && mapSelection.dayId === selectedDay.id) {
      const container = listScrollRef.current;
      const cards = container?.querySelectorAll<HTMLElement>('[data-timeline-item-id]');
      const card = cards
        ? Array.from(cards).find((el) => el.dataset.timelineItemId === mapSelection.itemId)
        : null;
      if (card) {
        card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    }
  }, [mapSelection, viewMode, selectedDay.id]);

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

  // Compute geocoded sequence numbers & inter-stop distances for selectedDay
  const dayGeoMeta = useMemo(() => {
    const itemMap: Record<
      string,
      {
        seq: number;
        lat: number;
        lng: number;
        stationHint: string;
        fromPrev?: ReturnType<typeof estimateTransitBetween>;
      }
    > = {};

    let seq = 0;
    let prevCoord: { lat: number; lng: number } | null = null;
    let totalKm = 0;

    selectedDay.items.forEach((item) => {
      const coords = resolveTimelineItemCoords(item, trip.wishlist);
      if (!coords) return;
      seq += 1;
      const fromPrev = prevCoord ? estimateTransitBetween(prevCoord, coords) : undefined;
      if (fromPrev) totalKm += fromPrev.km;
      itemMap[item.id] = {
        seq,
        lat: coords.lat,
        lng: coords.lng,
        stationHint: coords.stationHint,
        fromPrev,
      };
      prevCoord = { lat: coords.lat, lng: coords.lng };
    });

    return { itemMap, totalStops: seq, totalKm };
  }, [selectedDay.items, trip.wishlist]);

  // Count wishlist items per area for region starter cards
  const areaCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    trip.wishlist.forEach((w) => {
      counts[w.area] = (counts[w.area] || 0) + 1;
    });
    return counts;
  }, [trip.wishlist]);

  // Recommended unscheduled places for blank days
  const starterSuggestions = useMemo(() => {
    const preferredArea: AreaTag | null =
      selectedDay.id === '2026-12-31'
        ? '小樽'
        : selectedDay.id === '2027-01-01'
          ? '札幌'
          : selectedDay.id === '2027-01-02'
            ? '定山溪'
            : null;

    return trip.wishlist
      .filter((w) => !w.scheduledDayId)
      .sort((a, b) => {
        const aPref = preferredArea && a.area === preferredArea ? 1 : 0;
        const bPref = preferredArea && b.area === preferredArea ? 1 : 0;
        if (aPref !== bPref) return bPref - aPref;
        return b.votes.length - a.votes.length;
      })
      .slice(0, 5);
  }, [trip.wishlist, selectedDay.id]);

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

  const focusPlaceOnMap = (lat: number, lng: number, zoom = 15) => {
    setFocusRequest({ lat, lng, zoom, nonce: Date.now() });
  };

  const triggerRegionJump = (regionId: RegionPreset['id']) => {
    setRegionRequest({ regionId, nonce: Date.now() });
    setMobilePane('map');
  };

  const handleOpenAddModal = (dayId = selectedDay.id) => {
    setModalTargetDayId(dayId);
    setEditingItem(null);
    setModalOpen(true);
  };

  const handleOpenEditModal = (dayId: string, item: TimelineItem) => {
    setModalTargetDayId(dayId);
    setEditingItem(item);
    setModalOpen(true);
  };

  const handleSwitchToDay = (dayId: string) => {
    onSelectDay(dayId);
    setViewMode('day');
    setMapSelection(null);
  };

  const totalScheduledNonFlights = useMemo(
    () =>
      trip.days.reduce(
        (acc, d) => acc + d.items.filter((i) => i.kind !== 'flight').length,
        0,
      ),
    [trip.days],
  );

  return (
    <div className="flex flex-col md:h-full md:flex-row">
      {/* MOBILE MODE BAR (< md) */}
      <div className="sticky top-[68px] z-30 flex items-center justify-between gap-2 border-b border-[#D8DBD4] bg-[#FFFFFF]/96 px-3.5 py-2 backdrop-blur-md md:hidden">
        <div
          role="tablist"
          aria-label="视图切换"
          className="inline-flex rounded-[8px] border border-[#D8DBD4] bg-[#F4F5F1] p-0.5 text-[12px]"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobilePane === 'list'}
            onClick={() => setMobilePane('list')}
            className={`inline-flex items-center gap-1.5 rounded-[6px] px-3 py-1 font-medium transition-colors ${
              mobilePane === 'list'
                ? 'bg-[#171A1D] text-[#FFFFFF]'
                : 'text-[#525A60] hover:text-[#171A1D]'
            }`}
          >
            <List className="h-3.5 w-3.5" />
            <span>行程</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobilePane === 'map'}
            onClick={() => setMobilePane('map')}
            className={`inline-flex items-center gap-1.5 rounded-[6px] px-3 py-1 font-medium transition-colors ${
              mobilePane === 'map'
                ? 'bg-[#171A1D] text-[#FFFFFF]'
                : 'text-[#525A60] hover:text-[#171A1D]'
            }`}
          >
            <MapIcon className="h-3.5 w-3.5" />
            <span>地图</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setMapSelection(null);
              setViewMode((v) => (v === 'day' ? 'overview' : 'day'));
            }}
            className="rounded-[7px] border border-[#D8DBD4] bg-[#FFFFFF] px-2.5 py-1 text-[11.5px] font-medium text-[#4C5459]"
          >
            {viewMode === 'day' ? '6天总览' : '单日排程'}
          </button>
          <button
            type="button"
            onClick={() => handleOpenAddModal(selectedDay.id)}
            className="btn-ink inline-flex items-center gap-1 rounded-[7px] px-2.5 py-1 text-[11.5px]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>添加</span>
          </button>
        </div>
      </div>

      {/* LEFT COLUMN: COMPACT ITINERARY WORKBENCH */}
      <aside
        className={`flex flex-col border-[#D8DBD4] bg-[#F2F3EE] md:h-full md:w-[390px] md:shrink-0 md:border-r lg:w-[450px] xl:w-[500px] ${
          mobilePane === 'map' ? 'hidden md:flex' : 'flex'
        }`}
      >
        {/* Workbench Top Controls (Desktop + Shared 6-Day Selector) */}
        <div className="shrink-0 border-b border-[#D8DBD4] bg-[#FFFFFF]">
          {/* Split-mode Switch + Primary Actions */}
          <div className="hidden items-center justify-between gap-3 border-b border-[#EFEFE9] px-4 py-2.5 md:flex">
            <div
              role="tablist"
              aria-label="行程浏览模式"
              className="inline-flex rounded-[8px] border border-[#DCE0D8] bg-[#F4F5F1] p-0.5 text-[12px]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'day'}
                onClick={() => {
                  setMapSelection(null);
                  setViewMode('day');
                }}
                className={`rounded-[6px] px-3 py-1 font-medium transition-colors ${
                  viewMode === 'day'
                    ? 'bg-[#171A1D] text-[#FFFFFF]'
                    : 'text-[#525A60] hover:text-[#171A1D]'
                }`}
              >
                单日排程
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'overview'}
                onClick={() => {
                  setMapSelection(null);
                  setViewMode('overview');
                }}
                className={`rounded-[6px] px-3 py-1 font-medium transition-colors ${
                  viewMode === 'overview'
                    ? 'bg-[#171A1D] text-[#FFFFFF]'
                    : 'text-[#525A60] hover:text-[#171A1D]'
                }`}
              >
                6天总览
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setFullPlanOpen((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-[7px] border px-2.5 py-1.5 text-[12px] font-medium transition-colors ${
                  fullPlanOpen
                    ? 'border-[#2B5972] bg-[#2B5972] text-[#FFFFFF]'
                    : 'border-[#C5D4DC] bg-[#F2F7FA] text-[#2B5972] hover:border-[#2B5972] hover:bg-[#E5F0F5]'
                }`}
                title="一键套用飞书实查 A / B / C / D 整趟 5 天方案"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>四方案</span>
              </button>
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="inline-flex items-center gap-1 rounded-[7px] border border-[#D8DBD4] bg-[#FFFFFF] px-2.5 py-1.5 text-[12px] text-[#4C5459] transition-colors hover:border-[#171A1D] hover:text-[#171A1D]"
              >
                <Search className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">画册选点</span>
                <span className="sm:hidden">选点</span>
              </button>
              <button
                id="primary-add-item"
                type="button"
                onClick={() => handleOpenAddModal(selectedDay.id)}
                className="btn-ink inline-flex items-center gap-1 rounded-[7px] px-2.5 py-1.5 text-[12px]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>添加</span>
              </button>
            </div>
          </div>

          {/* Compact 6-Day Strip */}
          <div
            role="tablist"
            aria-label="六日行程切换"
            className="grid grid-cols-6 divide-x divide-[#EFEFE9]"
          >
            {trip.days.map((day) => {
              const active = viewMode === 'day' && day.id === selectedDay.id;
              const isHazard = day.id === '2026-12-30' || day.id === '2027-01-03';
              const itemCount = day.items.length;
              return (
                <button
                  key={day.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => handleSwitchToDay(day.id)}
                  className={`relative flex flex-col items-center px-1 py-2.5 text-center transition-colors ${
                    active
                      ? 'bg-[#F4F6F2] text-[#171A1D]'
                      : 'bg-[#FFFFFF] text-[#525A60] hover:bg-[#F9FAF7] hover:text-[#171A1D]'
                  }`}
                >
                  {active && (
                    <span
                      className="absolute right-0 bottom-0 left-0 h-[2px] bg-[#171A1D]"
                      aria-hidden="true"
                    />
                  )}
                  <div className="flex items-center gap-1">
                    <span className="font-numeral text-[15px] leading-none font-normal tracking-[0.02em]">
                      {day.dateLabel.replace('/', '.')}
                    </span>
                    {isHazard && (
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-[#B4342B]"
                        title={
                          day.id === '2026-12-30' ? 'CX580 冬季准点率 44%' : '香港 55 分钟极速转机'
                        }
                      />
                    )}
                  </div>
                  <span
                    className={`mt-1 text-[10.5px] leading-none ${
                      day.isSpecial ? 'font-medium text-[#B4342B]' : 'text-[#616A70]'
                    }`}
                  >
                    {day.tag}
                  </span>
                  <span
                    className={`tabular mt-1 text-[10px] leading-none ${
                      itemCount > 0 ? 'font-medium text-[#2B5972]' : 'text-[#A0A7AC]'
                    }`}
                  >
                    {itemCount > 0 ? `${itemCount}项` : '待排'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* MOBILE COLLAPSIBLE MINI-MAP PREVIEW (in List Mode) */}
        <div className="border-b border-[#D8DBD4] bg-[#FFFFFF] md:hidden">
          <div className="flex items-center justify-between px-3.5 py-2 text-[12px]">
            <button
              type="button"
              onClick={() => setMobileMiniMapOpen((v) => !v)}
              className="inline-flex items-center gap-1.5 font-medium text-[#2B5972]"
            >
              <MapIcon className="h-3.5 w-3.5" />
              <span>
                {mobileMiniMapOpen ? '收起北海道地图' : '展开北海道地图'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setMobilePane('map')}
              className="inline-flex items-center gap-0.5 text-[#4C5459] hover:text-[#171A1D]"
            >
              <span>全屏选点</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
          {!isSplitLayout && mobilePane === 'list' && mobileMiniMapOpen && (
            <div className="h-[220px] w-full border-t border-[#ECEEE9]">
              <TripMapPane
                trip={trip}
                activeTraveler={activeTraveler}
                viewMode={viewMode}
                selectedDay={selectedDay}
                selection={mapSelection}
                onSelect={setMapSelection}
                onSelectDay={handleSwitchToDay}
                onPromoteWishlistToDay={onPromoteWishlistToDay}
                onToggleWishlistVote={onToggleWishlistVote}
                onEditTimelineItem={handleOpenEditModal}
                onDeleteTimelineItem={onDeleteItem}
                onOptimizeDayRoute={onOptimizeDayRoute}
                onApplyStarterRoute={onApplyStarterRoute}
                routePreview={activeMapPreview}
                onExitRoutePreview={handleExitRoutePreview}
                autoHideCandidatesNonce={autoHideCandidatesNonce}
                focusRequest={focusRequest}
                regionRequest={regionRequest}
                compactControls
              />
            </div>
          )}
        </div>

        {/* SCROLLABLE ITINERARY BODY */}
        <div
          ref={listScrollRef}
          className="alpine-scroll flex-1 overflow-y-auto px-3.5 py-4 sm:px-4"
        >
          {/* FEISHU 4 FULL-TRIP PLANS DECK (A / B / C / D) */}
          {(fullPlanOpen || (viewMode === 'overview' && totalScheduledNonFlights === 0)) && (() => {
            const activePlan =
              FULL_TRIP_PLANS.find((p) => p.id === selectedFullPlanId) || FULL_TRIP_PLANS[0];
            const planDaysList = trip.days.filter((d) => Boolean(activePlan.days[d.id]));

            return (
              <section className="mb-4 rounded-[12px] border border-[#C7D5DC] bg-[#F5F8FA] p-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Sparkles className="h-4 w-4 text-[#2B5972]" />
                      <h3 className="text-[13px] font-semibold text-[#171A1D]">
                        飞书实查 · 5天4晚整趟方案一键套用
                      </h3>
                      <span className="rounded-full bg-[#E4EEF3] px-2 py-0.5 text-[10.5px] font-medium text-[#2B5972]">
                        A / B / C / D 四选一
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11.5px] text-[#525A60]">
                      切换标签时右侧地图自动隔离预览并隐藏其余候选点；点击下方任意日期可单独预览该天路线
                    </p>
                  </div>
                  {fullPlanOpen && (
                    <button
                      type="button"
                      onClick={() => setFullPlanOpen(false)}
                      className="rounded p-1 text-[#616A70] hover:bg-[#E7EEF2] hover:text-[#171A1D]"
                      aria-label="收起四方案面板"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {/* 4 Plan Selector Tabs */}
                <div className="mt-2.5 grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                  {FULL_TRIP_PLANS.map((plan) => {
                    const isActive = plan.id === activePlan.id;
                    return (
                      <button
                        key={plan.id}
                        type="button"
                        onClick={() => {
                          setSelectedFullPlanId(plan.id);
                          setFullPlanSoloDayId(null);
                          setFullPlanOpen(true);
                        }}
                        className={`flex flex-col items-start rounded-[9px] border px-2.5 py-2 text-left transition-colors ${
                          isActive
                            ? 'border-[#171A1D] bg-[#171A1D] text-[#FFFFFF]'
                            : 'border-[#D5DFE4] bg-[#FFFFFF] text-[#171A1D] hover:border-[#2B5972]'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-1">
                          <span className="text-[12px] font-semibold">{plan.code}</span>
                          <span
                            className={`text-[10px] ${
                              isActive ? 'text-[#C8D8E0]' : 'text-[#2B5972]'
                            }`}
                          >
                            {plan.hotelMoves.split('（')[0]}
                          </span>
                        </div>
                        <span
                          className={`mt-0.5 line-clamp-1 text-[10.5px] ${
                            isActive ? 'text-[#E3ECEF]' : 'text-[#525A60]'
                          }`}
                        >
                          {plan.badge}
                        </span>
                      </button>
                    );
                  })}
                </div>

                {/* Selected Plan Detail Card */}
                <div className="mt-2.5 rounded-[10px] border border-[#DCE4E8] bg-[#FFFFFF] p-3">
                  <div className="flex flex-wrap items-center justify-between gap-1.5">
                    <div>
                      <p className="text-[13.5px] font-semibold text-[#171A1D]">
                        {activePlan.code} · {activePlan.title}
                      </p>
                      <p className="mt-0.5 text-[11.5px] text-[#525A60]">{activePlan.subtitle}</p>
                    </div>
                    <span className="rounded-full bg-[#EFF5F2] px-2 py-0.5 text-[10.5px] font-medium text-[#2B5C4D]">
                      {activePlan.feasibility}
                    </span>
                  </div>

                  {/* Budget & Hotel Summary */}
                  <div className="mt-2.5 grid grid-cols-1 gap-1.5 rounded-[8px] bg-[#F7F9F8] p-2.5 text-[11.5px] sm:grid-cols-2">
                    <div>
                      <span className="text-[#616A70]">2 人预算（房+交通+团）：</span>
                      <span className="font-medium text-[#171A1D]">
                        1间 {activePlan.budget1Room} / 2间 {activePlan.budget2Rooms}
                      </span>
                    </div>
                    <div>
                      <span className="text-[#616A70]">住宿策略：</span>
                      <span className="font-medium text-[#171A1D]">{activePlan.hotelMoves}</span>
                    </div>
                    <div className="sm:col-span-2">
                      <span className="text-[#616A70]">实查推荐酒店：</span>
                      <span className="text-[#3E474C]">{activePlan.hotelSummary}</span>
                    </div>
                    <div className="sm:col-span-2">
                      <span className="text-[#B4342B]">优先锁单：</span>
                      <span className="text-[#4C5459]">{activePlan.bookingFocus}</span>
                    </div>
                  </div>

                  {/* 5-Day Compact Preview (click any day row to solo-preview that day on the map) */}
                  <div className="mt-2.5 space-y-1.5">
                    {planDaysList.map((d) => {
                      const daySpec = activePlan.days[d.id];
                      const dayColor = DAY_ROUTE_COLORS[d.id] || '#2B5972';
                      const isSolo = fullPlanSoloDayId === d.id;
                      return (
                        <button
                          key={d.id}
                          type="button"
                          onClick={() => {
                            setFullPlanOpen(true);
                            setFullPlanSoloDayId((prev) => (prev === d.id ? null : d.id));
                          }}
                          className={`flex w-full items-start gap-2 rounded-[7px] border px-2.5 py-1.5 text-left text-[11px] transition-colors ${
                            isSolo
                              ? 'border-[#2B5972] bg-[#EDF4F8] ring-1 ring-[#2B5972]/20'
                              : 'border-[#EEF1EE] bg-[#FAFBF9] hover:border-[#C5D4DC]'
                          }`}
                          title={isSolo ? '点击恢复预览全部 5 天' : '点击在地图中仅看这一天的路线'}
                        >
                          <div className="flex shrink-0 items-center gap-1 pt-0.5">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: dayColor }}
                            />
                            <span className="font-numeral text-[12.5px] text-[#171A1D]">
                              {d.dateLabel.replace('/', '.')}
                            </span>
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1 text-[#2B5972]">
                              {daySpec.stops.map((st, idx) => {
                                const w = trip.wishlist.find((item) => item.id === st.wishId);
                                const shortTitle = w ? w.title.split(' · ')[0] : st.wishId;
                                return (
                                  <React.Fragment key={`${st.wishId}-${idx}`}>
                                    <span className="rounded bg-[#EDF3F6] px-1.5 py-0.5 text-[10.5px]">
                                      {st.time} {shortTitle}
                                    </span>
                                    {idx < daySpec.stops.length - 1 && (
                                      <span className="text-[#9AA5AC]">→</span>
                                    )}
                                  </React.Fragment>
                                );
                              })}
                            </div>
                          </div>
                          <span className="shrink-0 pt-0.5 text-[10px] font-medium text-[#2B5972]">
                            {isSolo ? '独显中' : '单看'}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Action Footer */}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#EFEFE9] pt-2.5">
                    <a
                      href="https://my.feishu.cn/wiki/TIQxwxK96iFiNkkXCqQcpSBRnne"
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-[11.5px] text-[#2B5972] hover:underline"
                    >
                      <span>查看飞书图文详版</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        onApplyFullTripPlan(activePlan.id);
                        setFullPlanOpen(false);
                        setFullPlanSoloDayId(null);
                        setAutoHideCandidatesNonce((n) => n + 1);
                        setViewMode('overview');
                        if (activePlan.id === 'plan-c') {
                          triggerRegionJump('far');
                        } else {
                          triggerRegionJump('all');
                        }
                      }}
                      className="btn-ink inline-flex items-center gap-1.5 rounded-[8px] px-3.5 py-1.5 text-[12px] font-medium"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      <span>一键生成整趟「{activePlan.code}」（全 5 天）</span>
                    </button>
                  </div>
                </div>
              </section>
            );
          })()}

          {viewMode === 'overview' ? (
            /* ================= 6-DAY OVERVIEW DIGEST ================= */
            <div className="space-y-3 pb-4">
              <div className="flex items-center justify-between px-0.5">
                <div>
                  <h2 className="font-editorial text-[19px] font-normal text-[#171A1D]">
                    六日全览 · 2026.12.30 – 01.04
                  </h2>
                  <p className="mt-0.5 text-[12px] text-[#616A70]">
                    已排 {totalScheduledNonFlights} 个游玩节点 · 点击任意日期进入编辑，或点地点定位地图
                  </p>
                </div>
              </div>

              {trip.days.map((day) => {
                const dayColor = DAY_ROUTE_COLORS[day.id] || '#2B5972';
                const isHazard = day.id === '2026-12-30' || day.id === '2027-01-03';
                return (
                  <section
                    key={day.id}
                    className="overflow-hidden rounded-[12px] border border-[#D8DBD4] bg-[#FFFFFF]"
                  >
                    <div className="flex items-center justify-between gap-2 border-b border-[#EFEFE9] bg-[#F8F9F6] px-3.5 py-2.5">
                      <button
                        type="button"
                        onClick={() => handleSwitchToDay(day.id)}
                        className="flex min-w-0 items-center gap-2 text-left"
                      >
                        <span
                          className="h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: dayColor }}
                        />
                        <span className="font-numeral text-[17px] leading-none text-[#171A1D]">
                          {day.dateLabel.replace('/', '.')}
                        </span>
                        <span className="text-[12px] text-[#525A60]">{day.weekday}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10.5px] ${
                            day.isSpecial || isHazard
                              ? 'bg-[#FCF4F2] font-medium text-[#B4342B]'
                              : 'bg-[#ECEEE8] text-[#4C5459]'
                          }`}
                        >
                          {day.tag}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleSwitchToDay(day.id)}
                        className="inline-flex shrink-0 items-center gap-0.5 text-[11.5px] font-medium text-[#2B5972] hover:underline"
                      >
                        <span>排程</span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="px-3.5 py-2.5">
                      <p className="text-[12px] font-medium text-[#4C5459]">{day.themeTitle}</p>

                      {day.items.length === 0 ? (
                        <button
                          type="button"
                          onClick={() => handleSwitchToDay(day.id)}
                          className="mt-2 flex w-full items-center justify-between rounded-[8px] border border-dashed border-[#D4D7CE] bg-[#FAFBF8] px-3 py-2 text-[12px] text-[#616A70] transition-colors hover:border-[#2B5972] hover:text-[#171A1D]"
                        >
                          <span>这一天留白待排</span>
                          <span className="text-[#2B5972]">去地图选点 →</span>
                        </button>
                      ) : (
                        <ul className="mt-2 divide-y divide-[#F2F3EE]">
                          {day.items.map((item) => {
                            const coords = resolveTimelineItemCoords(item, trip.wishlist);
                            const isSelected =
                              mapSelection?.type === 'timeline' &&
                              mapSelection.dayId === day.id &&
                              mapSelection.itemId === item.id;
                            return (
                              <li key={item.id}>
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (coords) {
                                      setMapSelection({
                                        type: 'timeline',
                                        dayId: day.id,
                                        itemId: item.id,
                                      });
                                      focusPlaceOnMap(coords.lat, coords.lng, 14);
                                    } else {
                                      handleSwitchToDay(day.id);
                                    }
                                  }}
                                  className={`flex w-full items-center justify-between gap-2 rounded-[6px] px-1.5 py-1.5 text-left transition-colors ${
                                    isSelected ? 'bg-[#EEF4F7]' : 'hover:bg-[#F7F8F5]'
                                  }`}
                                >
                                  <div className="flex min-w-0 items-center gap-2">
                                    <span className="font-numeral w-[42px] shrink-0 text-[13.5px] text-[#525A60]">
                                      {item.time}
                                    </span>
                                    <span className="truncate text-[13px] font-medium text-[#171A1D]">
                                      {item.title}
                                    </span>
                                  </div>
                                  <div className="flex shrink-0 items-center gap-1.5 text-[11px] text-[#616A70]">
                                    {item.area && item.area !== '其他' && (
                                      <span>{item.area}</span>
                                    )}
                                    {coords && <MapPin className="h-3 w-3 text-[#2B5972]" />}
                                  </div>
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  </section>
                );
              })}
            </div>
          ) : (
            /* ================= SINGLE-DAY PLANNING MODE ================= */
            <div key={selectedDay.id} className="folio-settle space-y-3.5 pb-4">
              {/* Compact Day Title & Theme Editor */}
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <h2 className="font-editorial text-[21px] leading-tight font-normal text-[#171A1D]">
                      {selectedDay.fullDate} · {selectedDay.weekday}
                    </h2>
                    <span
                      className={`text-[11.5px] font-medium ${
                        selectedDay.isSpecial || isHazardDay
                          ? 'text-[#B4342B]'
                          : 'text-[#2B5972]'
                      }`}
                    >
                      DAY 0{selectedDay.dayNumber} · {selectedDay.tag}
                    </span>
                  </div>

                  {editingTheme ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        onUpdateDayMeta(selectedDay.id, {
                          themeTitle: themeDraft.trim() || selectedDay.themeTitle,
                        });
                        setEditingTheme(false);
                      }}
                      className="mt-1.5 flex items-center gap-2"
                    >
                      <input
                        type="text"
                        value={themeDraft}
                        onChange={(e) => setThemeDraft(e.target.value)}
                        autoFocus
                        className="folio-input min-w-0 flex-1 py-0.5 text-[13px]"
                      />
                      <button
                        type="submit"
                        className="shrink-0 text-[12px] font-medium text-[#2B5972] hover:underline"
                      >
                        保存
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setThemeDraft(selectedDay.themeTitle);
                          setEditingTheme(false);
                        }}
                        className="shrink-0 text-[12px] text-[#616A70]"
                      >
                        取消
                      </button>
                    </form>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setEditingTheme(true)}
                      className="group mt-1 inline-flex items-center gap-1.5 text-left text-[13px] text-[#4C5459] hover:text-[#171A1D]"
                    >
                      <span>{selectedDay.themeTitle}</span>
                      <Edit3 className="h-3 w-3 opacity-0 transition-opacity group-hover:opacity-70" />
                    </button>
                  )}
                </div>

                {/* Reorder + Drawer trigger */}
                <div className="flex shrink-0 items-center gap-1.5">
                  {selectedDay.items.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setReordering((v) => !v)}
                      aria-pressed={reordering}
                      className={`inline-flex h-8 items-center gap-1 rounded-[7px] border px-2.5 text-[11.5px] transition-colors ${
                        reordering
                          ? 'border-[#171A1D] bg-[#171A1D] text-[#FFFFFF]'
                          : 'border-[#D8DBD4] bg-[#FFFFFF] text-[#4C5459] hover:border-[#171A1D]'
                      }`}
                    >
                      <ArrowUpDown className="h-3 w-3" />
                      <span>{reordering ? '完成' : '排序'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDrawerOpen(true)}
                    className="inline-flex h-8 items-center rounded-[7px] border border-[#D8DBD4] bg-[#FFFFFF] px-2.5 text-[11.5px] text-[#171A1D] md:hidden"
                  >
                    画册
                  </button>
                </div>
              </div>

              {/* Route Summary Pill when >=2 stops have coordinates */}
              {dayGeoMeta.totalStops >= 2 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-[#DCE4E8] bg-[#F2F6F8] px-3 py-2 text-[12px] text-[#2B5972]">
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <Route className="h-3.5 w-3.5 shrink-0" />
                    当日路径：{dayGeoMeta.totalStops} 站 · 直线跨度{' '}
                    {dayGeoMeta.totalKm < 1
                      ? `${Math.round(dayGeoMeta.totalKm * 1000)} m`
                      : `${dayGeoMeta.totalKm.toFixed(1)} km`}
                  </span>
                  <div className="flex items-center gap-2">
                    {selectedDay.items.filter((i) => i.kind !== 'flight').length >= 3 && (
                      <button
                        type="button"
                        onClick={() => onOptimizeDayRoute(selectedDay.id)}
                        className="inline-flex items-center gap-1 rounded-[6px] bg-[#FFFFFF] px-2 py-0.5 text-[11px] font-medium text-[#2B5972] shadow-[0_1px_2px_rgba(23,26,29,0.06)] hover:bg-[#E7F0F4]"
                      >
                        <Sparkles className="h-3 w-3" />
                        <span>优化顺路</span>
                      </button>
                    )}
                    {(() => {
                      const routeStops = selectedDay.items
                        .map((i) => {
                          const g = dayGeoMeta.itemMap[i.id];
                          return g ? { id: i.id, title: i.title, lat: g.lat, lng: g.lng } : null;
                        })
                        .filter(
                          (x): x is { id: string; title: string; lat: number; lng: number } =>
                            Boolean(x),
                        );
                      const dirUrl = buildDayGoogleMapsDirUrl(routeStops);
                      if (!dirUrl) return null;
                      return (
                        <a
                          href={dirUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#171A1D] hover:underline"
                        >
                          <span>导航</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      );
                    })()}
                  </div>
                </div>
              )}

              {/* Xiaohongshu Curated Multi-Route Presets Card */}
              {(() => {
                const presets = DAY_ROUTE_PRESETS[selectedDay.id];
                if (!presets || presets.length === 0) return null;
                const nonFlightCount = selectedDay.items.filter((i) => i.kind !== 'flight').length;
                const isExpanded = nonFlightCount === 0 || routePickerOpen;
                const activePreset =
                  presets.find((p) => p.id === selectedPresetByDay[selectedDay.id]) || presets[0];

                if (!isExpanded) {
                  return (
                    <button
                      type="button"
                      onClick={() => setRoutePickerOpen(true)}
                      className="flex w-full items-center justify-between rounded-[10px] border border-[#DCE0D8] bg-[#F7F9F8] px-3 py-2 text-left text-[12px] text-[#2B5972] transition-colors hover:border-[#2B5972] hover:bg-[#EFF5F7]"
                    >
                      <span className="inline-flex items-center gap-1.5 font-medium">
                        <Route className="h-3.5 w-3.5 shrink-0" />
                        <span>小红书实测路线库 · {presets.length} 套主题方案可切换</span>
                      </span>
                      <span className="text-[11px] text-[#616A70]">展开挑路线</span>
                    </button>
                  );
                }

                return (
                  <div className="rounded-[12px] border border-[#C9D8E0] bg-[#F3F7F9] p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 text-[12.5px] font-medium text-[#171A1D]">
                        <Route className="h-4 w-4 shrink-0 text-[#2B5972]" />
                        <span>小红书实测路线模板（{presets.length} 套可选）</span>
                      </div>
                      {nonFlightCount > 0 && (
                        <button
                          type="button"
                          onClick={() => setRoutePickerOpen(false)}
                          className="text-[11px] text-[#616A70] hover:text-[#171A1D]"
                        >
                          收起
                        </button>
                      )}
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      {presets.map((preset) => {
                        const isActive = preset.id === activePreset.id;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => {
                              setSelectedPresetByDay((prev) => ({
                                ...prev,
                                [selectedDay.id]: preset.id,
                              }));
                              setPreviewingDayPreset(true);
                            }}
                            className={`inline-flex items-center gap-1 rounded-[7px] border px-2.5 py-1 text-[11.5px] transition-colors ${
                              isActive
                                ? 'border-[#2B5972] bg-[#2B5972] font-medium text-[#FFFFFF]'
                                : 'border-[#D1DCE2] bg-[#FFFFFF] text-[#3E474C] hover:border-[#2B5972]'
                            }`}
                          >
                            <span
                              className={`rounded px-1 py-0.2 text-[10px] ${
                                isActive
                                  ? 'bg-[#FFFFFF]/20 text-[#FFFFFF]'
                                  : 'bg-[#EEF4F7] text-[#2B5972]'
                              }`}
                            >
                              {preset.badge}
                            </span>
                            <span className="max-w-[200px] truncate">{preset.title}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div className="mt-2.5 rounded-[9px] border border-[#DCE5EA] bg-[#FFFFFF]/90 p-2.5">
                      <p className="text-[12.5px] font-medium text-[#171A1D]">{activePreset.title}</p>
                      <p className="mt-1 text-[11.5px] leading-[1.55] text-[#4C5459]">
                        {activePreset.summary}
                      </p>
                      <div className="mt-2 flex flex-wrap items-center gap-1 text-[11px] text-[#2B5972]">
                        {activePreset.stops.map((stop, idx) => {
                          const wish = trip.wishlist.find((w) => w.id === stop.wishId);
                          const shortName = wish ? wish.title.split(' · ')[0] : stop.wishId;
                          return (
                            <React.Fragment key={stop.wishId}>
                              <span className="rounded-[5px] bg-[#EEF4F7] px-1.5 py-0.5">
                                {stop.time} {shortName}
                              </span>
                              {idx < activePreset.stops.length - 1 && (
                                <span className="text-[#9AA5AC]">→</span>
                              )}
                            </React.Fragment>
                          );
                        })}
                      </div>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] text-[#2B5972]">
                        {previewingDayPreset || routePickerOpen
                          ? '地图已隔离预览此路线并隐藏其余点（可随时退出预览）'
                          : nonFlightCount > 0
                            ? '切换会保留航班并替换当日站点（支持一键撤销）'
                            : '点击上方路线或「地图预览」可先独显路线再决定'}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            if (previewingDayPreset || routePickerOpen) {
                              setPreviewingDayPreset(false);
                              setRoutePickerOpen(false);
                            } else {
                              setPreviewingDayPreset(true);
                            }
                          }}
                          className={`inline-flex shrink-0 items-center gap-1 rounded-[8px] border px-2.5 py-1.5 text-[11.5px] font-medium transition-colors ${
                            previewingDayPreset || routePickerOpen
                              ? 'border-[#2B5972] bg-[#2B5972] text-[#FFFFFF]'
                              : 'border-[#C5D4DC] bg-[#FFFFFF] text-[#2B5972] hover:border-[#2B5972]'
                          }`}
                        >
                          <MapIcon className="h-3.5 w-3.5" />
                          <span>{previewingDayPreset || routePickerOpen ? '退出预览' : '地图预览'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onApplyStarterRoute(selectedDay.id, activePreset.id);
                            setRoutePickerOpen(false);
                            setPreviewingDayPreset(false);
                            setAutoHideCandidatesNonce((n) => n + 1);
                          }}
                          className="btn-ink inline-flex shrink-0 items-center gap-1 rounded-[8px] px-3 py-1.5 text-[12px] font-medium"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>{nonFlightCount > 0 ? '切换此路线' : '一键生成路径'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* Holiday / Flight Risk Banner */}
              {selectedDay.holidayTip && (
                <div
                  className={`flex items-start gap-2 rounded-[10px] border px-3 py-2.5 text-[12px] leading-[1.6] ${
                    isHazardDay
                      ? 'border-[#E7CFCB] bg-[#FCF4F2] text-[#9E2B23]'
                      : 'border-[#DCE0D8] bg-[#FFFFFF] text-[#4C5459]'
                  }`}
                >
                  {isHazardDay && (
                    <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B4342B]" />
                  )}
                  <span>{selectedDay.holidayTip}</span>
                </div>
              )}

              {/* Itinerary Items or Smart Geographic Empty State */}
              {selectedDay.items.length === 0 ? (
                <div className="space-y-3.5">
                  {/* Guided Region Jump Card */}
                  <div className="rounded-[12px] border border-[#D8DBD4] bg-[#FFFFFF] p-4">
                    <div className="flex items-center gap-1.5 text-[13px] font-medium text-[#171A1D]">
                      <Compass className="h-4 w-4 text-[#2B5972]" />
                      <span>先选一个片区，在地图上摸清位置</span>
                    </div>
                    <p className="mt-1 text-[12px] leading-[1.6] text-[#616A70]">
                      点下方片区让地图飞过去，直接点地图里的彩色圆点就能看介绍、算距离并一键排入{' '}
                      {selectedDay.dateLabel}。
                    </p>

                    <div className="mt-3 grid grid-cols-2 gap-2">
                      {QUICK_REGION_CARDS.map((card) => (
                        <button
                          key={card.regionId}
                          type="button"
                          onClick={() => triggerRegionJump(card.regionId)}
                          className="flex flex-col items-start rounded-[10px] border border-[#E2E4DF] bg-[#F8F9F6] px-3 py-2.5 text-left transition-colors hover:border-[#2B5972] hover:bg-[#F2F6F8]"
                        >
                          <div className="flex w-full items-center justify-between gap-1">
                            <span className="text-[13px] font-medium text-[#171A1D]">
                              {card.title}
                            </span>
                            <span className="tabular text-[10.5px] text-[#2B5972]">
                              {areaCounts[card.area] || 0} 点
                            </span>
                          </div>
                          <span className="mt-0.5 text-[11px] text-[#616A70]">{card.hint}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Quick Starter Suggestions matching the day */}
                  <div className="rounded-[12px] border border-[#D8DBD4] bg-[#FFFFFF] p-4">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#171A1D]">
                        <Sparkles className="h-3.5 w-3.5 text-[#2B5972]" />
                        <span>适合 {selectedDay.dateLabel} 的顺路候选</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setDrawerOpen(true)}
                        className="text-[11.5px] text-[#2B5972] hover:underline"
                      >
                        搜索全部 {trip.wishlist.length} 个 →
                      </button>
                    </div>

                    <ul className="mt-2.5 divide-y divide-[#F0F2ED]">
                      {starterSuggestions.map((wish) => {
                        const coords = resolveWishlistCoords(wish);
                        return (
                          <li
                            key={wish.id}
                            className="flex items-center justify-between gap-2.5 py-2.5 first:pt-1 last:pb-0"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setMapSelection({ type: 'wishlist', wishId: wish.id });
                                focusPlaceOnMap(coords.lat, coords.lng, 15);
                              }}
                              className="min-w-0 flex-1 text-left"
                            >
                              <p className="truncate text-[13px] font-medium text-[#171A1D] hover:text-[#2B5972]">
                                {wish.title}
                              </p>
                              <p className="mt-0.5 truncate text-[11px] text-[#616A70]">
                                {wish.area} · {coords.stationHint}
                                {wish.votes.length === 2 ? ' · 双方心动' : ''}
                              </p>
                            </button>
                            <button
                              type="button"
                              onClick={() => onPromoteWishlistToDay(wish, selectedDay.id)}
                              className="shrink-0 rounded-[7px] border border-[#D8DBD4] bg-[#F8F9F6] px-2.5 py-1 text-[11.5px] font-medium text-[#171A1D] transition-colors hover:border-[#171A1D] hover:bg-[#171A1D] hover:text-[#FFFFFF]"
                            >
                              + 排入
                            </button>
                          </li>
                        );
                      })}
                    </ul>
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
                    <div>
                      {selectedDay.items.map((item, idx) => {
                        const geo = dayGeoMeta.itemMap[item.id];
                        const isSelected =
                          mapSelection?.type === 'timeline' &&
                          mapSelection.dayId === selectedDay.id &&
                          mapSelection.itemId === item.id;
                        const prevItem = idx > 0 ? selectedDay.items[idx - 1] : null;
                        const isTransferLinked =
                          prevItem?.kind === 'flight' && Boolean(prevItem.flight?.transferAfter);

                        return (
                          <React.Fragment key={item.id}>
                            {/* Distance / Winter Transit Connector between geocoded stops */}
                            {idx > 0 && !isTransferLinked && (
                              <div className="flex items-center gap-2 py-1.5 pl-4">
                                <span
                                  className="h-4 w-px border-l border-dashed border-[#B7BDB5]"
                                  aria-hidden="true"
                                />
                                {geo?.fromPrev ? (
                                  <span
                                    className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] ${
                                      geo.fromPrev.isLongHop
                                        ? 'bg-[#FCF4F2] font-medium text-[#9E2B23]'
                                        : 'bg-[#E9ECE7] text-[#4C5459]'
                                    }`}
                                  >
                                    <span>{geo.fromPrev.distanceText}</span>
                                    <span className="opacity-50">·</span>
                                    <span>{geo.fromPrev.modeText}</span>
                                  </span>
                                ) : (
                                  <span className="text-[10.5px] text-[#8B9398]">下一节点</span>
                                )}
                              </div>
                            )}

                            <SortableTimelineNode
                              item={item}
                              index={idx}
                              total={selectedDay.items.length}
                              mapSeq={geo?.seq}
                              stationHint={geo?.stationHint}
                              isSelectedOnMap={isSelected}
                              reordering={reordering}
                              trip={trip}
                              onFocusOnMap={() => {
                                if (!geo) return;
                                setMapSelection({
                                  type: 'timeline',
                                  dayId: selectedDay.id,
                                  itemId: item.id,
                                });
                                focusPlaceOnMap(geo.lat, geo.lng, 15);
                              }}
                              onEdit={(target) => handleOpenEditModal(selectedDay.id, target)}
                              onDelete={(id) => onDeleteItem(selectedDay.id, id)}
                              onMoveStep={(id, dir) => onMoveItemStep(selectedDay.id, id, dir)}
                              onUpdateFlightMeta={(id, patch) =>
                                onUpdateFlightMeta(selectedDay.id, id, patch)
                              }
                            />
                          </React.Fragment>
                        );
                      })}
                    </div>
                  </SortableContext>
                </DndContext>
              )}

              {/* Compact Shared Day Memo */}
              <div className="rounded-[12px] border border-[#D8DBD4] bg-[#FFFFFF] px-3.5 py-3">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="day-shared-note"
                    className="text-[12px] font-medium text-[#4C5459]"
                  >
                    当日共同备忘
                  </label>
                  {noteDraft !== selectedDay.sharedNote && (
                    <button
                      type="button"
                      onClick={() => onUpdateDayMeta(selectedDay.id, { sharedNote: noteDraft })}
                      className="text-[11.5px] font-medium text-[#2B5972] hover:underline"
                    >
                      保存备忘
                    </button>
                  )}
                </div>
                <textarea
                  id="day-shared-note"
                  rows={2}
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  onBlur={() => {
                    if (noteDraft !== selectedDay.sharedNote) {
                      onUpdateDayMeta(selectedDay.id, { sharedNote: noteDraft });
                    }
                  }}
                  placeholder={`记下 ${selectedDay.fullDate} 的餐厅预约、末班车或穿衣提醒…`}
                  className="mt-1.5 w-full resize-none bg-transparent text-[12.5px] leading-[1.65] text-[#171A1D] placeholder:text-[#8A9297] focus:outline-none"
                />
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* RIGHT COLUMN: PERMANENT INTERACTIVE HOKKAIDO MAP (Split >= md) / FULL-SCREEN MAP (Mobile 'map' tab) */}
      {(isSplitLayout || mobilePane === 'map') && (
        <section
          aria-label="北海道互动路线地图"
          className={`relative isolate z-0 min-w-0 flex-1 ${
            !isSplitLayout
              ? 'h-[calc(100vh-180px)] min-h-[460px] w-full'
              : 'h-full min-h-[480px]'
          }`}
        >
          <TripMapPane
            trip={trip}
            activeTraveler={activeTraveler}
            viewMode={viewMode}
            selectedDay={selectedDay}
            selection={mapSelection}
            onSelect={setMapSelection}
            onSelectDay={handleSwitchToDay}
            onPromoteWishlistToDay={onPromoteWishlistToDay}
            onToggleWishlistVote={onToggleWishlistVote}
            onEditTimelineItem={handleOpenEditModal}
            onDeleteTimelineItem={onDeleteItem}
            onOptimizeDayRoute={onOptimizeDayRoute}
            onApplyStarterRoute={onApplyStarterRoute}
            routePreview={activeMapPreview}
            onExitRoutePreview={handleExitRoutePreview}
            autoHideCandidatesNonce={autoHideCandidatesNonce}
            focusRequest={focusRequest}
            regionRequest={regionRequest}
          />
        </section>
      )}

      {/* SLIDE-OVER CANDIDATE DRAWER (Search & Locate all curated places) */}
      {drawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-[#101418]/40 backdrop-blur-[2px]"
          onClick={() => setDrawerOpen(false)}
        >
          <aside
            role="dialog"
            aria-modal="true"
            aria-label="从精选画册排入当日"
            onClick={(e) => e.stopPropagation()}
            className="flex h-full w-full max-w-[440px] flex-col bg-[#FFFFFF] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#E2E4DF] px-5 py-4">
              <div>
                <h3 className="font-editorial text-[20px] font-normal text-[#171A1D]">
                  选点排入 {selectedDay.dateLabel}
                </h3>
                <p className="mt-0.5 text-[11.5px] text-[#616A70]">
                  点击「定位」会在地图高亮该点，点击「+ 排入」直接加入当天
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="关闭候选面板"
                className="inline-flex h-8 w-8 items-center justify-center rounded-[7px] text-[#525A60] hover:bg-[#ECEEE8] hover:text-[#171A1D]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="border-b border-[#E2E4DF] px-5 py-3">
              <input
                type="search"
                value={drawerQuery}
                onChange={(e) => setDrawerQuery(e.target.value)}
                placeholder="搜索地名、日文名、温泉、拉面、小樽…"
                className="folio-input w-full py-1.5 text-[13px] focus:outline-none"
              />
              <div className="no-scrollbar mt-2.5 flex items-center gap-3 overflow-x-auto text-[12px]">
                {(['全部', '双方心动', '札幌', '小樽', '定山溪', '登别', '新千岁', '近郊'] as const).map(
                  (area) => {
                    const active = quickArea === area;
                    return (
                      <button
                        key={area}
                        type="button"
                        onClick={() => setQuickArea(area)}
                        className={`shrink-0 pb-1 transition-colors ${
                          active
                            ? 'border-b border-[#171A1D] font-medium text-[#171A1D]'
                            : 'text-[#616A70] hover:text-[#171A1D]'
                        }`}
                      >
                        {area}
                      </button>
                    );
                  },
                )}
              </div>
            </div>

            <div className="alpine-scroll flex-1 overflow-y-auto px-5 py-2">
              {drawerCandidates.length === 0 ? (
                <p className="py-12 text-center text-[13px] text-[#616A70]">
                  未找到匹配的候选地点
                </p>
              ) : (
                <div className="divide-y divide-[#EFEFE9]">
                  {drawerCandidates.map((wish) => {
                    const voted = wish.votes.includes(activeTraveler);
                    const scheduledLabel = wish.scheduledDayId
                      ? dayDateLookup[wish.scheduledDayId]
                      : null;
                    const scene = getWishlistScene(wish.id, wish.area, wish.category);
                    const coords = resolveWishlistCoords(wish);
                    return (
                      <div key={wish.id} className="flex items-start gap-3 py-3">
                        <div className="h-14 w-14 shrink-0 overflow-hidden rounded-[8px] bg-[#ECEEE8]">
                          <ScenePicture
                            scene={scene}
                            variant="card"
                            alt={wish.title}
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[13.5px] font-medium text-[#171A1D]">
                            {wish.title}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] text-[#616A70]">
                            {wish.area} · {wish.category} · {coords.stationHint}
                          </p>
                          {wish.holidayNote && (
                            <p className="mt-1 line-clamp-1 text-[11px] text-[#B4342B]">
                              {wish.holidayNote}
                            </p>
                          )}
                          <div className="mt-2 flex items-center gap-3 text-[11.5px]">
                            <button
                              type="button"
                              onClick={() => {
                                setMapSelection({ type: 'wishlist', wishId: wish.id });
                                focusPlaceOnMap(coords.lat, coords.lng, 15);
                                setDrawerOpen(false);
                                setMobilePane('map');
                              }}
                              className="inline-flex items-center gap-1 text-[#2B5972] hover:underline"
                            >
                              <MapPin className="h-3 w-3" />
                              <span>地图定位</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => onToggleWishlistVote(wish.id)}
                              className={`inline-flex items-center gap-1 ${
                                voted ? 'text-[#B4342B]' : 'text-[#616A70] hover:text-[#171A1D]'
                              }`}
                            >
                              <Heart className={`h-3 w-3 ${voted ? 'fill-current' : ''}`} />
                              <span>{wish.votes.length === 2 ? '双方心动' : '心动'}</span>
                            </button>

                            {scheduledLabel ? (
                              <span className="ml-auto inline-flex items-center gap-1 text-[#2B5C4D]">
                                <Check className="h-3 w-3" />
                                已排 {scheduledLabel}
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => onPromoteWishlistToDay(wish, selectedDay.id)}
                                className="btn-ink ml-auto rounded-[6px] px-2.5 py-1 text-[11px]"
                              >
                                + 排入
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-[#E2E4DF] bg-[#F8F9F6] px-5 py-3 text-[12px]">
              <span className="text-[#616A70]">共 {drawerCandidates.length} 个地点</span>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  onJumpToWishlist();
                }}
                className="font-medium text-[#2B5972] hover:underline"
              >
                去完整画册页 →
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* ADD / EDIT TIMELINE ITEM MODAL */}
      <TimelineItemModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        days={trip.days}
        currentDayId={modalTargetDayId}
        initialItem={editingItem}
        onSave={onSaveItem}
      />
    </div>
  );
};
