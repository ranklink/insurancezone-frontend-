import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';
import { endCacheSession, isCurrentCacheSession, sessionGeneration } from '@/lib/session-cache';
describe('Sign-out cache isolation', () => {
 it('rejects a pending mutation generation after sign-out', () => {
  const client = new QueryClient();
  const generation = sessionGeneration(client);
  expect(isCurrentCacheSession(client, generation)).toBe(true);
  endCacheSession(client);
  expect(isCurrentCacheSession(client, generation)).toBe(false);
 });
 it('keeps other clients independent', () => {
  const a = new QueryClient(); const b = new QueryClient();
  endCacheSession(a);
  expect(isCurrentCacheSession(b, 0)).toBe(true);
 });
});
