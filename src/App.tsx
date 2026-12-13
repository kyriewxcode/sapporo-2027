import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { arrayMove } from '@dnd-kit/sortable';
import { INITIAL_TRIP_STATE, mergeCuratedWishlist } from './data/initialTrip';
import { resolveWishlistCoords } from './data/placeCoords';
import {
  DAY_ROUTE_PRESETS,
  DAY_STARTER_ROUTES,
  FULL_TRIP_PLANS,
  optimizeDayItemsOrder,
} from './lib/routePlanner';
import {
  absorbInviteHash,
  loadLocalCache,
  loadSyncConfig,
  pullTripState,
  pushTripState,
  saveLocalCache,
  saveSyncConfig,
} from './lib/sync';
import type {
  ChecklistItem,
  FlightDetails,
  ReservationItem,
  SyncConfig,
  TimelineItem,
  TimelineItemKind,
  TravelerId,
  TripDay,
  TripState,
  WishlistItem,
} from './types/trip';
import { AppShell, type TabKey } from './components/AppShell';
import { TimelineView } from './components/TimelineView';
import { WishlistView } from './components/WishlistView';
import { VaultView } from './components/VaultView';
import { ChecklistView } from './components/ChecklistView';
import { SyncModal } from './components/SyncModal';
import { TravelerModal } from './components/TravelerModal';

const ACTIVE_TRAVELER_KEY = 'sapporo_2027_active_traveler_v1';

function createId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function mapWishCategoryToTimelineKind(cat: WishlistItem['category']): TimelineItemKind {
  switch (cat) {
    case '美食':
      return 'food';
    case '温泉':
      return 'onsen';
    case '伴手礼':
      return 'shopping';
    default:
      return 'spot';
  }
}

function suggestNextTime(day: TripDay): string {
  const nonFlights = day.items.filter((i) => i.kind !== 'flight');
  if (day.id === '2026-12-30' && nonFlights.length === 0) return '17:30';
  if (day.id === '2027-01-03' && nonFlights.length === 0) return '11:00';
  if (nonFlights.length === 0) return '10:00';
  const lastTime = nonFlights[nonFlights.length - 1].time;
  const match = /^(\d{2}):(\d{2})$/.exec(lastTime);
  if (!match) return '14:00';
  const nextHour = Math.min(22, Number(match[1]) + 2);
  return `${String(nextHour).padStart(2, '0')}:${match[2]}`;
}

