import type {
  Brand,
  BrandInput,
  CreateIdeaInput,
  CreateIdeaResponse,
  GeneratedPost,
  IdeaBundle,
  IdeaListItem,
  MeResponse,
  PostBody,
  Run,
  RunStatus,
  SessionUser,
  Tone,
  WorkspaceSummary,
} from '@acs/contracts';
import { PLATFORMS, type Platform, validatePost } from '@acs/platform-rules';

import { ApiRequestError, type RequestOptions } from '@/lib/api';

import {
  MOCK_BRANDS,
  MOCK_USER,
  MOCK_WORKSPACE,
  type MockIdea,
  agentsPosts,
  createMockIdeas,
  genericPosts,
} from './fixtures';

/**
 * In-browser stand-in for the API (NEXT_PUBLIC_MOCK_API=true), so the UI can
 * be built and reviewed without the backend, a database or AI keys. State
 * lives in memory and resets on reload. New runs step through their statuses
 * on a timer, like the real worker.
 */

const LATENCY_MS = 250;

/** Timeline of a mock run: [status, ms after start]. */
const TIMELINE: Array<[RunStatus, number]> = [
  ['queued', 0],
  ['researching', 1500],
  ['writing', 4500],
  ['reviewing', 8000],
  ['done', 10000],
];

interface MockState {
  signedIn: boolean;
  user: SessionUser;
  workspaces: WorkspaceSummary[];
  brands: Brand[];
  ideas: MockIdea[];
}

function initialState(): MockState {
  const ideas = createMockIdeas();
  // One run still in progress, so the live progress UI can be seen.
  const inProgress: MockIdea = {
    idea: {
      id: crypto.randomUUID(),
      prompt: 'Our 2026 year in review: what we shipped and what we learned.',
      tone: 'friendly',
      audience: '',
      platforms: [...PLATFORMS],
      researchEnabled: true,
      createdAt: new Date().toISOString(),
    },
    runId: crypto.randomUUID(),
    status: 'queued',
    error: null,
    summary: null,
    sources: [],
    posts: [],
    startedAt: Date.now(),
  };
  return {
    signedIn: true,
    user: { ...MOCK_USER },
    workspaces: [{ ...MOCK_WORKSPACE }],
    brands: MOCK_BRANDS.map((brand) => ({ ...brand })),
    ideas: [inProgress, ...ideas],
  };
}

const state: MockState = initialState();

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function notFound(what: string): never {
  throw new ApiRequestError(404, 'NOT_FOUND', `${what} not found.`);
}

/** Advances a timed run and creates its posts when it finishes. */
function advance(entry: MockIdea): void {
  if (entry.startedAt === undefined || entry.status === 'done' || entry.status === 'failed') return;
  const elapsed = Date.now() - entry.startedAt;
  const steps = TIMELINE.filter(
    ([status]) => status !== 'researching' || entry.idea.researchEnabled,
  );
  const reached = steps.filter(([, at]) => elapsed >= at).at(-1);
  entry.status = reached?.[0] ?? 'queued';

  if (entry.status === 'done' && entry.posts.length === 0) {
    const created = new Date().toISOString();
    const posts = entry.idea.prompt.toLowerCase().includes('agent')
      ? agentsPosts(created)
      : genericPosts(entry.idea.prompt.replace(/\.$/u, ''), created, ['Update', 'Team']);
    entry.posts = posts.filter((post) => entry.idea.platforms.includes(post.platform));
    entry.summary = entry.idea.researchEnabled
      ? 'Example summary generated in mock mode. Connect the API for real research.'
      : null;
  }
}

function toRun(entry: MockIdea): Run {
  advance(entry);
  return {
    id: entry.runId,
    ideaId: entry.idea.id,
    status: entry.status,
    error: entry.error,
    createdAt: entry.idea.createdAt,
    finishedAt: entry.status === 'done' || entry.status === 'failed' ? entry.idea.createdAt : null,
  };
}

function workspaceOr404(workspaceId: string | undefined): WorkspaceSummary {
  return (
    state.workspaces.find((workspace) => workspace.id === workspaceId) ?? notFound('Workspace')
  );
}

function requireSession(): void {
  if (!state.signedIn) throw new ApiRequestError(401, 'UNAUTHENTICATED', 'Sign in to continue.');
}

function listIdeas(url: URL): { items: IdeaListItem[]; nextCursor: string | null } {
  const limit = Number(url.searchParams.get('limit') ?? 20);
  const cursor = url.searchParams.get('cursor');
  const start = cursor ? state.ideas.findIndex((entry) => entry.idea.id === cursor) + 1 : 0;
  const page = state.ideas.slice(start, start + limit);
  const items = page.map((entry) => {
    advance(entry);
    return { ...entry.idea, status: entry.status, postCount: entry.posts.length };
  });
  const hasMore = start + limit < state.ideas.length;
  return { items, nextCursor: hasMore ? (page.at(-1)?.idea.id ?? null) : null };
}

