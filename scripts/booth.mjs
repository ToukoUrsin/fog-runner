// The booth laptop, Wi-Fi or not (npm run booth, after the build): today's board kept in ./booth-data so it survives a
// restart. Open the game on the booth screen and /board on the second monitor. The server listens on every interface so
// the line's phones on the venue's Wi-Fi can call each chase at /call (Task 36.3); HOST=127.0.0.1 keeps it to this laptop.
import os from 'node:os';
import { reachableHost } from '../server/lan.mjs';

process.env.HOST ??= '0.0.0.0';
process.env.DATA_DIR ??= 'booth-data';
process.env.PORT ??= '8080';
const lan = reachableHost(process.env.HOST, os.networkInterfaces());
console.log(`Game:   http://localhost:${process.env.PORT}/`);
console.log(`Board:  http://localhost:${process.env.PORT}/board`);
console.log(lan ? `Phones: http://${lan}:${process.env.PORT}/call` : 'Phones: no network, so the line plays without phones');
await import('../server/server.mjs');
