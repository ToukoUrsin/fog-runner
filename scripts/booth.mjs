// The booth laptop, Wi-Fi or not (npm run booth, after the build): today's board kept in ./booth-data so it survives a
// restart. Open the game on the booth screen and /board on the second monitor. The server listens on every interface so
// the line's phones on the venue's Wi-Fi can call each chase at /call (Task 36.3); HOST=127.0.0.1 keeps it to this laptop.
// Task 39.2: the booth's code (BOOTH_CODE, or a new one) is printed here and shown under /board's QR code.
import crypto from 'node:crypto';
import os from 'node:os';
import { reachableHost } from '../server/lan.mjs';
import { boothCodeFrom, newBoothCode } from '../web/src/pairing.ts';

process.env.HOST ??= '0.0.0.0';
process.env.DATA_DIR ??= 'booth-data';
process.env.PORT ??= '8080';
process.env.PAIRING = 'booth';
process.env.BOOTH_CODE = boothCodeFrom(process.env.BOOTH_CODE) ?? newBoothCode(n => crypto.randomInt(n));
const lan = reachableHost(process.env.HOST, os.networkInterfaces());
const code = process.env.BOOTH_CODE;
console.log(`Game:   http://localhost:${process.env.PORT}/`);
console.log(`Board:  http://localhost:${process.env.PORT}/board`);
console.log(lan ? `Phones: http://${lan}:${process.env.PORT}/call?b=${code}` : 'Phones: no network, so the line plays without phones');
console.log(`Code:   ${code}`);
await import('../server/server.mjs');
