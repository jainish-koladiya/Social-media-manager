import { Sparkles } from 'lucide-react';

import { cn } from '@/lib/cn';

export function BrandMark({ className }: { className?: string }) {
  return (
    <span className={cn('inline-flex items-center gap-2 text-base font-semibold', className)}>
      <span className="flex size-7 items-center justify-center rounded-sm bg-ink text-surface">
        <Sparkles aria-hidden className="size-4" />
      </span>
      Content Studio
    </span>
  );
}
