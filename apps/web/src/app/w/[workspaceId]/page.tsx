'use client';

import { ArrowRight, Coins, CreditCard, FileText, Lightbulb } from 'lucide-react';
import Link from 'next/link';
import type { ReactNode } from 'react';

import { PageHeader } from '@/components/shell/app-shell';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Alert, EmptyState } from '@/components/ui/feedback';
import { PageSpinner } from '@/components/ui/spinner';
import { IdeasTable } from '@/features/ideas/ideas-table';
import { VerifyEmailBanner } from '@/features/workspace/verify-email-banner';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { PLAN_LABEL } from '@/lib/format';
import { useIdeas } from '@/lib/queries';

function StatCard({
  icon,
  label,
  value,
  href,
}: {
  icon: ReactNode;
  label: string;
  value: ReactNode;
  href?: string;
}) {
  const body = (
    <Card className="h-full p-5 transition-colors hover:border-line-strong">
      <div className="flex items-start justify-between">
        <span className="flex size-8 items-center justify-center rounded-sm border border-line text-ink-2">
          {icon}
        </span>
        {href ? <ArrowRight aria-hidden className="size-4 text-ink-2" /> : null}
      </div>
      <p className="mt-4 text-sm text-ink-2">{label}</p>
      <p className="mt-1 text-h5 font-medium">{value}</p>
    </Card>
  );
  return href ? (
    <Link href={href} className="block">
      {body}
    </Link>
  ) : (
    body
  );
}

export default function DashboardPage() {
  const { workspace } = useWorkspace();
  const ideas = useIdeas(workspace.id, 10);
  const recent = ideas.data?.pages[0]?.items ?? [];
  const readyPosts = recent
    .filter((idea) => idea.status === 'done')
    .reduce((sum, idea) => sum + idea.postCount, 0);
  const base = `/w/${workspace.id}`;

  return (
    <>
      <PageHeader
        title="Dashboard"
        actions={
          <Link
            href={`${base}/create`}
            className="inline-flex h-9 items-center gap-2 rounded-sm bg-ink px-4 text-sm font-medium text-surface hover:bg-ink-90"
          >
            Create posts
          </Link>
        }
      />
      <VerifyEmailBanner />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          icon={<Coins className="size-4" />}
          label="Credits left"
          value={workspace.creditBalance}
        />
        <StatCard
          icon={<CreditCard className="size-4" />}
          label="Current plan"
          value={PLAN_LABEL[workspace.plan]}
        />
        <StatCard
          icon={<Lightbulb className="size-4" />}
          label="Recent ideas"
          value={recent.length}
          href={`${base}/library`}
        />
        <StatCard icon={<FileText className="size-4" />} label="Posts ready" value={readyPosts} />
      </div>

      <Card className="mt-6">
        <CardHeader
          title="Recent ideas"
          actions={
            <Link
              href={`${base}/library`}
              className="text-sm font-medium underline underline-offset-4"
            >
              View all
            </Link>
          }
        />
        <CardBody>
          {ideas.isPending ? <PageSpinner /> : null}
          {ideas.isError ? <Alert tone="danger">{ideas.error.message}</Alert> : null}
          {ideas.isSuccess && recent.length === 0 ? (
            <EmptyState
              icon={<Lightbulb className="size-5" />}
              title="No ideas yet"
              description="Write one or two lines and get native posts for six platforms."
              action={
                <Link
                  href={`${base}/create`}
                  className="text-sm font-medium underline underline-offset-4"
                >
                  Create your first posts
                </Link>
              }
            />
          ) : null}
          {recent.length > 0 ? <IdeasTable workspaceId={workspace.id} ideas={recent} /> : null}
        </CardBody>
      </Card>
    </>
  );
}
