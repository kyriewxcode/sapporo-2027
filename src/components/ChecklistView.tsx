import React, { useMemo, useState } from 'react';
import { Check, Plus, Trash2 } from 'lucide-react';
import type { ChecklistItem, TravelerId, TripState } from '../types/trip';

interface ChecklistViewProps {
  trip: TripState;
  activeTraveler: TravelerId;
  onToggleShared: (itemId: string) => void;
  onTogglePersonal: (itemId: string, who: TravelerId) => void;
  onAddItem: (
    scope: 'shared' | 'personal',
    category: ChecklistItem['category'],
    title: string,
    detail?: string,
  ) => void;
  onDeleteItem: (itemId: string) => void;
}

export const ChecklistView: React.FC<ChecklistViewProps> = ({
  trip,
  activeTraveler,
  onToggleShared,
  onTogglePersonal,
  onAddItem,
  onDeleteItem,
}) => {
  const [sharedTitle, setSharedTitle] = useState('');
  const [sharedDetail, setSharedDetail] = useState('');
  const [personalTitle, setPersonalTitle] = useState('');
  const [personalCategory, setPersonalCategory] = useState<'冬日防寒' | '随身与电子'>('冬日防寒');
  const [onlyPending, setOnlyPending] = useState(false);

  const sharedItems = useMemo(
    () => trip.checklist.filter((i) => i.scope === 'shared'),
    [trip.checklist],
  );
  const personalItems = useMemo(
    () => trip.checklist.filter((i) => i.scope === 'personal'),
    [trip.checklist],
  );

  const visibleShared = useMemo(
    () => (onlyPending ? sharedItems.filter((i) => !i.doneShared) : sharedItems),
    [sharedItems, onlyPending],
  );

  const winterItems = useMemo(
    () =>
      personalItems.filter(
        (i) =>
          i.category === '冬日防寒' &&
          (!onlyPending || !i.doneBy?.includes(activeTraveler)),
      ),
    [personalItems, onlyPending, activeTraveler],
  );
  const gearItems = useMemo(
    () =>
      personalItems.filter(
        (i) =>
          i.category !== '冬日防寒' &&
          (!onlyPending || !i.doneBy?.includes(activeTraveler)),
      ),
    [personalItems, onlyPending, activeTraveler],
  );

  const sharedDone = sharedItems.filter((i) => i.doneShared).length;
  const aDone = personalItems.filter((i) => i.doneBy?.includes('a')).length;
  const bDone = personalItems.filter((i) => i.doneBy?.includes('b')).length;

  const pct = (done: number, total: number) =>
    total === 0 ? 0 : Math.round((done / total) * 100);

  return (
    <div className="mx-auto max-w-[1120px] px-4 pt-8 sm:px-10 sm:pt-14">
      {/* Structured Header & Bounded Progress Summary Card */}
      <header>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="font-editorial text-[32px] leading-tight font-normal tracking-[0.06em] text-[#171A1D] sm:text-[42px]">
              行前与双人打包清单
            </h1>
            <p className="mt-2 text-[13px] leading-relaxed text-[#616A70]">
              点整行即可勾选；共同事务同步核销，个人装备分列管理。
            </p>
          </div>
          <button
            type="button"
            onClick={() => setOnlyPending((v) => !v)}
            aria-pressed={onlyPending}
            className={`inline-flex min-h-[38px] items-center rounded-full border px-3.5 py-1 text-[12px] tracking-[0.04em] transition-colors ${
              onlyPending
                ? 'border-[#171A1D] bg-[#171A1D] font-medium text-[#FFFFFF]'
                : 'border-[#D4D7CE] bg-[#FFFFFF] text-[#4C5459] hover:border-[#171A1D] hover:text-[#171A1D]'
            }`}
          >
            {onlyPending ? '显示全部清单' : `只看 ${trip.travelers[activeTraveler].name} 待办`}
          </button>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-5 rounded-[14px] border border-[#D8DBD4] bg-[#FFFFFF] p-4 shadow-[0_1px_2px_rgba(23,26,29,0.04)] sm:grid-cols-3 sm:gap-8 sm:p-5">
          <div>
            <div className="flex items-baseline justify-between">
              <span className="text-[12px] tracking-[0.06em] text-[#4C5459]">共同行前事务</span>
              <span className="font-numeral text-[22px] text-[#171A1D]">
                {sharedDone} / {sharedItems.length}
              </span>
            </div>
            <div className="mt-2 h-[3px] w-full overflow-hidden rounded-full bg-[#ECEEE9]">
              <div
                className="h-full rounded-full bg-[#171A1D] transition-all duration-300"
                style={{ width: `${pct(sharedDone, sharedItems.length)}%` }}
              />
            </div>
          </div>

          <div>
            <div className="flex items-baseline justify-between">
              <span
                className={`inline-flex items-center gap-2 text-[12px] tracking-[0.06em] ${
                  activeTraveler === 'a' ? 'font-medium text-[#171A1D]' : 'text-[#4C5459]'
                }`}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#2B5972]" />
                {trip.travelers.a.name} 的行李
              </span>
              <span className="font-numeral text-[22px] text-[#2B5972]">
                {aDone} / {personalItems.length}
              </span>
            </div>
            <div className="mt-2 h-[3px] w-full overflow-hidden rounded-full bg-[#ECEEE9]">
              <div
                className="h-full rounded-full bg-[#2B5972] transition-all duration-300"
                style={{ width: `${pct(aDone, personalItems.length)}%` }}
              />
            </div>
          </div>

          <div>
            <div className="flex items-baseline justify-between">
              <span
                className={`inline-flex items-center gap-2 text-[12px] tracking-[0.06em] ${
                  activeTraveler === 'b' ? 'font-medium text-[#171A1D]' : 'text-[#4C5459]'
                }`}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#2B5C4D]" />
                {trip.travelers.b.name} 的行李
              </span>
              <span className="font-numeral text-[22px] text-[#2B5C4D]">
                {bDone} / {personalItems.length}
              </span>
            </div>
            <div className="mt-2 h-[3px] w-full overflow-hidden rounded-full bg-[#ECEEE9]">
              <div
                className="h-full rounded-full bg-[#2B5C4D] transition-all duration-300"
                style={{ width: `${pct(bDone, personalItems.length)}%` }}
              />
            </div>
          </div>
        </div>
      </header>

      {/* Two Clearly Bounded Snow-Paper Checklist Sheets */}
      <div className="mt-6 grid grid-cols-1 items-start gap-5 lg:grid-cols-2 lg:gap-6">
        {/* Shared Pre-trip Tasks Card */}
        <section className="overflow-hidden rounded-[14px] border border-[#D8DBD4] bg-[#FFFFFF] shadow-[0_1px_2px_rgba(23,26,29,0.04)]">
          <div className="flex items-baseline justify-between border-b border-[#ECEEE9] bg-[#F7F8F5] px-4 py-3 sm:px-5">
            <h2 className="font-editorial text-[19px] font-normal tracking-[0.05em] text-[#171A1D]">
              共同行前办理
            </h2>
            <span className="font-numeral text-[18px] text-[#616A70]">
              {pct(sharedDone, sharedItems.length)}%
            </span>
          </div>

          <div className="divide-y divide-[#ECEEE9] px-4 sm:px-5">
            {visibleShared.length === 0 ? (
              <p className="py-8 text-center text-[13px] text-[#525A60]">共同行前事务已全部完成。</p>
            ) : (
              visibleShared.map((item) => {
                const checked = Boolean(item.doneShared);
                return (
                  <div key={item.id} className="flex items-start gap-2">
                    <button
                      type="button"
                      onClick={() => onToggleShared(item.id)}
                      aria-pressed={checked}
                      className="flex min-h-[50px] min-w-0 flex-1 items-start gap-3.5 py-3 text-left transition-opacity active:opacity-65"
                    >
                      <span
                        aria-hidden="true"
                        className={`mt-0.5 inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[4px] border transition-colors ${
                          checked
                            ? 'border-[#2B5C4D] bg-[#2B5C4D] text-[#FFFFFF]'
                            : 'border-[#9BA29E] bg-transparent'
                        }`}
                      >
                        {checked && <Check className="h-3 w-3 stroke-[2.5]" />}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span
                          className={`block text-[14px] leading-snug ${
                            checked ? 'text-[#616A70] line-through' : 'text-[#171A1D]'
                          }`}
                        >
                          {item.title}
                        </span>
                        {item.detail && (
                          <span className="mt-0.5 block text-[12px] leading-relaxed text-[#616A70]">
                            {item.detail}
                          </span>
                        )}
                      </span>
                    </button>
                    {item.addedBy !== 'system' && (
                      <button
                        type="button"
                        onClick={() => onDeleteItem(item.id)}
                        aria-label={`删除 ${item.title}`}
                        className="mt-1 inline-flex h-10 w-9 shrink-0 items-center justify-center text-[#525A60] active:scale-90 hover:text-[#B4342B]"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!sharedTitle.trim()) return;
              onAddItem('shared', '行前办理', sharedTitle.trim(), sharedDetail.trim() || undefined);
              setSharedTitle('');
              setSharedDetail('');
            }}
            className="space-y-2.5 border-t border-[#ECEEE9] bg-[#FAFBF8] px-4 py-3.5 sm:px-5"
          >
            <div className="flex items-end gap-3">
              <input
                type="text"
                value={sharedTitle}
                onChange={(e) => setSharedTitle(e.target.value)}
                placeholder="新增共同行前待办（如：换日元现金）"
                className="folio-input min-w-0 flex-1 py-1.5 text-[13.5px]"
              />
              <button
                type="submit"
                disabled={!sharedTitle.trim()}
                className="btn-ink inline-flex shrink-0 items-center gap-1 rounded-[6px] px-3.5 py-2 text-[12px] tracking-[0.06em]"
              >
                <Plus className="h-3.5 w-3.5" />
                添加
              </button>
            </div>
            {sharedTitle.trim() && (
              <input
                type="text"
                value={sharedDetail}
                onChange={(e) => setSharedDetail(e.target.value)}
                placeholder="补充说明（选填）"
                className="folio-input w-full py-1.5 text-[12.5px]"
              />
            )}
          </form>
        </section>

        {/* Personal Dual-Traveler Packing Matrix Card */}
        <section className="overflow-hidden rounded-[14px] border border-[#D8DBD4] bg-[#FFFFFF] shadow-[0_1px_2px_rgba(23,26,29,0.04)]">
          <div className="flex items-center justify-between border-b border-[#ECEEE9] bg-[#F7F8F5] px-4 py-3 sm:px-5">
            <h2 className="font-editorial text-[19px] font-normal tracking-[0.05em] text-[#171A1D]">
              个人防寒与随身装备
            </h2>
            <div className="flex items-center gap-1 text-[12px] tracking-[0.04em] sm:gap-3">
              <span className="w-12 text-center font-medium text-[#2B5972]">
                {trip.travelers.a.name}
              </span>
              <span className="w-12 text-center font-medium text-[#2B5C4D]">
                {trip.travelers.b.name}
              </span>
            </div>
          </div>

          {[
            { label: '冬日防寒', items: winterItems },
            { label: '随身证件与电子', items: gearItems },
          ].map((group, gIdx) => (
            <div key={group.label} className={gIdx > 0 ? 'border-t border-[#E4E6E0]' : ''}>
              <h3 className="bg-[#FAFBF8] px-4 py-2 text-[11.5px] font-medium tracking-[0.1em] text-[#616A70] sm:px-5">
                {group.label}
              </h3>
              <div className="divide-y divide-[#ECEEE9] border-t border-[#ECEEE9] px-4 sm:px-5">
                {group.items.map((item) => {
                  const aChecked = Boolean(item.doneBy?.includes('a'));
                  const bChecked = Boolean(item.doneBy?.includes('b'));
                  return (
                    <div key={item.id} className="flex items-center gap-2 py-2">
                      <div className="min-w-0 flex-1 py-1">
                        <div className="text-[14px] text-[#171A1D]">{item.title}</div>
                        {item.detail && (
                          <div className="mt-0.5 text-[12px] text-[#616A70]">{item.detail}</div>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-1 sm:gap-3">
                        <button
                          type="button"
                          onClick={() => onTogglePersonal(item.id, 'a')}
                          aria-pressed={aChecked}
                          aria-label={`${trip.travelers.a.name} ${aChecked ? '取消' : '完成'} ${item.title}`}
                          className="inline-flex h-11 w-12 items-center justify-center active:scale-90"
                        >
                          <span
                            aria-hidden="true"
                            className={`inline-flex h-[18px] w-[18px] items-center justify-center rounded-[4px] border transition-colors ${
                              aChecked
                                ? 'border-[#2B5972] bg-[#2B5972] text-[#FFFFFF]'
                                : 'border-[#9BA29E] bg-transparent hover:border-[#2B5972]'
                            }`}
                          >
                            {aChecked && <Check className="h-3 w-3 stroke-[2.5]" />}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onTogglePersonal(item.id, 'b')}
                          aria-pressed={bChecked}
                          aria-label={`${trip.travelers.b.name} ${bChecked ? '取消' : '完成'} ${item.title}`}
                          className="inline-flex h-11 w-12 items-center justify-center active:scale-90"
                        >
                          <span
                            aria-hidden="true"
                            className={`inline-flex h-[18px] w-[18px] items-center justify-center rounded-[4px] border transition-colors ${
                              bChecked
                                ? 'border-[#2B5C4D] bg-[#2B5C4D] text-[#FFFFFF]'
                                : 'border-[#9BA29E] bg-transparent hover:border-[#2B5C4D]'
                            }`}
                          >
                            {bChecked && <Check className="h-3 w-3 stroke-[2.5]" />}
                          </span>
                        </button>

                        {item.addedBy !== 'system' && (
                          <button
                            type="button"
                            onClick={() => onDeleteItem(item.id)}
                            aria-label={`删除 ${item.title}`}
                            className="inline-flex h-10 w-9 items-center justify-center text-[#525A60] active:scale-90 hover:text-[#B4342B]"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!personalTitle.trim()) return;
              onAddItem('personal', personalCategory, personalTitle.trim());
              setPersonalTitle('');
            }}
            className="flex flex-wrap items-end gap-3 border-t border-[#ECEEE9] bg-[#FAFBF8] px-4 py-3.5 sm:flex-nowrap sm:px-5"
          >
            <select
              value={personalCategory}
              onChange={(e) => setPersonalCategory(e.target.value as '冬日防寒' | '随身与电子')}
              aria-label="个人物品分类"
              className="folio-input py-1.5 text-[12.5px]"
            >
              <option value="冬日防寒">冬日防寒</option>
              <option value="随身与电子">随身与电子</option>
            </select>
            <input
              type="text"
              value={personalTitle}
              onChange={(e) => setPersonalTitle(e.target.value)}
              placeholder="新增个人必带物品（如：暖宝宝贴）"
              className="folio-input min-w-0 flex-1 py-1.5 text-[13.5px]"
            />
            <button
              type="submit"
              disabled={!personalTitle.trim()}
              className="btn-ink inline-flex shrink-0 items-center gap-1 rounded-[6px] px-3.5 py-2 text-[12px] tracking-[0.06em]"
            >
              <Plus className="h-3.5 w-3.5" />
              添加
            </button>
          </form>
        </section>
      </div>
    </div>
  );
};