function createIdea(workspace: WorkspaceSummary, input: CreateIdeaInput): CreateIdeaResponse {
  const prompt = input.prompt?.trim() ?? '';
  if (prompt.length < 3) {
    throw new ApiRequestError(400, 'VALIDATION_FAILED', 'Some fields are invalid.', [
      { path: 'prompt', message: 'Write at least 3 characters.' },
    ]);
  }
  const researchEnabled = input.researchEnabled ?? true;
  const cost = researchEnabled ? 2 : 1;
  if (workspace.creditBalance < cost) {
    throw new ApiRequestError(
      402,
      'INSUFFICIENT_CREDITS',
      `This needs ${cost} credits; you have ${workspace.creditBalance}.`,
    );
  }
  workspace.creditBalance -= cost;

  const entry: MockIdea = {
    idea: {
      id: crypto.randomUUID(),
      prompt,
      tone: (input.tone ?? 'professional') as Tone,
      audience: input.audience ?? '',
      platforms: (input.platforms?.length ? input.platforms : [...PLATFORMS]) as Platform[],
      researchEnabled,
      createdAt: new Date().toISOString(),
    },
    runId: crypto.randomUUID(),
    status: 'queued',
    error: null,
    summary: null,
    sources: [],
    posts: [],
    startedAt: Date.now(),
  };
  state.ideas.unshift(entry);
  return { ideaId: entry.idea.id, runId: entry.runId, creditsReserved: cost };
}

function saveVersion(postId: string, postBody: PostBody): GeneratedPost {
  for (const entry of state.ideas) {
    const post = entry.posts.find((candidate) => candidate.id === postId);
    if (!post) continue;
    const check = validatePost(post.platform, { text: postBody.text, title: postBody.title });
    post.current = {
      id: crypto.randomUUID(),
      versionNo: post.current.versionNo + 1,
      author: 'user',
      body: postBody,
      review: {
        score: post.current.review?.score ?? 80,
        issues: check.issues.map(({ code, severity, message }) => ({ code, severity, message })),
        suggestions: [],
      },
      createdAt: new Date().toISOString(),
    };
    return structuredClone(post);
  }
  return notFound('Post');
}

export async function mockApi<T>(path: string, options: RequestOptions = {}): Promise<T> {
  await delay(LATENCY_MS);
  const method = options.method ?? 'GET';
  const url = new URL(path, 'http://mock.local');
  const [, ...parts] = url.pathname.split('/').filter(Boolean); // drop "v1"
  const route = `${method} /${parts.join('/')}`;
  const result = (value: unknown) => structuredClone(value) as T;

  // Auth
  if (route === 'POST /auth/sign-in' || route === 'POST /auth/sign-up') {
    state.signedIn = true;
    const input = (options.body ?? {}) as { name?: string; email?: string };
    if (input.name) state.user.name = input.name;
    if (input.email) state.user.email = input.email;
    return result({ user: state.user });
  }
  if (route === 'POST /auth/sign-out') {
    state.signedIn = false;
    return undefined as T;
  }
  if (route === 'POST /auth/verify-email')
    return result({ user: { ...state.user, emailVerified: true } });
  if (route === 'POST /auth/resend-verification') return undefined as T;

  requireSession();

  if (route === 'GET /me') {
    return result({ user: state.user, workspaces: state.workspaces } satisfies MeResponse);
  }
  if (route === 'POST /workspaces') {
    const name = String((options.body as { name?: string } | undefined)?.name ?? 'New workspace');
    const workspace: WorkspaceSummary = {
      id: crypto.randomUUID(),
      name,
      slug: name.toLowerCase().replace(/[^a-z0-9]+/gu, '-'),
      role: 'owner',
      plan: 'free',
      creditBalance: 20,
    };
    state.workspaces.push(workspace);
    return result(workspace);
  }

  if (parts[0] !== 'workspaces') notFound(`Mock route ${route}`);
  const workspace = workspaceOr404(parts[1]);
  const resource = parts[2];
  const resourceId = parts[3];

  if (!resource && method === 'GET') return result(workspace);

  if (resource === 'ideas') {
    if (method === 'GET' && !resourceId) return result(listIdeas(url));
    if (method === 'POST' && !resourceId)
      return result(createIdea(workspace, (options.body ?? {}) as CreateIdeaInput));
    if (method === 'GET' && resourceId) {
      const entry =
        state.ideas.find((candidate) => candidate.idea.id === resourceId) ?? notFound('Idea');
      const run = toRun(entry);
      return result({
        idea: entry.idea,
        run,
        summary: entry.summary,
        sources: entry.sources,
        posts: entry.posts,
      } satisfies IdeaBundle);
    }
  }

  if (resource === 'runs' && resourceId && method === 'GET') {
    const entry =
      state.ideas.find((candidate) => candidate.runId === resourceId) ?? notFound('Run');
    return result(toRun(entry));
  }

  if (resource === 'posts' && resourceId && parts[4] === 'versions' && method === 'POST') {
    return result(saveVersion(resourceId, (options.body as { body: PostBody }).body));
  }

  if (resource === 'brands') {
    if (method === 'GET') return result(state.brands);
    if (method === 'POST') {
      const brand: Brand = {
        ...(options.body as BrandInput),
        id: crypto.randomUUID(),
        workspaceId: workspace.id,
      };
      state.brands.push(brand);
      return result(brand);
    }
    if (method === 'DELETE' && resourceId) {
      state.brands = state.brands.filter((brand) => brand.id !== resourceId);
      return undefined as T;
    }
  }

  return notFound(`Mock route ${route}`);
}
