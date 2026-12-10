import { AlertCircle, CheckCircle2, Info } from 'lucide-react';
import type { ReactNode } from 'react';

import { cn } from '@/lib/cn';

type AlertTone = 'info' | 'success' | 'danger';

const ALERT: Record<AlertTone, { box: string; Icon: typeof Info }> = {
  info: { box: 'bg-info-soft text-info', Icon: Info },
  success: { box: 'bg-success-soft text-success', Icon: CheckCircle2 },
  danger: { box: 'bg-danger-soft text-danger', Icon: AlertCircle },
};

export function Alert({
  tone = 'info',
  children,
  action,
  className,
}: {
  tone?: AlertTone;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  const { box, Icon } = ALERT[tone];
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cn('flex items-start gap-3 rounded-sm px-4 py-3 text-sm', box, className)}
    >
      <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
      <div className="min-w-0 flex-1 text-ink-90">{children}</div>
      {action}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-14 text-center">
      {icon ? (
        <div className="flex size-10 items-center justify-center rounded-sm border border-line text-ink-2">
          {icon}
        </div>
      ) : null}
      <div>
        <p className="text-base font-medium">{title}</p>
        {description ? <p className="mt-1 max-w-sm text-sm text-ink-2">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}
