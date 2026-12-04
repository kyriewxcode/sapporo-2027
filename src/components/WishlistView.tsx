import React, { useMemo, useState } from 'react';
import {
  Heart,
  Plus,
  ExternalLink,
  Check,
  MessageSquare,
  Send,
  Trash2,
  X,
  Search,
  AlertTriangle,
} from 'lucide-react';
import type {
  AreaTag,
  TravelerId,
  TripState,
  WishlistCategory,
  WishlistItem,
} from '../types/trip';
import { buildGoogleMapsUrl } from '../data/initialTrip';
import { getWishlistScene } from '../lib/scenes';

interface WishlistViewProps {
  trip: TripState;
  activeTraveler: TravelerId;
  onToggleVote: (wishId: string) => void;
  onAddWish: (item: Omit<WishlistItem, 'id' | 'addedBy' | 'votes' | 'memos'>) => void;
  onDeleteWish: (wishId: string) => void;
  onAddMemo: (wishId: string, text: string) => void;
  onPromoteToDay: (wish: WishlistItem, dayId: string) => void;
  onJumpToDay: (dayId: string) => void;
}

const AREAS: ('全部' | AreaTag)[] = ['全部', '札幌', '小樽', '定山溪', '登别', '新千岁', '近郊', '其他'];
const CATEGORIES: ('全部' | WishlistCategory)[] = ['全部', '美食', '雪景', '温泉', '体验', '伴手礼'];

