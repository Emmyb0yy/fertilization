# Fertilization, up close

One unbroken camera move through human fertilization, drawn and scored entirely from code. It starts on the floor of the fallopian tube, rides behind a sperm through the helper cells, goes through the egg's shell, and keeps closing in until two membranes join at ten nanometers. Then it pulls all the way back out: the calcium wave, the mother's and father's DNA meeting, forty-six chromosomes on the spindle, and one cell becoming two.

No 3D models, no textures, no image files, no sound files. Every shape, light and sound comes from the code in this folder, with three.js vendored for WebGL.

**Live:** https://emmyb0yy.github.io/fertilization/

Demo videos: [landscape](media/fertilization-x-landscape-1920x1080.mp4) and [portrait](media/fertilization-ig-portrait-1080x1920.mp4).

## Run it

```
python3 serve.py
```

Then open http://localhost:8000. Any static server works; the page only needs http because it uses ES modules. Nothing to install. It needs a browser with WebGL 2.

## What you can do

- **Play** (space) runs the 72 second film. Scroll to travel through it at your own pace.
- **Nine scenes**: the marks on the timeline, or the arrow keys.
- **Look around**: drag at any moment, playing or paused. Pinch to move closer. Double click to straighten up.
- **Labels**, **Sound** and **Facts** are along the bottom.

The bar in the corner is a true scale: it is worked out from the camera on every frame, from 100 micrometers down to 10 nanometers.

## Published figures

| What | Figure | Source |
| --- | --- | --- |
| Egg | 111.6 ± 3.6 µm across | Payne et al. 1997, *Human Reproduction* |
| Egg with its shell | 164 ± 19.6 µm | oocyte cytometry before subzonal insemination, *Zygote* |
| Shell (zona pellucida) | 13 to 19 µm thick in humans | [review, PMC7155028](https://pmc.ncbi.nlm.nih.gov/articles/PMC7155028) |
| Sperm head | 3 to 5 × 2 to 3 × 1.5 µm | [review, PMC5029953](https://pmc.ncbi.nlm.nih.gov/articles/PMC5029953) |
| Sperm in one tube near ovulation | median 251, range 79 to 1,386 | [Williams et al. 1993](https://discovery.dundee.ac.uk/en/publications/sperm-numbers-and-distribution-within-the-human-fallopian-tube-ar/) |
| Proteins that join the cells | IZUMO1, SPACA6 and TMEM81 on the sperm, JUNO on the egg | [Deneke et al. 2024, *Cell*](https://cris.huji.ac.il/en/publications/a-conserved-fertilization-complex-bridges-sperm-and-egg-in-verteb/) |
| Pronuclei at 17 hours | 24.1 µm (father), 22.4 µm (mother) | Payne et al. 1997 |
| Second polar body, both pronuclei, pronuclei gone, two cells | 3.48, 8.30, 23.34 and 25.79 hours (medians) | [reference set for euploid embryos, 2024](https://academic.oup.com/hropen/article/2024/4/hoae059/7817811) |
| Calcium spikes in human eggs | about every 10 to 30 minutes | [PMC3334266](https://pmc.ncbi.nlm.nih.gov/articles/PMC3334266) |
| First calcium wave crosses the egg | 5 to 10 seconds, in **mouse** eggs | [PMC10741559](https://pmc.ncbi.nlm.nih.gov/articles/PMC10741559) |

The hour figures come from IVF time-lapse, counted from insemination or injection.

## Modelled

Colors, light, camera and speed. The path of the sperm and how many share the frame. How far the helper cells have loosened: around a real egg they are packed far more thickly. The space under the shell, the shell's fibres, the egg's microvilli. The shapes and spacing of the proteins and lipids, and the size of the membrane patch. The size of the spindle and the exact shape of each chromosome (their relative lengths follow the human karyotype). The timing between the published hours.

**Still being worked out.** The film shows the two parents' chromosomes side by side on the spindle. In mouse and cow embryos each parent's set starts on its own spindle and the two lie together; there are signs that human embryos may do the same ([Schneider et al. 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8563290), [Cavazza et al. 2021](https://pmc.ncbi.nlm.nih.gov/articles/PMC8162515)).

## Files

- `js/story.js` the facts, the timeline, where everything is at each second, and the camera path
- `js/stage.js` the ray-traced egg: a cell that can split, inside a clear shell
- `js/world.js` everything solid: sperm, cells, cilia, fibres, membranes, proteins, pronuclei, chromosomes, spindle
- `js/glsl.js` shared light, haze and noise
- `js/post.js` the lens: depth of field, bloom, light shafts, film curve
- `js/overlay.js` scale bar, captions and labels, the same painter for page and video
- `js/audio.js` the soundtrack, worked out from the same timeline
- `test/story-check.mjs` checks the numbers: `node test/story-check.mjs`
- `tools/render-video.mjs` renders the film frame by frame (needs ffmpeg, xvfb and the dev packages in package.json)

## Credits

three.js is MIT licensed (`vendor/three-LICENSE`). Fonts are Instrument Serif and Inter Tight, under the SIL Open Font License (`fonts/`).
