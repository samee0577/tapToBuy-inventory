import {
  Activity,
  Home,
  Menu,
  Package,
  ShoppingBag,
  UserRound,
  type LucideIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';

import { cn } from 'cn';

import { MustChangePasswordPrompt } from '@/components/route-guards';
import { ScreenErrorBoundary } from '@/components/screen-error-boundary';
import { useAuth } from '@/hooks/use-auth';

interface Tab {
  to: string;
  label: string;
  icon: LucideIcon;
  /** Other paths that count as this tab, so it stays highlighted deeper in. */
  match: (path: string) => boolean;
}

const startsWith = (prefix: string) => (path: string) =>
  path === prefix || path.startsWith(`${prefix}/`);

const SELL: Tab = { to: '/sell', label: 'Sell', icon: ShoppingBag, match: startsWith('/sell') };
const PRODUCTS: Tab = {
  to: '/products',
  label: 'Products',
  icon: Package,
  match: startsWith('/products'),
};
const ACTIVITY: Tab = {
  to: '/activity',
  label: 'Activity',
  icon: Activity,
  match: startsWith('/activity'),
};

/** Staff open on Sell; the owner opens on Home and keeps settings under More. */
const STAFF_TABS: Tab[] = [
  SELL,
  PRODUCTS,
  ACTIVITY,
  { to: '/me', label: 'Me', icon: UserRound, match: startsWith('/me') },
];
const OWNER_TABS: Tab[] = [
  { to: '/', label: 'Home', icon: Home, match: (path) => path === '/' },
  SELL,
  PRODUCTS,
  ACTIVITY,
  {
    to: '/more',
    label: 'More',
    icon: Menu,
    match: (path) => startsWith('/more')(path) || startsWith('/me')(path),
  },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { user, isAdmin } = useAuth();
  const { pathname } = useLocation();
  const tabs = isAdmin ? OWNER_TABS : STAFF_TABS;

  return (
    <div className="min-h-dvh bg-background lg:pl-60">
      {/* Laptop: a sidebar instead of a phone tab bar stretched across the screen. */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r bg-card px-3 py-5 lg:flex">
        <div className="mb-6 flex items-center gap-2.5 px-3">
          <div className="flex size-9 items-center justify-center rounded-xl bg-primary text-lg font-extrabold text-primary-foreground">
            T
          </div>
          <div className="min-w-0">
            <div className="font-bold">TapToBuy</div>
            <div className="truncate text-xs text-muted-foreground">
              {user?.name} · {isAdmin ? 'Owner' : 'Staff'}
            </div>
          </div>
        </div>
        <nav aria-label="Main" className="flex flex-col gap-1">
          {tabs.map((tab) => (
            <NavLink
              key={tab.to}
              to={tab.to}
              className={cn(
                'flex h-11 items-center gap-3 rounded-xl px-3 font-medium text-muted-foreground hover:bg-muted',
                tab.match(pathname) && 'bg-primary text-primary-foreground hover:bg-primary',
              )}
            >
              <tab.icon className="size-5" />
              {tab.label}
            </NavLink>
          ))}
        </nav>
      </aside>

      <MustChangePasswordPrompt />

      <main className="pb-28 lg:pb-10">
        <ScreenErrorBoundary resetKey={pathname}>{children}</ScreenErrorBoundary>
      </main>

      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 bg-card/95 shadow-[0_-6px_20px_rgb(0_0_0/0.06)] backdrop-blur lg:hidden dark:border-t dark:shadow-none"
      >
        <ul className="pb-safe mx-auto flex max-w-2xl">
          {tabs.map((tab) => {
            const active = tab.match(pathname);
            return (
              <li key={tab.to} className="flex-1">
                <NavLink
                  to={tab.to}
                  aria-current={active ? 'page' : undefined}
                  className={cn(
                    'flex h-16 flex-col items-center justify-center gap-1 text-[13px] font-medium text-muted-foreground',
                    active && 'font-bold text-primary',
                  )}
                >
                  <tab.icon className="size-6" strokeWidth={active ? 2.5 : 2} />
                  {tab.label}
                </NavLink>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
