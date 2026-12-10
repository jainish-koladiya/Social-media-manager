'use client';

import {
  BookOpen,
  HelpCircle,
  LayoutDashboard,
  LogOut,
  Menu,
  Palette,
  PenLine,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { type ReactNode, useState } from 'react';

import { BrandMark } from '@/components/brand-mark';
import { Badge } from '@/components/ui/badge';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { cn } from '@/lib/cn';
import { PLAN_LABEL, initials } from '@/lib/format';
import { useSignOut } from '@/lib/queries';

interface NavItem {
  href: string;
  label: string;
  icon: typeof LayoutDashboard;
  exact?: boolean;
}

function SidebarNav({ base, onNavigate }: { base: string; onNavigate?: () => void }) {
  const pathname = usePathname();
  const items: NavItem[] = [
    { href: base, label: 'Dashboard', icon: LayoutDashboard, exact: true },
    { href: `${base}/create`, label: 'Create posts', icon: PenLine },
    { href: `${base}/library`, label: 'Library', icon: BookOpen },
  ];
  const settings: NavItem[] = [{ href: `${base}/brand`, label: 'Brand kit', icon: Palette }];

  const renderItem = ({ href, label, icon: Icon, exact }: NavItem) => {
    const active = exact ? pathname === href : pathname.startsWith(href);
    return (
      <li key={href}>
        <Link
          href={href}
          onClick={onNavigate}
          aria-current={active ? 'page' : undefined}
          className={cn(
            'flex h-9 items-center gap-3 rounded-sm px-3 text-sm transition-colors',
            active ? 'bg-surface-3 font-medium text-ink' : 'text-ink-90 hover:bg-surface-3',
          )}
        >
          <Icon aria-hidden className="size-4" />
          {label}
        </Link>
      </li>
    );
  };

  return (
    <nav aria-label="Main" className="flex flex-1 flex-col gap-6 px-3 py-4">
      <ul className="flex flex-col gap-0.5">{items.map(renderItem)}</ul>
      <div>
        <p className="px-3 pb-2 text-xs font-medium tracking-wide text-ink-2 uppercase">
          Workspace
        </p>
        <ul className="flex flex-col gap-0.5">{settings.map(renderItem)}</ul>
      </div>
    </nav>
  );
}

function WorkspaceCard() {
  const { workspace } = useWorkspace();
  return (
    <div className="border-t border-line p-3">
      <div className="flex items-center gap-3 rounded-sm px-2 py-2">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-sm bg-surface-3 text-xs font-semibold">
          {initials(workspace.name)}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{workspace.name}</p>
          <p className="text-xs text-ink-2">
            {workspace.creditBalance} credits · {PLAN_LABEL[workspace.plan]}
          </p>
        </div>
      </div>
    </div>
  );
}

function UserMenu() {
  const { user } = useWorkspace();
  const router = useRouter();
  const signOut = useSignOut();
  return (
    <div className="flex items-center gap-3">
      <span
        aria-hidden
        className="flex size-8 items-center justify-center rounded-full bg-ink text-xs font-medium text-surface"
      >
        {initials(user.name)}
      </span>
      <span className="hidden text-sm font-medium sm:inline">{user.name}</span>
      <button
        type="button"
        onClick={() => signOut.mutate(undefined, { onSettled: () => router.replace('/sign-in') })}
        className="flex size-8 items-center justify-center rounded-sm text-ink-2 hover:bg-surface-3 hover:text-ink"
        aria-label="Sign out"
      >
        <LogOut aria-hidden className="size-4" />
      </button>
    </div>
  );
}

/** Sidebar + top bar layout, following the Venture CRM dashboard. */
export function AppShell({ children }: { children: ReactNode }) {
  const { workspace } = useWorkspace();
  const [open, setOpen] = useState(false);
  const base = `/w/${workspace.id}`;

  const sidebar = (
    <>
      <div className="flex h-14 items-center border-b border-line px-5">
        <BrandMark />
      </div>
      <SidebarNav base={base} onNavigate={() => setOpen(false)} />
      <WorkspaceCard />
    </>
  );

  return (
    <div className="flex min-h-dvh">
      <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r border-line bg-surface lg:flex">
        {sidebar}
      </aside>

      {open ? (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true">
          <button
            type="button"
            className="absolute inset-0 bg-ink/30"
            aria-label="Close menu"
            onClick={() => setOpen(false)}
          />
          <aside className="relative flex h-full w-64 flex-col bg-surface">{sidebar}</aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between gap-4 border-b border-line bg-surface/95 px-4 backdrop-blur sm:px-6">
          <button
            type="button"
            className="flex size-9 items-center justify-center rounded-sm hover:bg-surface-3 lg:hidden"
            onClick={() => setOpen((value) => !value)}
            aria-label={open ? 'Close menu' : 'Open menu'}
          >
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
          <div className="hidden items-center gap-2 lg:flex">
            <Badge tone="neutral">{workspace.creditBalance} credits left</Badge>
          </div>
          <div className="flex items-center gap-4">
            <a
              href="mailto:support@example.com"
              className="hidden items-center gap-1.5 text-sm text-ink-2 hover:text-ink sm:flex"
            >
              <HelpCircle aria-hidden className="size-4" />
              Help Center
            </a>
            <UserMenu />
          </div>
        </header>
        <main className="flex-1 bg-surface-2 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}

export function PageHeader({ title, actions }: { title: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-h5 font-medium">{title}</h1>
      {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
    </div>
  );
}
