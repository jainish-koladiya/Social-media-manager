'use client';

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
  SessionUser,
  SignInRequest,
  SignUpRequest,
  WorkspaceSummary,
} from '@acs/contracts';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { ApiRequestError, api, newIdempotencyKey } from './api';

export const keys = {
  me: ['me'] as const,
  ideas: (workspaceId: string) => ['workspaces', workspaceId, 'ideas'] as const,
  idea: (workspaceId: string, ideaId: string) =>
    ['workspaces', workspaceId, 'ideas', ideaId] as const,
  brands: (workspaceId: string) => ['workspaces', workspaceId, 'brands'] as const,
};

interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

export function useMe() {
  return useQuery({
    queryKey: keys.me,
    queryFn: ({ signal }) => api<MeResponse>('/v1/me', { signal }),
    retry: (count, error) =>
      !(error instanceof ApiRequestError && error.status === 401) && count < 2,
  });
}

export function useSignIn() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: SignInRequest) =>
      api<{ user: SessionUser }>('/v1/auth/sign-in', { method: 'POST', body }),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.me }),
  });
}

export function useSignUp() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (body: SignUpRequest) =>
      api<{ user: SessionUser }>('/v1/auth/sign-up', { method: 'POST', body }),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.me }),
  });
}

export function useSignOut() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => api<void>('/v1/auth/sign-out', { method: 'POST' }),
    onSettled: () => client.clear(),
  });
}

export function useVerifyEmail() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (token: string) =>
      api<{ user: SessionUser }>('/v1/auth/verify-email', { method: 'POST', body: { token } }),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.me }),
  });
}

export function useResendVerification() {
  return useMutation({
    mutationFn: () => api<void>('/v1/auth/resend-verification', { method: 'POST' }),
  });
}

export function useCreateWorkspace() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (name: string) =>
      api<WorkspaceSummary>('/v1/workspaces', { method: 'POST', body: { name } }),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.me }),
  });
}

export function useIdeas(workspaceId: string, limit = 20) {
  return useInfiniteQuery({
    queryKey: [...keys.ideas(workspaceId), limit],
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) => {
      const params = new URLSearchParams({ limit: String(limit) });
      if (pageParam) params.set('cursor', pageParam);
      return api<Page<IdeaListItem>>(`/v1/workspaces/${workspaceId}/ideas?${params}`, { signal });
    },
    getNextPageParam: (last) => last.nextCursor,
  });
}

export function useIdea(workspaceId: string, ideaId: string) {
  return useQuery({
    queryKey: keys.idea(workspaceId, ideaId),
    queryFn: ({ signal }) =>
      api<IdeaBundle>(`/v1/workspaces/${workspaceId}/ideas/${ideaId}`, { signal }),
  });
}

/**
 * Starts a run. The idempotency key is created once per submission and
 * reused if React Query retries, so a flaky network never double-charges.
 */
export function useCreateIdea(workspaceId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ input, key }: { input: CreateIdeaInput; key: string }) =>
      api<CreateIdeaResponse>(`/v1/workspaces/${workspaceId}/ideas`, {
        method: 'POST',
        body: input,
        idempotencyKey: key,
      }),
    onSuccess: () => {
      void client.invalidateQueries({ queryKey: keys.ideas(workspaceId) });
      void client.invalidateQueries({ queryKey: keys.me });
    },
  });
}

export { newIdempotencyKey };

export function useSavePostVersion(workspaceId: string, ideaId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ postId, body }: { postId: string; body: PostBody }) =>
      api<GeneratedPost>(`/v1/workspaces/${workspaceId}/posts/${postId}/versions`, {
        method: 'POST',
        body: { body },
      }),
    onSuccess: (post) => {
      client.setQueryData<IdeaBundle>(keys.idea(workspaceId, ideaId), (bundle) =>
        bundle
          ? { ...bundle, posts: bundle.posts.map((p) => (p.id === post.id ? post : p)) }
          : bundle,
      );
    },
  });
}

export function useBrands(workspaceId: string) {
  return useQuery({
    queryKey: keys.brands(workspaceId),
    queryFn: ({ signal }) => api<Brand[]>(`/v1/workspaces/${workspaceId}/brands`, { signal }),
  });
}

export function useCreateBrand(workspaceId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (input: BrandInput) =>
      api<Brand>(`/v1/workspaces/${workspaceId}/brands`, { method: 'POST', body: input }),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.brands(workspaceId) }),
  });
}

export function useDeleteBrand(workspaceId: string) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: (brandId: string) =>
      api<void>(`/v1/workspaces/${workspaceId}/brands/${brandId}`, { method: 'DELETE' }),
    onSuccess: () => client.invalidateQueries({ queryKey: keys.brands(workspaceId) }),
  });
}
