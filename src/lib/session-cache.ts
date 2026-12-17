import type { QueryClient } from "@tanstack/react-query";
// Scope generations to each QueryClient so server requests never share session state.
const generations = new WeakMap<QueryClient, number>();
export const sessionGeneration = (client: QueryClient) => generations.get(client) ?? 0;
export const endCacheSession = (client: QueryClient) =>
  generations.set(client, sessionGeneration(client) + 1);
export const isCurrentCacheSession = (client: QueryClient, generation: number | undefined) =>
  generation !== undefined && generation === sessionGeneration(client);
