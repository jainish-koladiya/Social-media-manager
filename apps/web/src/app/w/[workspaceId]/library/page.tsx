'use client';

import { BookOpen } from 'lucide-react';
import Link from 'next/link';

import { PageHeader } from '@/components/shell/app-shell';
import { Button } from '@/components/ui/button';
import { Card, CardBody } from '@/components/ui/card';
import { Alert, EmptyState } from '@/components/ui/feedback';
import { PageSpinner } from '@/components/ui/spinner';
import { IdeasTable } from '@/features/ideas/ideas-table';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { useIdeas } from '@/lib/queries';

export default function LibraryPage() {
  const { workspace } = useWorkspace();
  const ideas = useIdeas(workspace.id, 20);
  const items = ideas.data?.pages.flatMap((page) => page.items) ?? [];

  return (
    <>
      <PageHeader title="Library" />
      <Card>
        <CardBody>
          {ideas.isPending ? <PageSpinner /> : null}
          {ideas.isError ? <Alert tone="danger">{ideas.error.message}</Alert> : null}
          {ideas.isSuccess && items.length === 0 ? (
            <EmptyState
              icon={<BookOpen className="size-5" />}
              title="Your library is empty"
              description="Every idea you create, with all its post versions, is kept here."
              action={
                <Link
                  href={`/w/${workspace.id}/create`}
                  className="text-sm font-medium underline underline-offset-4"
                >
                  Create posts
                </Link>
              }
            />
          ) : null}
          {items.length > 0 ? <IdeasTable workspaceId={workspace.id} ideas={items} /> : null}
          {ideas.hasNextPage ? (
            <div className="mt-4 flex justify-center">
              <Button
                variant="outline"
                loading={ideas.isFetchingNextPage}
                onClick={() => void ideas.fetchNextPage()}
              >
                Load more
              </Button>
            </div>
          ) : null}
        </CardBody>
      </Card>
    </>
  );
}
