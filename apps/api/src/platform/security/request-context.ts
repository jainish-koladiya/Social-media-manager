import type { PlanCode, Role, SessionUser } from '@acs/contracts';

export interface Membership {
  workspaceId: string;
  userId: string;
  role: Role;
  plan: PlanCode;
}

declare module 'express-serve-static-core' {
  interface Request {
    /** Set by SessionGuard. */
    user?: SessionUser;
    sessionId?: string;
    /** Set by WorkspaceGuard on /v1/workspaces/:workspaceId/* routes. */
    membership?: Membership;
  }
}

const ROLE_RANK: Record<Role, number> = { viewer: 1, editor: 2, admin: 3, owner: 4 };

export function hasRole(actual: Role, required: Role): boolean {
  return ROLE_RANK[actual] >= ROLE_RANK[required];
}
