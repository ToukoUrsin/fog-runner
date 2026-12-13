// Task 36.3: with npm run booth, /board's QR code takes the address phones reach the booth laptop at, not localhost.
import { describe, it, expect } from 'vitest';
import { lanAddress, reachableHost, isLoopback, type NetAddress } from '../server/lan.mjs';

const v4 = (address: string, internal = false): NetAddress => ({ address, family: 'IPv4', internal });
const v6 = (address: string): NetAddress => ({ address, family: 'IPv6', internal: false });
const LAPTOP = {
  lo: [v4('127.0.0.1', true)],
  docker0: [v4('172.17.0.1')],
  utun3: [v4('10.8.0.2')],
  en0: [v6('fe80::1'), v4('192.168.1.20')],
};

describe("the booth laptop's network address", () => {
  it("takes the Wi-Fi's private address over a container bridge, a VPN tunnel, IPv6 and loopback", () => {
    expect(lanAddress(LAPTOP)).toBe('192.168.1.20');
  });
  it('prefers a router range over a public address, and skips self-assigned ones', () => {
    expect(lanAddress({ eth0: [v4('203.0.113.7')], wlan0: [v4('169.254.3.3'), v4('10.0.0.5')] })).toBe('10.0.0.5');
    expect(lanAddress({ eth0: [v4('203.0.113.7')] })).toBe('203.0.113.7');
  });
  it('takes Node 18\'s numeric family too', () => {
    expect(lanAddress({ en0: [{ address: '192.168.0.9', family: 4, internal: false }] })).toBe('192.168.0.9');
  });
  it('has none with no network (the booth offline)', () => {
    expect(lanAddress({ lo: [v4('127.0.0.1', true)] })).toBeNull();
    expect(lanAddress({})).toBeNull();
  });
});

describe('the host phones reach', () => {
  it('is the network address when the server listens on every interface', () => {
    for (const host of [undefined, '', '0.0.0.0', '::']) expect(reachableHost(host, LAPTOP)).toBe('192.168.1.20');
  });
  it('is none when the server listens on this machine only', () => {
    for (const host of ['127.0.0.1', 'localhost', '::1']) expect(reachableHost(host, LAPTOP)).toBeNull();
  });
  it('is the address the server was told to listen on', () => {
    expect(reachableHost('192.168.1.20', LAPTOP)).toBe('192.168.1.20');
  });
  it('knows loopback names', () => {
    expect(['localhost', '127.0.0.1', '127.1.2.3', '::1', '[::1]'].every(isLoopback)).toBe(true);
    expect(['192.168.1.20', 'hk-cloud9.fly.dev', '10.0.0.1'].some(isLoopback)).toBe(false);
  });
});
