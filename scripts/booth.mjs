// The booth laptop, Wi-Fi or not (npm run booth, after the build): the server on localhost only, today's board kept
// in ./booth-data so it survives a restart. Open the game on the booth screen and /board on the second monitor.
process.env.HOST ??= '127.0.0.1';
process.env.DATA_DIR ??= 'booth-data';
process.env.PORT ??= '8080';
console.log(`Game:  http://localhost:${process.env.PORT}/`);
console.log(`Board: http://localhost:${process.env.PORT}/board`);
await import('../server/server.mjs');
