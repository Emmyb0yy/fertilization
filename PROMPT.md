# Build prompt: fertilization, up close

Build an interactive 3D film of **human fertilization** as a web page: one unbroken camera move, about 72 seconds, that starts in the fallopian tube, follows one sperm to the egg, keeps closing in until two membranes join at ten nanometers, then pulls all the way back out to the first split into two cells. Viewers can play it, scroll through it, jump between scenes, and drag to look around at any moment.

It should feel like the best biology documentary you have seen, shot by a camera that can shrink. Not a diagram, not a slideshow, and never a cut.

## Hard rules

- **Everything from code.** No 3D models, no textures, no image files, no audio files.
- **three.js with WebGL 2**, vendored locally, ES modules with an importmap, no build step, no requests to other sites.
- **One continuous shot.** Every scale change is a camera move. No fades between scenes, no visible swaps.
- **A true scale bar** in the corner, worked out from the camera on every frame, that relabels itself from 100 micrometers to 10 nanometers.
- **Very little text**: a short scene name, one plain sentence, a few pinned labels. No em dashes.
- **Clinical and cellular**, as in a biology textbook.
- Smooth on a recent laptop. Trade resolution for frame rate automatically on slower machines. Works on a phone in portrait.

## Work in micrometers and use real figures

- egg 111.6 across; shell (zona pellucida) 13 to 19 thick; egg with shell about 164
- sperm head 4.6 × 3.0 × 1.5, whole cell about 55 long
- a median of 251 sperm in each tube near ovulation
- IZUMO1, with SPACA6 and TMEM81, on the sperm; JUNO on the egg
- pronuclei 24.1 (father) and 22.4 (mother) at 17 hours, nucleoli gathered where they touch
- 23 chromosomes from each parent, relative lengths from the human karyotype
- median times: second polar body 3.48 h, both pronuclei 8.30 h, pronuclei gone 23.34 h, two cells 25.79 h
- the two cells together keep the egg's volume and fit inside the shell

Label everything else **modelled** in a Facts panel. Say that the calcium wave has been timed only in mouse eggs, and that whether human embryos start with one spindle or two is still being worked out.

## The nine scenes and their angles

Plan the camera before building. Each angle should be one people have not seen.

1. **The meeting place.** Worm's-eye view from the floor of the tube, over beating cilia. The egg hangs above like a rising planet in its cloud of helper cells.
2. **The last few hundred.** A dozen sperm race in past the lens, each in its own lane, never through a cell or into the lens. Settle behind one and ride its tail through the helper cells.
3. **Touchdown.** Low and sideways on the shell's horizon as the head lands.
4. **Through the shell.** Inside the mesh of fibres, looking up at the head as it pushes through. The fibres part around it.
5. **Two membranes, one.** Skim the egg's microvilli, then dive a thousandfold into the contact point. Two lipid bilayers in cross-section, proteins linking, membranes pinching, touching, opening into one, lipids mixing colour.
6. **The egg answers.** Shoot straight back out to look down on the whole egg from above the entry point. A gold calcium wave sweeps from pole to pole, granules burst under the shell, the other sperm stop.
7. **Mother and father.** Pass through the membrane. Roll the camera ninety degrees so the two pronuclei close in from either side like an eclipse.
8. **Forty-six.** Look straight down the barrel of the spindle, then swing side-on as the pairs pull apart.
9. **Two cells.** Stay inside one cell and look at the other through the closing ring, like an iris. When it shuts, back out through the membrane to two cells in one shell.

## Light and colour

- Inside the body: deep crimson falling away to a warm peach light **behind** the subject, so every edge glows.
- Three colour families that never swap: the egg is **gold**, everything from the father is **blue**, everything from the mother is **rose red**. The shell is a clear pearl.
- Tissue is wet and translucent: wrapped light, light leaking through from behind, a rim, a small sharp highlight.
- Real depth: strong foreground and background blur, haze that takes the colour of the light, drifting specks at every scale so speed can be felt.

## How to build it

- **Story module, pure numbers, no three.js:** the facts, a timeline of events, functions that give every position at film second T, and the camera. The whole film is a function of T, so scrubbing is exact. Test it in Node.
- **Camera:** keyframes of target, distance, azimuth, elevation, roll, field of view, aperture and focus. Interpolate the distance in log space, move the target in step with the zoom so a dive holds its subject, then smooth the path with a gaussian that favours the closer frames.
- **Egg:** one full-screen pass that ray-traces a signed distance field: a sphere that becomes two flattened cells, minus a furrow whose radius shrinks to nothing. The shell is an analytic path length between two spheres, with a ray-marched spongy surface up close. Write true depth so everything else sits in the same space.
- **Haze:** every material works out analytically how much shell and cytoplasm lies between it and the camera.
- **Sperm:** one tapered body along a spine. The hero's spine is the path its head has already travelled, plus the beat, so the tail follows through the slit it made.
- **Membranes:** each lipid placed by its distance along a profile curve that morphs from two flat sheets into one open neck. Draw heads as ray-traced balls.
- **Lens:** write a signed blur amount to a second render target, gather it on a golden-angle spiral, then add bloom, light shafts, a filmic curve and light grain.
- **Sound:** worked out sample by sample from the same timeline: a warm drone, fluid that rushes as fast as the camera, the tail's beat, fibres snapping, a low hit when the membranes open, a rising sweep for the wave, two voices that meet in the centre, and a chord that opens when one cell becomes two.
- **Film:** a script that renders the same scene frame by frame to 1920×1080 and 1080×1920.

## Check before you call it done

- Look at stills from every scene, and at frames a fifth of a second apart through every change of scale. Nothing may pop.
- Every label points at the thing it names, in both shapes of frame.
- The scale bar is right at every zoom.
- Someone who knows the subject could watch it without wincing.
