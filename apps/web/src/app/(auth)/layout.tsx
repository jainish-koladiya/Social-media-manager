import type { ReactNode } from 'react';

import { BrandMark } from '@/components/brand-mark';

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-surface-2 px-4 py-12">
      <BrandMark className="mb-8" />
      <div className="w-full max-w-sm rounded-sm border border-line bg-surface p-6 sm:p-8">
        {children}
      </div>
      <p className="mt-6 text-xs text-ink-2">One idea. Six platforms. Ready-to-publish content.</p>
    </main>
  );
}
