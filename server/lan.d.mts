// types for lan.mjs, which tests/lan.test.ts imports
export interface NetAddress { address: string; family: string | number; internal: boolean }
export function isLoopback(host: string): boolean;
export function lanAddress(interfaces: Record<string, NetAddress[] | undefined>): string | null;
export function reachableHost(listenHost: string | undefined, interfaces: Record<string, NetAddress[] | undefined>): string | null;
