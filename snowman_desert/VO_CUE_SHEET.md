# VO cue sheet: keep ElevenLabs in sync with the animation

ElevenLabs reads a long script at its own pace, so the lines drift away from the animation. Do this instead:

1. Generate **one clip per line** (paste each file in `vo_lines/` on its own, same voice and settings every time, no pause tags needed). Save as `01.mp3` ... `20.mp3` in a folder.
2. Run `python3 assemble_vo.py <folder with the mp3s>`. It puts every clip on its **cue time** and writes `voice.wav` (one track, the exact length of the film) plus `vo_report.txt`.
3. The report shows each clip's real length against its slot. If a clip is longer than its slot, regenerate that line at speed 1.05-1.1, or trim the breath at the end. If it is much shorter, the animation just holds a little longer, or lower the speed to 0.95.

Target length = how long the line should speak. Slot = time until the next line starts.

| # | Cue (start) | Target length | Slot | Line |
|---|---|---|---|---|
| 01 | 0:00.0 | 6.9 s | 7.4 s | It's forty-five degrees in the desert. You want a snowman. And he's going to live here forever. |
| 02 | 0:07.4 | 4.5 s | 4.9 s | Step one. Build him. You truck in ten tonnes of snow. |
| 03 | 0:12.3 | 2.9 s | 3.3 s | But in twenty minutes, he's a puddle. |
| 04 | 0:15.6 | 2.9 s | 3.3 s | So you build a freezer around him. |
| 05 | 0:18.9 | 2.5 s | 2.9 s | But now nobody can see him. |
| 06 | 0:21.8 | 2.5 s | 2.9 s | So you add a glass wall. |
| 07 | 0:24.7 | 4.9 s | 5.4 s | But the sun pours in, and the freezer turns into a greenhouse. |
| 08 | 0:30.1 | 4.9 s | 5.3 s | So you coat the glass in mirror film. The light bounces off. |
| 09 | 0:35.4 | 4.9 s | 5.4 s | But the freezer needs power. And the desert has no power lines. |
| 10 | 0:40.8 | 7.7 s | 8.2 s | So you cover the roof in solar panels. The same sun that wants him melted now keeps him frozen. |
| 11 | 0:49.0 | 4.9 s | 5.3 s | But night comes. The sun goes down, and so does the power. |
| 12 | 0:54.3 | 5.8 s | 6.2 s | So you add batteries. They charge all day, and run the freezer all night. |
| 13 | 1:00.5 | 2.9 s | 3.3 s | But a sandstorm buries the whole thing. |
| 14 | 1:03.8 | 4.5 s | 4.9 s | So you curve the roof, and the sand slides right over. |
| 15 | 1:08.7 | 2.1 s | 2.5 s | But he has no face. |
| 16 | 1:11.2 | 5.3 s | 5.8 s | So you give him stone eyes, a carrot nose, and a tiny scarf. |
| 17 | 1:17.0 | 3.3 s | 3.7 s | But a camel tries to eat the carrot. |
| 18 | 1:20.7 | 3.3 s | 3.7 s | So you swap it for a plastic one. |
| 19 | 1:24.4 | 4.9 s | 5.4 s | Now he's frozen, visible, shaded, powered, sandproof, and he has a face. |
| 20 | 1:29.8 | 3.6 s | 3.6 s | Congratulations. You built the coolest guy in the desert. |

If you would rather keep the natural take: run the full VO once, then re-time the animation to it with `scripts/vo_prepare.py`. The kit's film is a pure function of time, so the animation follows the real word times.
