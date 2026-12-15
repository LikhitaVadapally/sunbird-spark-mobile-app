import { useQueries, useQuery } from '@tanstack/react-query';
import { useMemo } from 'react';
import { AppInitializer } from '../AppInitializer';
import { ChannelManager } from '../services/ChannelManager';
import {
  competencyFrameworkReadKey,
  FRAMEWORK_STALE_MS,
  readCompetencyFramework,
} from '../services/skill/competencyFrameworkRead';
import {
  frameworkNameOf,
  searchLearnerFrameworks,
  type FrameworkOption,
} from '../services/skill/learnerFrameworks';

/**
 * The org's Live competency frameworks matching `query` (searched on the server). The channel is
 * the one `AppInitializer` resolved from the learner's profile. `enabled` keeps the sheet from
 * searching until it is open. Ported from the portal's `hooks/useLearnerFrameworks.ts`.
 */
export function useLearnerFrameworkSearch(
  query: string,
  enabled: boolean,
): { frameworks: FrameworkOption[]; isLoading: boolean; isError: boolean } {
  const channel = ChannelManager.getChannelId() ?? '';
  const q = useQuery({
    queryKey: ['learnerFrameworks', channel, query.trim().toLowerCase()],
    queryFn: () => searchLearnerFrameworks(channel, query),
    enabled: enabled && Boolean(channel) && AppInitializer.isInitialized(),
    staleTime: FRAMEWORK_STALE_MS,
    placeholderData: (prev) => prev,
  });
  return { frameworks: q.data ?? [], isLoading: !channel || q.isLoading, isError: q.isError };
}

/**
 * Display names for framework ids, from the same cached framework read the skill names use, so a
 * framework already on the page costs nothing. An unreadable framework keeps its id.
 */
export function useFrameworkNames(frameworkIds: string[]): (frameworkId: string) => string {
  const key = JSON.stringify(
    [...new Set(frameworkIds.filter(Boolean))].sort((a, b) => a.localeCompare(b)),
  );
  const ids = useMemo(() => JSON.parse(key) as string[], [key]);
  const names = useQueries({
    queries: ids.map((id) => ({
      queryKey: competencyFrameworkReadKey(id),
      queryFn: () => readCompetencyFramework(id),
      enabled: AppInitializer.isInitialized(),
      staleTime: FRAMEWORK_STALE_MS,
      retry: false,
      select: frameworkNameOf,
    })),
    combine: (results) => results.map((r) => r.data),
  });
  return useMemo(() => {
    const byId = new Map(ids.map((id, i) => [id, names[i]]));
    return (frameworkId: string) => byId.get(frameworkId) ?? frameworkId;
  }, [ids, names]);
}