export function App() {
  const [trip, setTrip] = useState<TripState>(() => {
    const cached = loadLocalCache();
    return cached ? mergeCuratedWishlist(cached) : INITIAL_TRIP_STATE;
  });
  const [activeTraveler, setActiveTraveler] = useState<TravelerId>(() => {
    try {
      const saved = localStorage.getItem(ACTIVE_TRAVELER_KEY);
      if (saved === 'a' || saved === 'b') return saved;
    } catch {
      // ignore
    }
    return 'a';
  });
  const [activeTab, setActiveTab] = useState<TabKey>('timeline');
  const [selectedDayId, setSelectedDayId] = useState<string>('2026-12-30');
  const [syncConfig, setSyncConfig] = useState<SyncConfig>(() => {
    const invited = absorbInviteHash();
    return invited || loadSyncConfig();
  });
  const [syncStatus, setSyncStatus] = useState<'synced' | 'syncing' | 'local' | 'error'>('syncing');
  const [syncBackendLabel, setSyncBackendLabel] = useState<string>('连接中');
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [travelerModalOpen, setTravelerModalOpen] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    actionLabel?: string;
    onAction?: () => void;
  } | null>(null);

  const pushTimerRef = useRef<number | null>(null);
  const isPushingRef = useRef(false);
  const tripRef = useRef(trip);
  tripRef.current = trip;

  const showToast = useCallback(
    (message: string, action?: { label: string; onClick: () => void }) => {
      setToast({
        message,
        actionLabel: action?.label,
        onAction: action?.onClick,
      });
    },
    [],
  );

  useEffect(() => {
    if (!toast) return;
    const duration = toast.actionLabel ? 4200 : 2400;
    const t = window.setTimeout(() => setToast(null), duration);
    return () => window.clearTimeout(t);
  }, [toast]);

  const handleSelectTab = useCallback(
    (tab: TabKey) => {
      if (tab === activeTab) {
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }
      setActiveTab(tab);
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    },
    [activeTab],
  );

  const handleSelectTraveler = (id: TravelerId) => {
    setActiveTraveler(id);
    try {
      localStorage.setItem(ACTIVE_TRAVELER_KEY, id);
    } catch {
      // ignore
    }
    showToast(`已切换为 ${trip.travelers[id].name} 编辑视角`);
  };

  const formatBackendName = (backend: string): string => {
    switch (backend) {
      case 'upstash-kv':
      case 'upstash-direct':
        return '云端已同步';
      case 'local-file':
      case 'node-file':
        return '服务已同步';
      default:
        return '本地保存';
    }
  };

  const syncFromRemote = useCallback(
    async (cfg: SyncConfig, silent = false) => {
      if (isPushingRef.current) return;
      if (!silent) setSyncStatus('syncing');
      const res = await pullTripState(cfg);
      if (!res.ok) {
        setSyncStatus('error');
        setSyncBackendLabel('离线缓存');
        return;
      }
      if (!res.configured) {
        setSyncStatus('local');
        setSyncBackendLabel('本地保存');
        return;
      }
      setSyncStatus('synced');
      setSyncBackendLabel(formatBackendName(res.backend));

      if (res.data) {
        const hydrated = mergeCuratedWishlist(res.data);
        if (hydrated.version > tripRef.current.version || hydrated.wishlist.length > tripRef.current.wishlist.length) {
          setTrip(hydrated);
          saveLocalCache(hydrated);
          if (silent && hydrated.updatedBy !== 'system' && hydrated.updatedBy !== activeTraveler) {
            const partnerName = hydrated.travelers?.[hydrated.updatedBy]?.name || '旅伴';
            showToast(`${partnerName} 刚刚更新了行程`);
          }
        }
      } else {
        isPushingRef.current = true;
        const seeded = await pushTripState(cfg, tripRef.current);
        isPushingRef.current = false;
        if (seeded.ok && seeded.data) {
          setTrip(seeded.data);
          saveLocalCache(seeded.data);
        }
      }
    },
    [activeTraveler, showToast],
  );

  useEffect(() => {
    syncFromRemote(syncConfig, false);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        syncFromRemote(syncConfig, true);
      }
    }, 4000);
    const onFocus = () => syncFromRemote(syncConfig, true);
    window.addEventListener('focus', onFocus);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, [syncConfig, syncFromRemote]);

  const commitTrip = useCallback(
    (
      updater: (prev: TripState) => TripState,
      toastMsg?: string,
      toastAction?: { label: string; onClick: () => void },
    ) => {
      setTrip((prev) => {
        const nextBase = updater(prev);
        const next: TripState = {
          ...nextBase,
          version: prev.version + 1,
          updatedAt: new Date().toISOString(),
          updatedBy: activeTraveler,
        };
        saveLocalCache(next);

        if (pushTimerRef.current) {
          window.clearTimeout(pushTimerRef.current);
        }
        pushTimerRef.current = window.setTimeout(async () => {
          if (syncConfig.mode === 'local') return;
          isPushingRef.current = true;
          setSyncStatus('syncing');
          const res = await pushTripState(syncConfig, next);
          isPushingRef.current = false;
          if (!res.ok) {
            setSyncStatus('error');
            return;
          }
          if (!res.configured) {
            setSyncStatus('local');
            setSyncBackendLabel('本地保存');
            return;
          }
          setSyncStatus('synced');
          setSyncBackendLabel(formatBackendName(res.backend));
          if (res.data) {
            setTrip((curr) => (res.data!.version >= curr.version ? res.data! : curr));
            saveLocalCache(res.data);
          }
        }, 320);

        return next;
      });
      if (toastMsg) showToast(toastMsg, toastAction);
    },
    [activeTraveler, showToast, syncConfig],
  );

  const handleSaveTimelineItem = (
    targetDayId: string,
    payload: Omit<TimelineItem, 'id' | 'addedBy'>,
    existingId?: string,
  ) => {
    commitTrip(
      (prev) => {
        const days = prev.days.map((day) => {
          const filtered = existingId ? day.items.filter((i) => i.id !== existingId) : day.items;
          if (day.id !== targetDayId) {
            return filtered.length !== day.items.length ? { ...day, items: filtered } : day;
          }
          if (existingId) {
            const oldItem = prev.days.flatMap((d) => d.items).find((i) => i.id === existingId);
            const updated: TimelineItem = {
              ...payload,
              id: existingId,
              addedBy: oldItem?.addedBy || activeTraveler,
            };
            const sameDayIdx = day.items.findIndex((i) => i.id === existingId);
            if (sameDayIdx >= 0) {
              const copy = [...day.items];
              copy[sameDayIdx] = updated;
              return { ...day, items: copy };
            }
            return { ...day, items: [...filtered, updated] };
          }
          const created: TimelineItem = {
            ...payload,
            id: createId('item'),
            addedBy: activeTraveler,
          };
          return { ...day, items: [...filtered, created] };
        });
        return { ...prev, days };
      },
      existingId ? '已更新行程节点' : '已加入当天行程',
    );
    setSelectedDayId(targetDayId);
  };

  const jumpToDayWorkspace = useCallback((dayId: string) => {
    setSelectedDayId(dayId);
    setActiveTab('timeline');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleDeleteTimelineItem = (dayId: string, itemId: string) => {
    const snapshot = tripRef.current;
    commitTrip(
      (prev) => {
        const target = prev.days.find((d) => d.id === dayId)?.items.find((i) => i.id === itemId);
        const days = prev.days.map((d) =>
          d.id === dayId ? { ...d, items: d.items.filter((i) => i.id !== itemId) } : d,
        );
        const wishlist = target?.wishlistOriginId
          ? prev.wishlist.map((w) =>
              w.id === target.wishlistOriginId ? { ...w, scheduledDayId: undefined } : w,
            )
          : prev.wishlist;
        return { ...prev, days, wishlist };
      },
      '已移出当天行程',
      {
        label: '撤销',
        onClick: () =>
          commitTrip(() => ({ ...snapshot, version: tripRef.current.version }), '已恢复该节点'),
      },
    );
  };

  const handleReorderTimeline = (dayId: string, activeId: string, overId: string) => {
    commitTrip((prev) => ({
      ...prev,
      days: prev.days.map((day) => {
        if (day.id !== dayId) return day;
        const oldIdx = day.items.findIndex((i) => i.id === activeId);
        const newIdx = day.items.findIndex((i) => i.id === overId);
        if (oldIdx < 0 || newIdx < 0) return day;
        return { ...day, items: arrayMove(day.items, oldIdx, newIdx) };
      }),
    }));
  };

  const handleMoveItemStep = (dayId: string, itemId: string, direction: 'up' | 'down') => {
    commitTrip((prev) => ({
      ...prev,
      days: prev.days.map((day) => {
        if (day.id !== dayId) return day;
        const idx = day.items.findIndex((i) => i.id === itemId);
        const nextIdx = direction === 'up' ? idx - 1 : idx + 1;
        if (idx < 0 || nextIdx < 0 || nextIdx >= day.items.length) return day;
        return { ...day, items: arrayMove(day.items, idx, nextIdx) };
      }),
    }));
  };

  const handleUpdateFlightMeta = (
    dayId: string,
    itemId: string,
    patch: Partial<FlightDetails>,
  ) => {
    commitTrip((prev) => ({
      ...prev,
      days: prev.days.map((day) => {
        if (day.id !== dayId) return day;
        return {
          ...day,
          items: day.items.map((item) =>
            item.id === itemId && item.flight
              ? { ...item, flight: { ...item.flight, ...patch } }
              : item,
          ),
        };
      }),
    }), '已保存航班选座与订单信息');
  };

  const handleUpdateDayMeta = (
    dayId: string,
    patch: Partial<Pick<TripDay, 'themeTitle' | 'sharedNote'>>,
  ) => {
    commitTrip((prev) => ({
      ...prev,
      days: prev.days.map((day) => (day.id === dayId ? { ...day, ...patch } : day)),
    }));
  };

  const handlePromoteWishlistToDay = (wish: WishlistItem, dayId: string) => {
    const targetDay = trip.days.find((d) => d.id === dayId);
    if (!targetDay) return;
    const suggestedTime = suggestNextTime(targetDay);
    const coords = resolveWishlistCoords(wish);
    commitTrip((prev) => {
      const newItem: TimelineItem = {
        id: createId('item'),
        kind: mapWishCategoryToTimelineKind(wish.category),
        time: suggestedTime,
        title: wish.title,
        subtitle: wish.jpName,
        area: wish.area,
        location: wish.jpName || wish.title,
        notes: [wish.holidayNote, wish.notes].filter(Boolean).join(' · '),
        mapUrl: wish.mapUrl,
        lat: coords.lat,
        lng: coords.lng,
        addedBy: activeTraveler,
        wishlistOriginId: wish.id,
      };
      return {
        ...prev,
        days: prev.days.map((day) => {
          if (day.id !== dayId) return day;
          if (day.id === '2027-01-03') {
            const flightIdx = day.items.findIndex((i) => i.kind === 'flight');
            if (flightIdx >= 0) {
              const copy = [...day.items];
              copy.splice(flightIdx, 0, newItem);
              return { ...day, items: copy };
            }
          }
          return { ...day, items: [...day.items, newItem] };
        }),
        wishlist: prev.wishlist.map((w) =>
          w.id === wish.id ? { ...w, scheduledDayId: dayId } : w,
        ),
      };
    },
    `已将「${wish.title}」排入 ${targetDay.dateLabel}`,
    activeTab !== 'timeline'
      ? { label: '去看看', onClick: () => jumpToDayWorkspace(dayId) }
      : undefined,
    );
  };

  const handleOptimizeDayRoute = (dayId: string) => {
    const targetDay = tripRef.current.days.find((d) => d.id === dayId);
    if (!targetDay) return;
    const result = optimizeDayItemsOrder(targetDay.items, tripRef.current.wishlist);
    if (!result.changed) {
      showToast('当前顺序已经是最顺路路线');
      return;
    }
    const snapshot = tripRef.current;
    commitTrip(
      (prev) => ({
        ...prev,
        days: prev.days.map((d) => (d.id === dayId ? { ...d, items: result.items } : d)),
      }),
      `已按地理顺路重排，少绕路约 ${result.savedKm.toFixed(1)} km`,
      {
        label: '撤销',
        onClick: () =>
          commitTrip(() => ({ ...snapshot, version: tripRef.current.version }), '已恢复原顺序'),
      },
    );
  };

  const handleApplyStarterRoute = (dayId: string, presetId?: string) => {
    const presets = DAY_ROUTE_PRESETS[dayId] || [];
    const template =
      (presetId ? presets.find((p) => p.id === presetId) : presets[0]) || DAY_STARTER_ROUTES[dayId];
    if (!template) return;
    const snapshot = tripRef.current;
    const targetDay = snapshot.days.find((d) => d.id === dayId);
    if (!targetDay) return;

    const hasExistingNonFlights = targetDay.items.some((i) => i.kind !== 'flight');
    const createdItems: TimelineItem[] = [];
    const addedWishIds = new Set<string>();

    template.stops.forEach((spec) => {
      const wish = snapshot.wishlist.find((w) => w.id === spec.wishId);
      if (!wish) return;
      const coords = resolveWishlistCoords(wish);
      createdItems.push({
        id: createId('item'),
        kind: mapWishCategoryToTimelineKind(wish.category),
        time: spec.time,
        endTime: spec.endTime,
        title: wish.title,
        subtitle: wish.jpName,
        area: wish.area,
        location: wish.jpName || wish.title,
        notes: [wish.holidayNote, wish.notes].filter(Boolean).join(' · '),
        mapUrl: wish.mapUrl,
        lat: coords.lat,
        lng: coords.lng,
        addedBy: activeTraveler,
        wishlistOriginId: wish.id,
      });
      addedWishIds.add(wish.id);
    });

    if (createdItems.length === 0) {
      showToast('路线模板内未找到可用站点');
      return;
    }

    const removedOriginIds = new Set(
      targetDay.items
        .filter((i) => i.kind !== 'flight' && i.wishlistOriginId)
        .map((i) => i.wishlistOriginId!),
    );

    commitTrip(
      (prev) => ({
        ...prev,
        days: prev.days.map((day) => {
          if (day.id !== dayId) return day;
          const flights = day.items.filter((i) => i.kind === 'flight');
          if (day.id === '2027-01-03') {
            return { ...day, items: [...createdItems, ...flights] };
          }
          return { ...day, items: [...flights, ...createdItems] };
        }),
        wishlist: prev.wishlist.map((w) => {
          if (addedWishIds.has(w.id)) return { ...w, scheduledDayId: dayId };
          if (hasExistingNonFlights && removedOriginIds.has(w.id) && w.scheduledDayId === dayId) {
            return { ...w, scheduledDayId: undefined };
          }
          return w;
        }),
      }),
      `已为 ${targetDay.dateLabel} 套用「${template.title}」（${createdItems.length} 站）`,
      {
        label: '撤销',
        onClick: () =>
          commitTrip(() => ({ ...snapshot, version: tripRef.current.version }), '已撤销路线套用'),
      },
    );
  };

  const handleApplyFullTripPlan = (planId: string) => {
    const plan = FULL_TRIP_PLANS.find((p) => p.id === planId);
    if (!plan) return;

    const snapshot = tripRef.current;
    const wishDayMap = new Map<string, string>();
    let totalStops = 0;

    const nextDays = snapshot.days.map((day) => {
      const planDay = plan.days[day.id];
      if (!planDay) return day;

      const flights = day.items.filter((i) => i.kind === 'flight');
      const createdItems: TimelineItem[] = [];

      planDay.stops.forEach((spec) => {
        const wish = snapshot.wishlist.find((w) => w.id === spec.wishId);
        if (!wish) return;
        const coords = resolveWishlistCoords(wish);
        createdItems.push({
          id: createId('item'),
          kind: mapWishCategoryToTimelineKind(wish.category),
          time: spec.time,
          endTime: spec.endTime,
          title: wish.title,
          subtitle: wish.jpName,
          area: wish.area,
          location: wish.jpName || wish.title,
          notes: spec.customNote || [wish.holidayNote, wish.notes].filter(Boolean).join(' · '),
          mapUrl: wish.mapUrl,
          lat: coords.lat,
          lng: coords.lng,
          addedBy: activeTraveler,
          wishlistOriginId: wish.id,
        });
        if (!wishDayMap.has(wish.id)) {
          wishDayMap.set(wish.id, day.id);
        }
        totalStops += 1;
      });

      const items =
        day.id === '2027-01-03' ? [...createdItems, ...flights] : [...flights, ...createdItems];

      return {
        ...day,
        themeTitle: planDay.themeTitle,
        holidayTip: planDay.holidayTip,
        items,
      };
    });

    const nextReservations = snapshot.reservations.map((res) => {
      if (res.id === 'res-hotel-main' && res.status === 'pending' && !res.confirmationCode) {
        return {
          ...res,
          title: `${plan.code} 建议住宿（待填入订单）`,
          subtitle: `${plan.hotelMoves} · 12/30 — 01/03`,
          address: plan.hotelSummary,
          notes: `${plan.bookingFocus}。订好后点击编辑填入酒店日文地址与确认号。`,
        };
      }
      return res;
    });

    commitTrip(
      (prev) => ({
        ...prev,
        days: nextDays,
        wishlist: prev.wishlist.map((w) => ({
          ...w,
          scheduledDayId: wishDayMap.get(w.id),
        })),
        reservations: nextReservations,
      }),
      `已整趟生成「${plan.code} · ${plan.title}」（共 ${totalStops} 站，航班已保留）`,
      {
        label: '撤销',
        onClick: () =>
          commitTrip(() => ({ ...snapshot, version: tripRef.current.version }), '已撤销整趟方案切换'),
      },
    );
  };

  const handleToggleWishlistVote = (wishId: string) => {
    commitTrip((prev) => ({
      ...prev,
      wishlist: prev.wishlist.map((w) => {
        if (w.id !== wishId) return w;
        const has = w.votes.includes(activeTraveler);
        const votes = has
          ? w.votes.filter((v) => v !== activeTraveler)
          : [...w.votes, activeTraveler];
        return { ...w, votes };
      }),
    }));
  };

  const handleAddWishlistItem = (
    payload: Omit<WishlistItem, 'id' | 'addedBy' | 'votes' | 'memos'>,
  ) => {
    commitTrip((prev) => ({
      ...prev,
      wishlist: [
        {
          ...payload,
          id: createId('wish'),
          addedBy: activeTraveler,
          votes: [activeTraveler],
          memos: [],
        },
        ...prev.wishlist,
      ],
    }), '已存入愿望候选池');
  };

  const handleDeleteWishlistItem = (wishId: string) => {
    const snapshot = tripRef.current;
    commitTrip(
      (prev) => ({
        ...prev,
        wishlist: prev.wishlist.filter((w) => w.id !== wishId),
      }),
      '已移出候选池',
      {
        label: '撤销',
        onClick: () =>
          commitTrip(() => ({ ...snapshot, version: tripRef.current.version }), '已恢复候选地'),
      },
    );
  };

  const handleAddWishlistMemo = (wishId: string, text: string) => {
    commitTrip((prev) => ({
      ...prev,
      wishlist: prev.wishlist.map((w) =>
        w.id === wishId
          ? {
              ...w,
              memos: [
                ...w.memos,
                {
                  id: createId('memo'),
                  by: activeTraveler,
                  text,
                  createdAt: new Date().toISOString(),
                },
              ],
            }
          : w,
      ),
    }));
  };

  const handleSaveReservation = (
    payload: Omit<ReservationItem, 'id' | 'addedBy'>,
    existingId?: string,
  ) => {
    commitTrip(
      (prev) => {
        if (existingId) {
          return {
            ...prev,
            reservations: prev.reservations.map((r) =>
              r.id === existingId ? { ...r, ...payload } : r,
            ),
          };
        }
        return {
          ...prev,
          reservations: [
            { ...payload, id: createId('res'), addedBy: activeTraveler },
            ...prev.reservations,
          ],
        };
      },
      existingId ? '已更新凭证信息' : '已存入凭证夹',
    );
  };

  const handleDeleteReservation = (id: string) => {
    const snapshot = tripRef.current;
    commitTrip(
      (prev) => ({
        ...prev,
        reservations: prev.reservations.filter((r) => r.id !== id),
      }),
      '已删除该凭证',
      {
        label: '撤销',
        onClick: () =>
          commitTrip(() => ({ ...snapshot, version: tripRef.current.version }), '已恢复凭证'),
      },
    );
  };

  const handleCycleReservationStatus = (id: string) => {
    const order: ReservationItem['status'][] = ['pending', 'confirmed', 'ticketed'];
    commitTrip((prev) => ({
      ...prev,
      reservations: prev.reservations.map((r) => {
        if (r.id !== id) return r;
        const next = order[(order.indexOf(r.status) + 1) % order.length];
        return { ...r, status: next };
      }),
    }));
  };

  const handleToggleChecklistShared = (itemId: string) => {
    commitTrip((prev) => ({
      ...prev,
      checklist: prev.checklist.map((c) =>
        c.id === itemId ? { ...c, doneShared: !c.doneShared } : c,
      ),
    }));
  };

  const handleToggleChecklistPersonal = (itemId: string, who: TravelerId) => {
    commitTrip((prev) => ({
      ...prev,
      checklist: prev.checklist.map((c) => {
        if (c.id !== itemId) return c;
        const curr = c.doneBy || [];
        const next = curr.includes(who) ? curr.filter((x) => x !== who) : [...curr, who];
        return { ...c, doneBy: next };
      }),
    }));
  };

  const handleAddChecklistItem = (
    scope: 'shared' | 'personal',
    category: ChecklistItem['category'],
    title: string,
    detail?: string,
  ) => {
    commitTrip((prev) => ({
      ...prev,
      checklist: [
        ...prev.checklist,
        {
          id: createId('chk'),
          scope,
          category,
          title,
          detail,
          doneShared: scope === 'shared' ? false : undefined,
          doneBy: scope === 'personal' ? [] : undefined,
          addedBy: activeTraveler,
        },
      ],
    }));
  };

  const handleDeleteChecklistItem = (itemId: string) => {
    const snapshot = tripRef.current;
    commitTrip(
      (prev) => ({
        ...prev,
        checklist: prev.checklist.filter((c) => c.id !== itemId),
      }),
      '已移除该清单项',
      {
        label: '撤销',
        onClick: () =>
          commitTrip(() => ({ ...snapshot, version: tripRef.current.version }), '已恢复清单项'),
      },
    );
  };

  const handleSaveTravelerNames = (nameA: string, nameB: string) => {
    commitTrip((prev) => ({
      ...prev,
      travelers: {
        a: { ...prev.travelers.a, name: nameA },
        b: { ...prev.travelers.b, name: nameB },
      },
    }), '已更新两人昵称');
  };

  const checklistSummary = useMemo(() => {
    const shared = trip.checklist.filter((c) => c.scope === 'shared');
    const personal = trip.checklist.filter((c) => c.scope === 'personal');
    const done =
      shared.filter((c) => c.doneShared).length +
      personal.filter((c) => c.doneBy?.includes(activeTraveler)).length;
    const total = shared.length + personal.length;
    return `${done}/${total}`;
  }, [trip.checklist, activeTraveler]);

  return (
    <>
      <AppShell
        trip={trip}
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        activeTraveler={activeTraveler}
        onSelectTraveler={handleSelectTraveler}
        onOpenTravelerModal={() => setTravelerModalOpen(true)}
        onOpenSyncModal={() => setSyncModalOpen(true)}
        syncStatus={syncStatus}
        syncBackendLabel={syncBackendLabel}
        onForceRefresh={() => syncFromRemote(syncConfig, false)}
        checklistSummary={checklistSummary}
      >
        {activeTab === 'timeline' && (
          <TimelineView
            trip={trip}
            activeTraveler={activeTraveler}
            selectedDayId={selectedDayId}
            onSelectDay={setSelectedDayId}
            onSaveItem={handleSaveTimelineItem}
            onDeleteItem={handleDeleteTimelineItem}
            onReorderItems={handleReorderTimeline}
            onMoveItemStep={handleMoveItemStep}
            onUpdateFlightMeta={handleUpdateFlightMeta}
            onUpdateDayMeta={handleUpdateDayMeta}
            onPromoteWishlistToDay={handlePromoteWishlistToDay}
            onOptimizeDayRoute={handleOptimizeDayRoute}
            onApplyStarterRoute={handleApplyStarterRoute}
            onApplyFullTripPlan={handleApplyFullTripPlan}
            onToggleWishlistVote={handleToggleWishlistVote}
            onJumpToWishlist={() => handleSelectTab('wishlist')}
          />
        )}

        {activeTab === 'wishlist' && (
          <WishlistView
            trip={trip}
            activeTraveler={activeTraveler}
            onToggleVote={handleToggleWishlistVote}
            onAddWish={handleAddWishlistItem}
            onDeleteWish={handleDeleteWishlistItem}
            onAddMemo={handleAddWishlistMemo}
            onPromoteToDay={handlePromoteWishlistToDay}
            onJumpToDay={jumpToDayWorkspace}
          />
        )}

        {activeTab === 'vault' && (
          <VaultView
            trip={trip}
            onUpdateFlightMeta={handleUpdateFlightMeta}
            onSaveReservation={handleSaveReservation}
            onDeleteReservation={handleDeleteReservation}
            onCycleReservationStatus={handleCycleReservationStatus}
          />
        )}

        {activeTab === 'checklist' && (
          <ChecklistView
            trip={trip}
            activeTraveler={activeTraveler}
            onToggleShared={handleToggleChecklistShared}
            onTogglePersonal={handleToggleChecklistPersonal}
            onAddItem={handleAddChecklistItem}
            onDeleteItem={handleDeleteChecklistItem}
          />
        )}
      </AppShell>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] left-1/2 z-50 flex max-w-[calc(100vw-2rem)] -translate-x-1/2 items-center gap-4 border border-[#171A1D] bg-[#171A1D] px-5 py-2.5 text-[12.5px] font-medium tracking-[0.04em] text-[#FCFCFA] lg:bottom-6"
        >
          <span className="truncate">{toast.message}</span>
          {toast.actionLabel && toast.onAction && (
            <button
              type="button"
              onClick={() => {
                const fn = toast.onAction;
                setToast(null);
                fn?.();
              }}
              className="shrink-0 border-b border-[#FCFCFA]/70 pb-0.5 text-[12px] tracking-[0.08em] text-[#FCFCFA] hover:border-[#FCFCFA]"
            >
              {toast.actionLabel}
            </button>
          )}
        </div>
      )}

      <SyncModal
        open={syncModalOpen}
        onClose={() => setSyncModalOpen(false)}
        syncConfig={syncConfig}
        backendLabel={syncBackendLabel}
        trip={trip}
        onSaveConfig={(cfg) => {
          setSyncConfig(cfg);
          saveSyncConfig(cfg);
          showToast('同步通道已更新');
        }}
        onImportTrip={(imported) => {
          commitTrip(() => imported, '已导入行程快照');
        }}
        onResetTrip={() => {
          commitTrip(() => INITIAL_TRIP_STATE, '已恢复初始模板');
        }}
      />

      <TravelerModal
        open={travelerModalOpen}
        onClose={() => setTravelerModalOpen(false)}
        travelers={trip.travelers}
        onSave={handleSaveTravelerNames}
      />
    </>
  );
}

export default App;
