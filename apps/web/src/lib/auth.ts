import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { AuthUser } from '@albatros/shared';
import { api, post } from './api';

export interface Me { user: AuthUser; tenant: { slug: string; name: string; logoText: string; brandColor: string; accentColor: string } | null }

export function useMe() {
  return useQuery<Me | null>({
    queryKey: ['me'],
    queryFn: async () => { try { return await api<Me>('/api/auth/me'); } catch { return null; } },
    staleTime: 60_000,
  });
}

export function useLogout() {
  const qc = useQueryClient();
  return async () => { await post('/api/auth/logout'); qc.setQueryData(['me'], null); qc.clear(); };
}
