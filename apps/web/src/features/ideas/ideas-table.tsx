'use client';

import type { IdeaListItem } from '@acs/contracts';
import { getRules } from '@acs/platform-rules';
import Link from 'next/link';

import { RunStatusBadge } from '@/components/ui/badge';
import { formatDateTime } from '@/lib/format';

export function IdeasTable({ workspaceId, ideas }: { workspaceId: string; ideas: IdeaListItem[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] border-separate border-spacing-y-2 text-left text-sm">
        <thead>
          <tr className="text-xs text-ink-2">
            <th scope="col" className="rounded-l-sm bg-surface-2 px-4 py-2.5 font-medium">
              Idea
            </th>
            <th scope="col" className="bg-surface-2 px-4 py-2.5 font-medium">
              Platforms
            </th>
            <th scope="col" className="bg-surface-2 px-4 py-2.5 font-medium">
              Status
            </th>
            <th scope="col" className="rounded-r-sm bg-surface-2 px-4 py-2.5 font-medium">
              Created
            </th>
          </tr>
        </thead>
        <tbody>
          {ideas.map((idea) => (
            <tr key={idea.id} className="group">
              <td className="max-w-[360px] rounded-l-sm border-y border-l border-line px-4 py-3">
                <Link
                  href={`/w/${workspaceId}/ideas/${idea.id}`}
                  className="line-clamp-2 font-medium text-ink group-hover:underline"
                >
                  {idea.prompt}
                </Link>
              </td>
              <td className="border-y border-line px-4 py-3 text-ink-2">
                {idea.platforms.map((platform) => getRules(platform).label).join(', ')}
              </td>
              <td className="border-y border-line px-4 py-3">
                <RunStatusBadge status={idea.status} />
              </td>
              <td className="rounded-r-sm border-y border-r border-line px-4 py-3 whitespace-nowrap text-ink-2">
                {formatDateTime(idea.createdAt)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
