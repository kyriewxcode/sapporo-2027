import React, { useEffect, useState } from 'react';
import { CalendarDays, Heart, Ticket, CheckSquare, RefreshCw, UserPen, ArrowUp } from 'lucide-react';
import type { TravelerId, TripState } from '../types/trip';
import { HokkaidoMark } from './OrienteeringSymbols';

export type TabKey = 'timeline' | 'wishlist' | 'vault' | 'checklist';

interface AppShellProps {
  trip: TripState;
  activeTab: TabKey;
  onSelectTab: (tab: TabKey) => void;
  activeTraveler: TravelerId;
  onSelectTraveler: (id: TravelerId) => void;
  onOpenTravelerModal: () => void;
  onOpenSyncModal: () => void;
  syncStatus: 'synced' | 'syncing' | 'local' | 'error';
  syncBackendLabel: string;
  onForceRefresh: () => void;
  checklistSummary: string;
  children: React.ReactNode;
}

export const AppShell: React.FC<AppShellProps> = ({
  trip,
  activeTab,
  onSelectTab,
  activeTraveler,
  onSelectTraveler,
  onOpenTravelerModal,
  onOpenSyncModal,
  syncStatus,
  syncBackendLabel,
  onForceRefresh,
  children,
}) => {
  const [overHero, setOverHero] = useState(false);
  const [showBackTop, setShowBackTop] = useState(false);

  useEffect(() => {
    const updateTone = () => {
      setShowBackTop(activeTab !== 'timeline' && window.scrollY > 900);
      if (activeTab !== 'timeline') {
        setOverHero(false);
        return;
      }
      const aperture = document.getElementById('alpine-aperture');
      if (aperture) {
        setOverHero(aperture.getBoundingClientRect().bottom > 74);
      } else {
        setOverHero(false);
      }
    };
    updateTone();
    window.addEventListener('scroll', updateTone, { passive: true });
    window.addEventListener('resize', updateTone, { passive: true });
    return () => {
      window.removeEventListener('scroll', updateTone);
      window.removeEventListener('resize', updateTone);
    };
  }, [activeTab]);

  const navItems: {
    key: TabKey;
    label: string;
    icon: React.FC<{ className?: string }>;
  }[] = [
    { key: 'timeline', label: '行程', icon: CalendarDays },
    { key: 'wishlist', label: '画册', icon: Heart },
    { key: 'vault', label: '凭证', icon: Ticket },
    { key: 'checklist', label: '清单', icon: CheckSquare },
  ];

  const travelerA = trip.travelers.a;
  const travelerB = trip.travelers.b;

  const syncDotClass =
    syncStatus === 'synced'
      ? overHero
        ? 'bg-[#7ED6B8]'
        : 'bg-[#2B5C4D]'
      : syncStatus === 'error'
        ? overHero
          ? 'bg-[#F08A80]'
          : 'bg-[#B4342B]'
        : overHero
          ? 'bg-[#94C9E4]'
          : 'bg-[#2B5972]';

  return (
    <div className="min-h-screen bg-[#ECEEE8] text-[#171A1D]">
      {/* Pure Floating Editorial Top Bar — transparent over hero, crisp white paper below */}
      <header
        className={`fixed top-0 right-0 left-0 z-40 transition-all duration-300 ${
          overHero
            ? 'bg-transparent text-[#F6F7F5] [text-shadow:0_1px_12px_rgba(12,16,20,0.48)]'
            : 'border-b border-[#D8DBD4] bg-[#FFFFFF]/96 text-[#171A1D] backdrop-blur-md'
        }`}
      >
        <div className="mx-auto flex h-[68px] max-w-[1360px] items-center justify-between gap-3 px-4 sm:gap-4 sm:px-10">
          {/* Left: Quiet Brand Monogram */}
          <button
            type="button"
            onClick={() => onSelectTab('timeline')}
            className="inline-flex min-w-0 items-center gap-2 text-left transition-opacity hover:opacity-80 sm:gap-2.5"
          >
            <HokkaidoMark className="h-[18px] w-[18px] shrink-0" inverted={overHero} />
            <span className="font-editorial truncate text-[15px] font-normal tracking-[0.18em] sm:text-[16px] sm:tracking-[0.22em]">
              {trip.title}
            </span>
          </button>

          {/* Center: Whisper-Minimal Pure-Text Navigation (zero count pills, zero boxes) */}
          <nav aria-label="主功能导航" className="hidden items-center gap-9 lg:flex">
            {navItems.map((item) => {
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => onSelectTab(item.key)}
                  aria-current={active ? 'page' : undefined}
                  className={`relative py-1.5 text-[13px] tracking-[0.18em] transition-colors ${
                    active
                      ? overHero
                        ? 'text-[#F6F7F5]'
                        : 'text-[#171A1D]'
                      : overHero
                        ? 'text-[#F6F7F5]/84 hover:text-[#F6F7F5]'
                        : 'text-[#525A60] hover:text-[#171A1D]'
                  }`}
                >
                  <span>{item.label}</span>
                  {active && (
                    <span
                      className={`absolute right-0 bottom-0 left-0 h-px ${
                        overHero ? 'bg-[#F6F7F5]' : 'bg-[#171A1D]'
                      }`}
                      aria-hidden="true"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right: Borderless Editorial Text Controls */}
          <div className="flex shrink-0 items-center gap-2.5 text-[12px] tracking-[0.04em] sm:gap-5 sm:tracking-[0.06em]">
            <div role="group" aria-label="切换当前编辑身份" className="inline-flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => onSelectTraveler('a')}
                className={`inline-flex h-10 items-center gap-1.5 transition-colors ${
                  activeTraveler === 'a'
                    ? overHero
                      ? 'font-medium text-[#F6F7F5] underline decoration-1 underline-offset-[6px]'
                      : 'font-medium text-[#171A1D] underline decoration-1 underline-offset-[6px]'
                    : overHero
                      ? 'text-[#F6F7F5]/82 hover:text-[#F6F7F5]'
                      : 'text-[#525A60] hover:text-[#171A1D]'
                }`}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#4F8FB0]" />
                <span>{travelerA.name}</span>
              </button>
              <span className={overHero ? 'text-[#F6F7F5]/45' : 'text-[#525A60]/55'} aria-hidden="true">
                /
              </span>
              <button
                type="button"
                onClick={() => onSelectTraveler('b')}
                className={`inline-flex h-10 items-center gap-1.5 transition-colors ${
                  activeTraveler === 'b'
                    ? overHero
                      ? 'font-medium text-[#F6F7F5] underline decoration-1 underline-offset-[6px]'
                      : 'font-medium text-[#171A1D] underline decoration-1 underline-offset-[6px]'
                    : overHero
                      ? 'text-[#F6F7F5]/82 hover:text-[#F6F7F5]'
                      : 'text-[#525A60] hover:text-[#171A1D]'
                }`}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#529980]" />
                <span>{travelerB.name}</span>
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenTravelerModal}
              aria-label="修改旅伴昵称"
              title="修改旅伴昵称"
              className={`inline-flex h-10 min-w-[36px] items-center justify-center text-[11.5px] transition-colors sm:min-w-0 ${
                overHero
                  ? 'text-[#F6F7F5]/84 hover:text-[#F6F7F5]'
                  : 'text-[#525A60] hover:text-[#171A1D]'
              }`}
            >
              <UserPen className="h-3.5 w-3.5 sm:hidden" />
              <span className="hidden sm:inline">昵称</span>
            </button>

            <span className="h-3 w-px bg-current opacity-25" aria-hidden="true" />

            <div className="inline-flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={onOpenSyncModal}
                aria-label={`同步状态：${syncBackendLabel}`}
                className={`inline-flex h-10 items-center gap-1.5 transition-colors ${
                  overHero
                    ? 'text-[#F6F7F5]/92 hover:text-[#F6F7F5]'
                    : 'text-[#171A1D] hover:text-[#2B5972]'
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${syncDotClass}`} />
                <span className="sm:hidden">同步</span>
                <span className="hidden sm:inline">{syncBackendLabel}</span>
              </button>
              <button
                type="button"
                onClick={onForceRefresh}
                aria-label="刷新同步"
                title="立即拉取最新行程"
                className={`hidden h-8 w-6 items-center justify-center transition-colors sm:inline-flex ${
                  overHero
                    ? 'text-[#F6F7F5]/82 hover:text-[#F6F7F5]'
                    : 'text-[#525A60] hover:text-[#171A1D]'
                }`}
              >
                <RefreshCw
                  className={`h-3 w-3 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`}
                />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content Stage */}
      <main
        className={
          activeTab === 'timeline'
            ? 'pt-[68px] pb-[68px] md:h-screen md:overflow-hidden md:pb-[56px] lg:pb-0'
            : 'pt-[68px] pb-32 lg:pb-24'
        }
      >
        {children}
      </main>

      {/* Quiet Floating Back-to-Top Control (appears after deep scroll across 72-item gallery / folio) */}
      {showBackTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="回到顶部"
          title="回到顶部"
          className="fixed right-3.5 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#D4D7D0] bg-[#FFFFFF]/95 text-[#171A1D] shadow-[0_2px_10px_rgba(23,26,29,0.08)] backdrop-blur-sm transition-colors hover:border-[#171A1D] active:scale-95 lg:right-8 lg:bottom-8"
        >
          <ArrowUp className="h-4 w-4 stroke-[1.7]" />
        </button>
      )}

      {/* Mobile Whisper-Clean Bottom Nav */}
      <nav
        aria-label="移动端底部导航"
        className="fixed right-0 bottom-0 left-0 z-40 border-t border-[#D8DBD4] bg-[#FFFFFF]/96 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      >
        <div className="grid grid-cols-4">
          {navItems.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => onSelectTab(tab.key)}
                aria-current={active ? 'page' : undefined}
                className={`relative flex min-h-[56px] flex-col items-center justify-center gap-1 text-[11px] tracking-[0.12em] transition-colors ${
                  active ? 'font-medium text-[#171A1D]' : 'text-[#525A60] hover:text-[#171A1D]'
                }`}
              >
                {active && (
                  <span
                    className="absolute top-0 right-6 left-6 h-[1.5px] bg-[#171A1D]"
                    aria-hidden="true"
                  />
                )}
                <Icon className="h-[17px] w-[17px] stroke-[1.45]" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
};