export const WishlistView: React.FC<WishlistViewProps> = ({
  trip,
  activeTraveler,
  onToggleVote,
  onAddWish,
  onDeleteWish,
  onAddMemo,
  onPromoteToDay,
  onJumpToDay,
}) => {
  const [query, setQuery] = useState('');
  const [areaFilter, setAreaFilter] = useState<'全部' | AreaTag>('全部');
  const [catFilter, setCatFilter] = useState<'全部' | WishlistCategory>('全部');
  const [modeFilter, setModeFilter] = useState<'all' | 'both' | 'unscheduled'>('all');
  const [addOpen, setAddOpen] = useState(false);
  const [pickingDayFor, setPickingDayFor] = useState<string | null>(null);
  const [expandedMemoFor, setExpandedMemoFor] = useState<string | null>(null);
  const [expandedNoteFor, setExpandedNoteFor] = useState<string | null>(null);
  const [memoDraft, setMemoDraft] = useState('');

  const [title, setTitle] = useState('');
  const [jpName, setJpName] = useState('');
  const [area, setArea] = useState<AreaTag>('札幌');
  const [category, setCategory] = useState<WishlistCategory>('美食');
  const [duration, setDuration] = useState('');
  const [holidayNote, setHolidayNote] = useState('');
  const [notes, setNotes] = useState('');
  const [mapUrl, setMapUrl] = useState('');

  const dayLookup = useMemo(() => {
    const m: Record<string, string> = {};
    trip.days.forEach((d) => {
      m[d.id] = `${d.dateLabel} ${d.weekday}`;
    });
    return m;
  }, [trip.days]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return trip.wishlist
      .filter((w) => {
        if (areaFilter !== '全部' && w.area !== areaFilter) return false;
        if (catFilter !== '全部' && w.category !== catFilter) return false;
        if (modeFilter === 'both' && w.votes.length < 2) return false;
        if (modeFilter === 'unscheduled' && w.scheduledDayId) return false;
        if (q) {
          const hay = `${w.title} ${w.jpName || ''} ${w.area} ${w.category} ${w.notes} ${w.holidayNote || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        if (b.votes.length !== a.votes.length) return b.votes.length - a.votes.length;
        return (a.scheduledDayId ? 1 : 0) - (b.scheduledDayId ? 1 : 0);
      });
  }, [trip.wishlist, query, areaFilter, catFilter, modeFilter]);

  const bothCount = useMemo(
    () => trip.wishlist.filter((w) => w.votes.length === 2).length,
    [trip.wishlist],
  );
  const scheduledCount = useMemo(
    () => trip.wishlist.filter((w) => Boolean(w.scheduledDayId)).length,
    [trip.wishlist],
  );
  const areaCounts = useMemo(() => {
    const map: Record<string, number> = { 全部: trip.wishlist.length };
    trip.wishlist.forEach((w) => {
      map[w.area] = (map[w.area] || 0) + 1;
    });
    return map;
  }, [trip.wishlist]);

  const handleAddSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    onAddWish({
      title: title.trim(),
      jpName: jpName.trim() || undefined,
      area,
      category,
      duration: duration.trim() || undefined,
      holidayNote: holidayNote.trim() || undefined,
      notes: notes.trim(),
      mapUrl: mapUrl.trim() || buildGoogleMapsUrl(`${jpName.trim() || title.trim()} ${area} Hokkaido`),
    });
    setTitle('');
    setJpName('');
    setDuration('');
    setHolidayNote('');
    setNotes('');
    setMapUrl('');
    setAddOpen(false);
  };

  const resetFilters = () => {
    setQuery('');
    setAreaFilter('全部');
    setCatFilter('全部');
    setModeFilter('all');
  };

  return (
    <div className="mx-auto max-w-[1240px] px-4 pt-8 sm:px-10 sm:pt-14">
      {/* Structured Header & Filter Card */}
      <header>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-editorial text-[32px] leading-tight font-normal tracking-[0.06em] text-[#171A1D] sm:text-[42px]">
              双人愿望画册
            </h1>
            <p className="mt-2 flex flex-wrap items-baseline gap-x-3.5 gap-y-1 text-[12.5px] tracking-[0.04em] text-[#616A70]">
              <span>
                共 <strong className="font-numeral text-[18px] font-normal text-[#171A1D]">{trip.wishlist.length}</strong> 处
              </span>
              <span className="opacity-40">·</span>
              <span>
                双方心动 <strong className="font-numeral text-[18px] font-normal text-[#B4342B]">{bothCount}</strong>
              </span>
              <span className="opacity-40">·</span>
              <span>
                已排期 <strong className="font-numeral text-[18px] font-normal text-[#2B5C4D]">{scheduledCount}</strong>
              </span>
            </p>
          </div>

          <button
            type="button"
            onClick={() => setAddOpen((v) => !v)}
            className="btn-ink inline-flex items-center gap-1.5 rounded-[8px] px-4 py-2 text-[12.5px] tracking-[0.08em]"
          >
            {addOpen ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            <span>{addOpen ? '收起表单' : '新增候选地'}</span>
          </button>
        </div>

        {/* Inline Add Form Card */}
        {addOpen && (
          <form
            onSubmit={handleAddSubmit}
            className="mt-6 space-y-5 rounded-[14px] border border-[#D8DBD4] bg-[#FFFFFF] p-5 shadow-[0_1px_2px_rgba(23,26,29,0.04)]"
          >
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
              <div className="sm:col-span-2">
                <label className="block text-[11.5px] tracking-[0.08em] text-[#616A70]">
                  地点名称 *
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="例如：六花亭札幌本店 / 二条市场海鲜丼"
                  className="folio-input mt-1 w-full py-2 text-[14px]"
                />
              </div>
              <div>
                <label className="block text-[11.5px] tracking-[0.08em] text-[#616A70]">区域</label>
                <select
                  value={area}
                  onChange={(e) => setArea(e.target.value as AreaTag)}
                  className="folio-input mt-1 w-full py-2 text-[14px]"
                >
                  {AREAS.filter((a) => a !== '全部').map((a) => (
                    <option key={a} value={a}>
                      {a}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11.5px] tracking-[0.08em] text-[#616A70]">类别</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as WishlistCategory)}
                  className="folio-input mt-1 w-full py-2 text-[14px]"
                >
                  {CATEGORIES.filter((c) => c !== '全部').map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-3">
              <div>
                <label className="block text-[11.5px] tracking-[0.08em] text-[#616A70]">
                  日文名（方便导航）
                </label>
                <input
                  type="text"
                  value={jpName}
                  onChange={(e) => setJpName(e.target.value)}
                  placeholder="选填：如 六花亭 札幌本店"
                  className="folio-input mt-1 w-full py-2 text-[13.5px]"
                />
              </div>
              <div>
                <label className="block text-[11.5px] tracking-[0.08em] text-[#616A70]">
                  建议停留时长
                </label>
                <input
                  type="text"
                  value={duration}
                  onChange={(e) => setDuration(e.target.value)}
                  placeholder="如 1.5 小时"
                  className="folio-input mt-1 w-full py-2 text-[13.5px]"
                />
              </div>
              <div>
                <label className="block text-[11.5px] tracking-[0.08em] text-[#B4342B]">
                  年末年始营业提醒
                </label>
                <input
                  type="text"
                  value={holidayNote}
                  onChange={(e) => setHolidayNote(e.target.value)}
                  placeholder="如 12/31 提前至 17:00 打烊"
                  className="folio-input mt-1 w-full py-2 text-[13.5px]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
              <div>
                <label className="block text-[11.5px] tracking-[0.08em] text-[#616A70]">
                  攻略备注
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="必吃菜单、排队技巧、交通提示..."
                  className="folio-input mt-1 w-full py-2 text-[13.5px]"
                />
              </div>
              <div>
                <label className="block text-[11.5px] tracking-[0.08em] text-[#616A70]">
                  Google Maps 链接（留空自动生成）
                </label>
                <input
                  type="url"
                  value={mapUrl}
                  onChange={(e) => setMapUrl(e.target.value)}
                  placeholder="https://maps.google.com/..."
                  className="folio-input mt-1 w-full py-2 text-[13.5px]"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-6 pt-2">
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="text-[12.5px] text-[#616A70] hover:text-[#171A1D]"
              >
                取消
              </button>
              <button
                type="submit"
                className="btn-ink px-5 py-2 text-[12.5px] tracking-[0.1em]"
              >
                存入候选池
              </button>
            </div>
          </form>
        )}

        {/* Crisp Bounded Filter Card */}
        <div className="mt-6 space-y-3.5 rounded-[14px] border border-[#D8DBD4] bg-[#FFFFFF] p-4 shadow-[0_1px_2px_rgba(23,26,29,0.04)] sm:p-5">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="relative w-full sm:max-w-[320px]">
              <Search className="pointer-events-none absolute top-1/2 left-0 h-3.5 w-3.5 -translate-y-1/2 text-[#616A70]" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="检索地点、日文名或攻略..."
                aria-label="检索候选地"
                className="folio-input w-full py-2 pr-2 pl-6 text-[13.5px]"
              />
            </div>

            <div className="flex items-center gap-6 text-[12.5px] tracking-[0.08em]">
              {(
                [
                  { id: 'all', label: '全部候选' },
                  { id: 'both', label: `双方心动 (${bothCount})` },
                  { id: 'unscheduled', label: '待排期' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setModeFilter(m.id)}
                  className={`pb-1 transition-colors ${
                    modeFilter === m.id
                      ? 'border-b border-[#171A1D] font-medium text-[#171A1D]'
                      : 'text-[#616A70] hover:text-[#171A1D]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2.5 text-[12px] tracking-[0.08em] sm:flex sm:flex-wrap sm:items-center sm:gap-x-10 sm:gap-y-3 sm:space-y-0">
            <div className="no-scrollbar flex flex-nowrap items-center gap-x-4 overflow-x-auto pr-5 pb-0.5 [mask-image:linear-gradient(to_right,black_88%,transparent)] sm:flex-wrap sm:overflow-visible sm:pr-0 sm:[mask-image:none]">
              <span className="shrink-0 text-[#525A60]">区域</span>
              {AREAS.filter((a) => a === '全部' || (areaCounts[a] || 0) > 0).map((a) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => setAreaFilter(a)}
                  className={`inline-flex min-h-[36px] shrink-0 items-center gap-1 pb-0.5 transition-colors ${
                    areaFilter === a
                      ? 'border-b border-[#171A1D] font-medium text-[#171A1D]'
                      : 'text-[#525A60] hover:text-[#171A1D]'
                  }`}
                >
                  <span>{a}</span>
                  <span className="tabular text-[11px] opacity-65">{areaCounts[a] || 0}</span>
                </button>
              ))}
            </div>

            <div className="no-scrollbar flex flex-nowrap items-center gap-x-4 overflow-x-auto pr-5 pb-0.5 [mask-image:linear-gradient(to_right,black_88%,transparent)] sm:flex-wrap sm:overflow-visible sm:pr-0 sm:[mask-image:none]">
              <span className="shrink-0 text-[#525A60]">类别</span>
              {CATEGORIES.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCatFilter(c)}
                  className={`inline-flex min-h-[36px] shrink-0 items-center pb-0.5 transition-colors ${
                    catFilter === c
                      ? 'border-b border-[#171A1D] font-medium text-[#171A1D]'
                      : 'text-[#525A60] hover:text-[#171A1D]'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>

            {(query.trim() || areaFilter !== '全部' || catFilter !== '全部' || modeFilter !== 'all') && (
              <div className="ml-auto flex items-center gap-4 text-[12px] text-[#525A60]">
                <span>
                  筛选显示 <strong className="font-numeral text-[15px] font-normal text-[#171A1D]">{filtered.length}</strong> / {trip.wishlist.length}
                </span>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="link-editorial inline-flex min-h-[34px] items-center text-[12px]"
                >
                  重置
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* Crisp Snow-Paper 3-Column Gallery Cards */}
      {filtered.length === 0 ? (
        <div className="mt-6 rounded-[14px] border border-[#D8DBD4] bg-[#FFFFFF] px-6 py-16 text-center shadow-[0_1px_2px_rgba(23,26,29,0.04)]">
          <p className="font-editorial text-[20px] font-normal text-[#171A1D]">
            当前筛选条件下没有匹配的候选地
          </p>
          <p className="mt-2 text-[13px] text-[#616A70]">
            可以清空筛选条件，或直接添加一个新的心仪去处。
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="link-editorial mt-5 text-[13px] tracking-[0.06em]"
          >
            重置所有筛选
          </button>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-5 xl:grid-cols-3">
          {filtered.map((wish) => {
            const scene = getWishlistScene(wish.id, wish.area, wish.category);
            const myVoted = wish.votes.includes(activeTraveler);
            const aVoted = wish.votes.includes('a');
            const bVoted = wish.votes.includes('b');
            const bothVoted = aVoted && bVoted;
            const isPicking = pickingDayFor === wish.id;
            const isMemoOpen = expandedMemoFor === wish.id;
            const isNoteExpanded = expandedNoteFor === wish.id;

            return (
              <article
                key={wish.id}
                className="group flex flex-col overflow-hidden rounded-[14px] border border-[#D8DBD4] bg-[#FFFFFF] shadow-[0_1px_2px_rgba(23,26,29,0.04)]"
              >
                {/* Flush 16:10 Photography Plate */}
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#E8EAE4]">
                  <img
                    src={scene.src}
                    alt={scene.alt}
                    loading="lazy"
                    className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.035]"
                    style={{ objectPosition: scene.position }}
                  />
                  <span className="absolute bottom-2.5 left-2.5 rounded-full bg-[#101418]/60 px-2.5 py-0.5 text-[11px] tracking-[0.04em] text-[#F6F7F5] backdrop-blur-xs">
                    {wish.area} · {wish.category}
                  </span>
                  <button
                    type="button"
                    onClick={() => onToggleVote(wish.id)}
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

                {/* Clean Compact Card Body */}
                <div className="flex flex-1 flex-col p-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <h2 className="font-editorial text-[19px] leading-snug font-normal tracking-[0.02em] text-[#171A1D]">
                      {wish.title}
                    </h2>
                    {bothVoted ? (
                      <span className="shrink-0 rounded-full bg-[#FCF4F2] px-2 py-0.5 text-[11px] font-medium text-[#B4342B]">
                        双方心动
                      </span>
                    ) : (aVoted || bVoted) ? (
                      <span className="shrink-0 text-[11px] text-[#616A70]">
                        {aVoted ? trip.travelers.a.name : trip.travelers.b.name} 心动
                      </span>
                    ) : null}
                  </div>

                  {(wish.duration || wish.jpName) && (
                    <p className="mt-1 truncate text-[12px] text-[#616A70]">
                      {[wish.duration, wish.jpName].filter(Boolean).join(' · ')}
                    </p>
                  )}

                  {wish.holidayNote && (
                    <p className="mt-2.5 flex items-start gap-1.5 rounded-[8px] bg-[#FCF4F2] px-2.5 py-1.5 text-[12px] leading-[1.55] text-[#9E2B23]">
                      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#B4342B]" />
                      <span>{wish.holidayNote}</span>
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={() => setExpandedNoteFor(isNoteExpanded ? null : wish.id)}
                    className="mt-2.5 flex-1 text-left"
                  >
                    <p
                      className={`text-[13px] leading-[1.7] text-[#4C5459] ${
                        isNoteExpanded ? '' : 'line-clamp-2'
                      }`}
                    >
                      {wish.notes}
                    </p>
                  </button>

                  {/* Expandable Hairline Memo Area */}
                  {isMemoOpen && (
                    <div className="mt-3 border-t border-[#ECEEE9] pt-3">
                      {wish.memos.length === 0 ? (
                        <p className="text-[12px] text-[#616A70]">暂无双人留言，写一句想法吧。</p>
                      ) : (
                        <div className="divide-y divide-[#ECEEE9]">
                          {wish.memos.map((m) => (
                            <div key={m.id} className="py-1.5 text-[12.5px]">
                              <span
                                className={`mr-2 font-medium ${
                                  m.by === 'a' ? 'text-[#2B5972]' : 'text-[#2B5C4D]'
                                }`}
                              >
                                {trip.travelers[m.by].name}
                              </span>
                              <span className="text-[#171A1D]">{m.text}</span>
                            </div>
                          ))}
                        </div>
                      )}
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (!memoDraft.trim()) return;
                          onAddMemo(wish.id, memoDraft.trim());
                          setMemoDraft('');
                        }}
                        className="mt-2 flex items-center gap-2"
                      >
                        <input
                          type="text"
                          value={memoDraft}
                          onChange={(e) => setMemoDraft(e.target.value)}
                          placeholder={`以 ${trip.travelers[activeTraveler].name} 身份留言...`}
                          className="folio-input min-w-0 flex-1 py-1 text-[12.5px]"
                        />
                        <button
                          type="submit"
                          aria-label="发送留言"
                          className="inline-flex h-9 w-9 items-center justify-center text-[#171A1D] hover:opacity-70"
                        >
                          <Send className="h-3.5 w-3.5" />
                        </button>
                      </form>
                    </div>
                  )}
                </div>

                {/* Unified Card Footer — Schedule Action + Quiet Tools */}
                <div className="border-t border-[#ECEEE9] bg-[#FAFBF8] px-4 py-2 text-[12px]">
                  {isPicking ? (
                    <div className="space-y-2.5 py-1.5">
                      <div className="flex items-center justify-between text-[12px] text-[#525A60]">
                        <span>选择排入哪一天</span>
                        <button
                          type="button"
                          onClick={() => setPickingDayFor(null)}
                          className="inline-flex min-h-[32px] items-center px-1 hover:text-[#171A1D]"
                        >
                          取消
                        </button>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {trip.days.map((d) => (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => {
                              onPromoteToDay(wish, d.id);
                              setPickingDayFor(null);
                            }}
                            className="flex min-h-[42px] flex-col items-center justify-center rounded-[8px] border border-[#D8DBD4] bg-[#FFFFFF] px-2 py-1.5 text-center transition-colors active:bg-[#171A1D] active:text-[#FFFFFF] hover:border-[#171A1D]"
                          >
                            <span className="font-numeral text-[15px] leading-none text-[#171A1D]">
                              {d.dateLabel.replace('/', '.')}
                            </span>
                            <span className="mt-1 text-[11px] text-[#525A60]">{d.tag}</span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      {wish.scheduledDayId ? (
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => onJumpToDay(wish.scheduledDayId!)}
                            className="inline-flex min-h-[36px] items-center gap-1 font-medium text-[#2B5C4D] hover:underline"
                          >
                            <Check className="h-3.5 w-3.5" />
                            已排 {dayLookup[wish.scheduledDayId] || wish.scheduledDayId}
                          </button>
                          <button
                            type="button"
                            onClick={() => setPickingDayFor(wish.id)}
                            className="inline-flex min-h-[36px] items-center text-[#525A60] hover:text-[#171A1D]"
                          >
                            换天
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setPickingDayFor(wish.id)}
                          className="inline-flex min-h-[36px] items-center font-medium text-[#171A1D] hover:text-[#2B5972]"
                        >
                          + 排入行程
                        </button>
                      )}

                      <div className="flex items-center gap-3 text-[#616A70]">
                        {wish.mapUrl && (
                          <a
                            href={wish.mapUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex min-h-[36px] items-center gap-1 hover:text-[#171A1D]"
                          >
                            地图
                            <ExternalLink className="h-3 w-3 opacity-60" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setExpandedMemoFor(isMemoOpen ? null : wish.id);
                            setMemoDraft('');
                          }}
                          className="inline-flex min-h-[36px] items-center gap-1 hover:text-[#171A1D]"
                        >
                          <MessageSquare className="h-3 w-3" />
                          留言{wish.memos.length > 0 ? ` ${wish.memos.length}` : ''}
                        </button>
                        {wish.addedBy !== 'curated' && (
                          <button
                            type="button"
                            onClick={() => onDeleteWish(wish.id)}
                            aria-label="删除候选地"
                            className="inline-flex h-9 w-8 items-center justify-center hover:text-[#B4342B]"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
