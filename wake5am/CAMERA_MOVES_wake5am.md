# Camera moves used in "How to Wake Up at 5 AM" (all in `film/src/Scene.tsx`, table `KEYS`)
Each key is `[time, position, look-at, fov]`. Between keys: smoothstep; if the gap is under 0.5 s: quintic (the whip). Screen blur is measured from camera speed in `Root.tsx`.

| Move | Where | How |
|---|---|---|
| Hook insert + creep | 0-1.45 s | 1.3 m from the clock, 40 deg fov, 0.1 m drift. Same pose is the loop's last key. |
| Establishing sweep | 1.45-2.5 s | clock -> window -> top-right wall clock -> hero frame H, fov 40 -> 62. |
| Hero frame H | every "So you" | pos (1.35, 2.4, 3.5), look (0.5, 0.62, -1.8), fov 62. Dresser, phone and clocks all in frame. |
| Whip onto H | each "So you" | 0.15-0.3 s gap, quintic ease, blur from speed. |
| Close push | "But" beats | 1.0-1.3 m, 44-46 deg, 0.15 m closer over the beat; +/-jolt on every slam (`JOLTS`). |
| Low follow | 16.4-19.0 s | 1.1 m high, 58 deg, follows the sleepwalker there and back; keep 2.5 m away or the head crops. |
| Over-the-shoulder | 31.2-33.9 s | 3 m high behind the tuba player, 52-54 deg. |
| Crane up and back | 34.15-36.8 s | H -> (1.5, 3.1, 3.7), fov 58, watches the bed tip. |
| Tilt down to the pile | 36.8-40.4 s | high view of the tilted bed -> the laundry pile, fov 58 -> 46. |
| Face lock | 48.9-54.2 s | 1.7 m, fov 36, 0.1 m creep, looks into the lens. |
| Swoop to frame 0 | 54.2-55.0 s | up, away and down onto the ringing clock; same key as 0.0 s. Drift is periodic over 55 s. |
| Thumbnail cameras | `Thumb916` / `Thumb169` | `THUMB.cam` override, fixed time 27.0 s (rooster crowing, clocks all around). |
