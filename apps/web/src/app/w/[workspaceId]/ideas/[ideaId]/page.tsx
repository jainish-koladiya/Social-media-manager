'use client';

import { useQueryClient } from '@tanstack/react-query';
import { ExternalLink } from 'lucide-react';
import { useParams } from 'next/navigation';
import { useEffect } from 'react';

import { PageHeader } from '@/components/shell/app-shell';
import { RunStatusBadge } from '@/components/ui/badge';
import { Card, CardBody, CardHeader } from '@/components/ui/card';
import { Alert } from '@/components/ui/feedback';
import { PageSpinner } from '@/components/ui/spinner';
import { RunProgress } from '@/features/create/run-progress';
import { PostWorkbench } from '@/features/preview/post-workbench';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { formatDateTime } from '@/lib/format';
import { keys, useIdea } from '@/lib/queries';
import { useRunEvents } from '@/lib/use-run-events';

export default function IdeaPage() {
  const { ideaId } = useParams<{ ideaId: string }>();
  const { workspace } = useWorkspace();
  const client = useQueryClient();
  const idea = useIdea(workspace.id, ideaId);

  const run = idea.data?.run ?? null;
  const inProgress = run !== null && run.status !== 'done' && run.status !== 'failed';
  const progress = useRunEvents(workspace.id, inProgress ? run.id : null);

  // When a run finishes while this page is open, load the new posts.
  useEffect(() => {
    if (progress.status === 'done' || progress.status === 'failed') {
      void client.invalidateQueries({ queryKey: keys.idea(workspace.id, ideaId) });
    }
  }, [client, ideaId, progress.status, workspace.id]);

  if (idea.isPending) return <PageSpinner />;
  if (idea.isError) return <Alert tone="danger">{idea.error.message}</Alert>;

  const { idea: details, posts, sources, summary } = idea.data;

  return (
    <>
      <PageHeader
        title="Posts"
        actions={<RunStatusBadge status={progress.status ?? run?.status ?? null} />}
      />

      <div className="grid gap-6 2xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-6">
          {run?.status === 'failed' && run.error ? <Alert tone="danger">{run.error}</Alert> : null}

          {inProgress ? (
            <Card>
              <CardHeader title="Creating your posts" />
              <CardBody>
                <RunProgress
                  status={progress.status ?? run.status}
                  researchEnabled={details.researchEnabled}
                />
              </CardBody>
            </Card>
          ) : null}

          {posts.length > 0 ? (
            <PostWorkbench
              posts={posts}
              author={workspace.name}
              workspaceId={workspace.id}
              ideaId={details.id}
              canEdit={workspace.role !== 'viewer'}
            />
          ) : null}
        </div>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader title="Idea" />
            <CardBody className="flex flex-col gap-3 text-sm">
              <p className="whitespace-pre-line">{details.prompt}</p>
              <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-ink-2">
                <dt>Tone</dt>
                <dd className="text-ink capitalize">{details.tone}</dd>
                {details.audience ? (
                  <>
                    <dt>Audience</dt>
                    <dd className="text-ink">{details.audience}</dd>
                  </>
                ) : null}
                <dt>Created</dt>
                <dd className="text-ink">{formatDateTime(details.createdAt)}</dd>
              </dl>
            </CardBody>
          </Card>

          {details.researchEnabled ? (
            <Card>
              <CardHeader
                title="Research"
                description="Facts in the posts come from these sources."
              />
              <CardBody className="flex flex-col gap-3">
                {summary ? <p className="text-sm text-ink-90">{summary}</p> : null}
                {sources.length === 0 ? (
                  <p className="text-sm text-ink-2">No sources were found for this idea.</p>
                ) : (
                  <ol className="flex flex-col gap-2">
                    {sources.map((source, index) => (
                      <li key={source.id} className="flex gap-2 text-sm">
                        <span className="text-ink-3">{index + 1}.</span>
                        <a
                          href={source.url}
                          target="_blank"
                          rel="noopener noreferrer nofollow"
                          className="inline-flex min-w-0 items-start gap-1 hover:underline"
                        >
                          <span className="line-clamp-2">{source.title}</span>
                          <ExternalLink aria-hidden className="mt-0.5 size-3 shrink-0 text-ink-3" />
                        </a>
                      </li>
                    ))}
                  </ol>
                )}
              </CardBody>
            </Card>
          ) : null}
        </div>
      </div>
    </>
  );
}
