# Camera v3 to v4

v3 keys are times in the old `KEYS` list (`src/tr/story.ts`, commit that imported v3). v4 is the `MOVES` list in the same file; each move is smootherstep and the camera is still between moves.

| # | Pri | v3 keys (s) | v4 |
|---|---|---|---|
| 1 | A | 0, 1.0, 1.7, 2.5, 3.3, 4.1 (spline through the thermometer, east rocks, west cacti, lot) | glide 1.0-3.6, hold |
| 2 | A | 6.35 H, 7.3, 8.2, 8.5, 9.0, 9.7 (push, swing round the worker, pull out, push) | push 6.8-7.8, hold, pull back 8.8-9.9 |
| 3 | C | 10.1, 10.8, 11.2, 12.1 | hold, ease 11.3-12.2 |
| 4 | B | 13.8 H, 15.5 (cut read as the steel front slams in at 14.95) | ease 14.8-15.7 (then 15.8-17.2) |
| 5 | B | 17.35 H, 18.1, 18.6, 19.1 | straight push 17.5-19.2 |
| 6 | B | 21.0, 21.4, 22.3 | ease 20.9-21.9 |
| 7 | B | 23.1, 24.2 | ease 23.0-24.1, path bowed away from the worker |
| 8 | A | 25.5, 26.1, 26.8, 27.15 H | pull back 25.4-26.6 |
| 9 | A | whip+cut at 27.28 | ease 27.0-27.9 |
| 10 | A | 28.2, 28.9, 29.8, 31.0 | rising pull-back 28.2-29.6 (0.1 s wider each side than asked, to slow the turn) |
| 11 | B | whip+cut at 31.12 | ease 30.6-31.5 |
| 12 | C | 33.7, 34.5 (yaw 90, pitch 30), 35.4 (pitch 38) | ease 33.4-34.6 |
| 13 | A | whip+cut 35.55, 36.5, 37.15, whip+cut 37.5 | ease 35.2-36.2, hold, pull back 36.8-37.8 |
| 14 | B | whip+cut 41.38, 42.85, whip+cut 42.95 | ease 41.1-42.0, hold, pull back 42.4-43.3 |
| 15 | A | whip+cut 46.3, 46.4, 46.95, 47.4 (180 deg spin), whip+cut 48.35 | ease 45.9-46.8, hold; reframes at 48.0 under the full-frame storm |
| 16 | C | 48.45, 48.95, whip+cut 49.02 | still |
| 17 | C | 50.7, 51.3, 52.1 H | still |
| 18 | B | 52.95, 53.4, 53.9 | ease 52.0-53.0 |
| 19 | B | whip+cut 53.92, 53.97, 55.4, 56.0, 56.8, 57.7 | ease 53.7-54.5, hold to 57.7 |
| 20 | C | 58.75, 59.6 | ease 57.7-58.9 |
| 21 | B | 60.3 | ease 59.4-60.3, mostly zoom (40 to 88 mm) so the lens stays off the worker |
| 22 | B | 60.55, 61.0 | still |
| 23 | A | 61.45, 61.75, 62.1, 62.9 | pull back 61.5-62.6 |
| 24 | B | 62.9, 63.8, 64.8, 66.5 | still 62.6-66.4 |
| 25 | B | 66.5, 67.4 | push 66.4-67.4 |
| 26 | A | 71.6, 72.5, 74.0 | glide 71.5-73.9 onto frame 0 |

## Other changes to the camera
- The 13.7 s whip sat inside a "leave alone" range but broke the no-cuts rule: it is now an ease, 13.2-14.2.
- All camera shake (impact jolts) is removed.
- Moves in the "leave alone" ranges (15.8-17.2, 19.4-20.8, 29.6-30.6, 31.4-33.4, 43.4-45.8) are kept as eased moves; their endpoints differ slightly from v3.

Check: `npx tsx scripts/check_camera.ts`
