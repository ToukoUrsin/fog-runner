// Where a phone in the line can reach this server (Task 36.3). /board on the booth laptop is opened at localhost, which a
// phone cannot reach, so its QR code takes the laptop's address on the venue's network instead. Pure: the caller passes
// os.networkInterfaces().
const PRIVATE = [/^192\.168\./, /^10\./, /^172\.(1[6-9]|2\d|3[01])\./];   // home and venue routers' ranges, likeliest first
const VIRTUAL = /^(docker|br-|veth|virbr|vmnet|vboxnet|utun|tun|tap|wg|zt|tailscale)/i;   // links no phone is on
const ANY = new Set(['', '0.0.0.0', '::']);

export const isLoopback = host => host === 'localhost' || /^127\./.test(host) || host === '::1' || host === '[::1]';

// the laptop's IPv4 address on a real network link: a private range first (a router's), else any other
export function lanAddress(interfaces) {
  const found = Object.entries(interfaces)
    .filter(([name]) => !VIRTUAL.test(name))
    .flatMap(([, list]) => list ?? [])
    .filter(a => !a.internal && (a.family === 'IPv4' || a.family === 4) && !a.address.startsWith('169.254.'))
    .map(a => a.address);
  const rank = ip => { const i = PRIVATE.findIndex(p => p.test(ip)); return i < 0 ? PRIVATE.length : i; };
  return found.sort((a, b) => rank(a) - rank(b))[0] ?? null;
}

// the host phones reach: the one the server listens on, the network address when it listens on every interface, and
// none when it listens on this machine only
export function reachableHost(listenHost, interfaces) {
  if (ANY.has(listenHost ?? '')) return lanAddress(interfaces);
  return isLoopback(listenHost) ? null : listenHost;
}
