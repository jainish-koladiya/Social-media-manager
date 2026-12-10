'use client';

import type { SessionUser, WorkspaceSummary } from '@acs/contracts';
import { type ReactNode, createContext, useContext } from 'react';

interface WorkspaceContextValue {
  user: SessionUser;
  workspace: WorkspaceSummary;
  workspaces: WorkspaceSummary[];
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({
  value,
  children,
}: {
  value: WorkspaceContextValue;
  children: ReactNode;
}) {
  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceContextValue {
  const value = useContext(WorkspaceContext);
  if (!value) throw new Error('useWorkspace must be used inside a workspace route.');
  return value;
}
