import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { readCompetencyFramework } from '../services/skill/competencyFrameworkRead';
import { searchLearnerFrameworks } from '../services/skill/learnerFrameworks';
import { useFrameworkNames, useLearnerFrameworkSearch } from './useLearnerFrameworks';

let channel: string | null = 'org1';
vi.mock('../services/ChannelManager', () => ({ ChannelManager: { getChannelId: () => channel } }));
vi.mock('../AppInitializer', () => ({ AppInitializer: { isInitialized: () => true } }));
vi.mock('../services/skill/learnerFrameworks', async (orig) => ({
  ...(await orig<typeof import('../services/skill/learnerFrameworks')>()),
  searchLearnerFrameworks: vi.fn(),
}));
vi.mock('../services/skill/competencyFrameworkRead', async (orig) => ({
  ...(await orig<typeof import('../services/skill/competencyFrameworkRead')>()),
  readCompetencyFramework: vi.fn(),
}));

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    {children}
  </QueryClientProvider>
);

beforeEach(() => {
  vi.clearAllMocks();
  channel = 'org1';
});

describe('useLearnerFrameworkSearch', () => {
  it("searches the learner's org once enabled", async () => {
    vi.mocked(searchLearnerFrameworks).mockResolvedValue([{ id: 'fw', name: 'Nursing' }]);
    const { result } = renderHook(() => useLearnerFrameworkSearch('nur', true), { wrapper });
    await waitFor(() => expect(result.current.frameworks).toHaveLength(1));
    expect(searchLearnerFrameworks).toHaveBeenCalledWith('org1', 'nur');
  });

  it('waits while disabled, or until the channel is known', () => {
    renderHook(() => useLearnerFrameworkSearch('', false), { wrapper });
    channel = null;
    const { result } = renderHook(() => useLearnerFrameworkSearch('', true), { wrapper });
    expect(searchLearnerFrameworks).not.toHaveBeenCalled();
    expect(result.current.isLoading).toBe(true);
  });
});

describe('useFrameworkNames', () => {
  it('names frameworks from their read, keeping the id when a read fails', async () => {
    vi.mocked(readCompetencyFramework).mockImplementation(async (id) => {
      if (id === 'gone') throw new Error('404');
      return { framework: { name: 'Nursing' } };
    });
    const { result } = renderHook(() => useFrameworkNames(['fw', 'gone', 'fw']), { wrapper });
    await waitFor(() => expect(result.current('fw')).toBe('Nursing'));
    expect(result.current('gone')).toBe('gone');
  });
});
