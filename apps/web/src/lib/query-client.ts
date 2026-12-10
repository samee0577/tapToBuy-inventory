import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';

import { ApiError } from './api-client';

/**
 * True when the server has ended this browser's session: the cookie expired or
 * was cleared, or the account was deactivated. A wrong password (also a 401, with
 * INVALID_CREDENTIALS) is deliberately not included.
 */
function isSessionEnded(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    ((error.status === 401 && error.code === 'UNAUTHORIZED') ||
      (error.status === 403 && error.code === 'USER_INACTIVE'))
  );
}

/**
 * Drops the cached identity when any request finds the session gone, so the route
 * guard sends the person to the sign-in form. Without this an expired session left
 * every screen showing errors until the page was reloaded.
 */
function handleSessionEnded(error: unknown): void {
  if (!isSessionEnded(error)) return;
  if (queryClient.getQueryData(queryKeys.session) === null) return;
  queryClient.setQueryData(queryKeys.session, null);
}

/**
 * Server state only. There is no Redux store: authentication lives in a react
 * context backed by a single /auth/me query, and everything else is fetched
 * state with cache keys derived from the request parameters.
 */
export const queryClient: QueryClient = new QueryClient({
  queryCache: new QueryCache({ onError: handleSessionEnded }),
  mutationCache: new MutationCache({ onError: handleSessionEnded }),
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: false,
      retry: (failureCount, error) => {
        // Never retry a request the server has definitively rejected.
        if (error instanceof ApiError && error.status >= 400 && error.status < 500) return false;
        return failureCount < 2;
      },
    },
    mutations: {
      retry: false,
    },
  },
});

export const queryKeys = {
  health: ['health'] as const,
  session: ['auth', 'me'] as const,
  dashboard: (range: string) => ['dashboard', range] as const,
  categories: (params: unknown) => ['categories', params] as const,
  categoryOptions: ['categories', 'options'] as const,
  products: (params: unknown) => ['products', 'list', params] as const,
  product: (id: string) => ['products', 'detail', id] as const,
  variants: (params: unknown) => ['inventory', 'list', params] as const,
  movements: (params: unknown) => ['inventory', 'history', params] as const,
  priceHistory: (variantId: string) => ['price-history', variantId] as const,
  users: (params: unknown) => ['users', 'list', params] as const,
  filterOptions: ['filters', 'options'] as const,
};
