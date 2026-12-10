'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { type ReactNode, useEffect } from 'react';

import { AppShell } from '@/components/shell/app-shell';
import { EmptyState } from '@/components/ui/feedback';
import { PageSpinner } from '@/components/ui/spinner';
import { WorkspaceProvider } from '@/features/workspace/workspace-context';
import { isUnauthenticated } from '@/lib/api';
import { useMe } from '@/lib/queries';

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  const { workspaceId } = useParams<{ workspaceId: string }>();
  const router = useRouter();
  const me = useMe();

  useEffect(() => {
    if (me.isError && isUnauthenticated(me.error)) router.replace('/sign-in');
  }, [me.error, me.isError, router]);

  if (!me.data) return <PageSpinner />;

  const workspace = me.data.workspaces.find((candidate) => candidate.id === workspaceId);
  if (!workspace) {
    return (
      <EmptyState
        title="Workspace not found"
        description="It may have been removed, or you are not a member."
        action={
          <Link href="/" className="text-sm font-medium underline underline-offset-4">
            Go to your workspaces
          </Link>
        }
      />
    );
  }

  return (
    <WorkspaceProvider value={{ user: me.data.user, workspace, workspaces: me.data.workspaces }}>
      <AppShell>{children}</AppShell>
    </WorkspaceProvider>
  );
}
