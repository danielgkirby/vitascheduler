import type { ReactNode } from 'react';
import { CalendarCheck, CreditCard, House, Pill, Search, Sparkles, UserRound, type LucideIcon } from 'lucide-react';

export type TabId = 'today' | 'cabinet' | 'identify' | 'recommendations' | 'plans' | 'profile';

const TABS: { id: Exclude<TabId, 'profile'>; label: string; icon: typeof Pill }[] = [
  { id: 'today', label: 'Today', icon: CalendarCheck },
  { id: 'cabinet', label: 'My Cabinet', icon: Pill },
  { id: 'identify', label: 'Identify', icon: Search },
  { id: 'recommendations', label: 'Recommendations', icon: Sparkles },
  { id: 'plans', label: 'Plans', icon: CreditCard },
];

const MOBILE_TABS: { id: TabId; label: string; icon: LucideIcon }[] = [
  { id: 'today', label: 'Home', icon: House },
  { id: 'cabinet', label: 'My Cabinet', icon: Pill },
  { id: 'identify', label: 'Identify', icon: Search },
  { id: 'recommendations', label: 'Recommendations', icon: Sparkles },
  { id: 'profile', label: 'User Profile', icon: UserRound },
];

interface AppShellProps {
  activeTab: TabId;
  onTabChange: (tab: TabId) => void;
  children: ReactNode;
}

export default function AppShell({ activeTab, onTabChange, children }: AppShellProps) {
  const onProfile = activeTab === 'profile';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex h-20 max-w-6xl items-center justify-between gap-6 px-4 sm:h-24 sm:px-6">
          <button
            type="button"
            onClick={() => onTabChange('today')}
            aria-label="VitaScheduler, go to Home"
            title="Home"
            className="flex min-w-0 items-center rounded-lg transition-opacity duration-200 hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-offset-2"
          >
            <img
              src="/vitascheduler-logo.png"
              alt=""
              className="h-12 w-auto max-w-full object-contain sm:h-16"
            />
          </button>

          <nav className="hidden md:flex md:items-center md:gap-1" aria-label="Main">
            {TABS.map((tab) => {
              const Icon = tab.icon;
              const isActive = tab.id === activeTab;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onTabChange(tab.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`flex items-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition-colors duration-200 ${
                    isActive
                      ? 'bg-brand-50 text-brand-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {tab.label}
                </button>
              );
            })}
          </nav>

          {!onProfile && (
            <button
              type="button"
              onClick={() => onTabChange('profile')}
              aria-label="Open User Profile"
              title="User Profile"
              className="hidden h-11 md:flex w-11 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-brand-700 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-brand-300 hover:bg-brand-50 hover:shadow-md"
            >
              <UserRound className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pb-28 pt-6 sm:px-6 md:pb-12 md:pt-10">{children}</main>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden"
      >
        <div className="flex items-stretch justify-around px-1">
          {MOBILE_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = tab.id === activeTab;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onTabChange(tab.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`flex flex-auto flex-col items-center gap-1 whitespace-nowrap py-2 text-[11px] font-medium transition-colors duration-200 ${
                  isActive ? 'text-brand-700' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <span
                  className={`flex h-7 w-12 items-center justify-center rounded-full transition-colors duration-200 ${
                    isActive ? 'bg-brand-100' : ''
                  }`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                {tab.label}
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
