// Task 51.2: level 1's gold ghost as a person can follow it (route.ts ghostAt, ghostWaits). scripts/ghosttune.mjs
// measures the ghost follower (scripts/bots.ts, 0.3 s reaction) on every level for each lead and early WAIT it tries,
// and names the setting with the best lowest rate over the levels that could be level 1; a later job only changes
// these two numbers to it, then runs node scripts/arrow.mjs and python3 publish.py --index so ghost_rate matches.
// Node type stripping imports this file: plain constants only.

// how far ahead of the route's time the ghost walks, seconds
export const GHOST_LEAD_S = 0.9;
// how long before the ghost stops for a sight to pass it already shows WAIT, seconds
export const GHOST_WAIT_EARLY_S = 0;
