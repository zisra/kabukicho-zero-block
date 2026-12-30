# Kabukicho Zero Block

歌舞伎町零番街: a first-person walk through a rainy, grimy, cyberpunk take on Tokyo's Kabukicho at 2:14 a.m., built with [three.js](https://threejs.org).

**[Try it in your browser](https://claude.ai/artifact/Mnrv3TVdJe9tFkkx9dMBSV)** (headphones recommended)

![The street, with the normal look on the left and anime mode on the right](previews/anime-before-and-after.jpg)

## What's in it

- A narrow neon street with a ramen shop, an omakase sushi counter, a love hotel, vending machines, graffiti and a cat mural
- Stray cats wandering around
- Glass skyscrapers stacked above the old buildings, under a starry sky
- A detailed Tsunami track bike leaning against a pole, with a one-piece integrated cockpit, disc brakes and cherry-blossom paint
- A Tsunami time-trial bike propped against a shutter at the far end of the street, with wave-pattern (seigaiha) paint, a vermilion 津波 seal and holographic lettering
- A Tsunami pursuit bike in a kintsugi finish, its saddle resting on the utility pole by the cat's dish: porcelain white and black lacquer "broken" and mended with seams of gold, with a four-spoke front wheel, a cracked-and-mended rear disc, a gold chain and a traffic-safety omamori charm
- A street dressed like a real food alley: giant paper lanterns, outdoor ramen counters with hanging menu strips and bowls, vertical signs on every building, caged lamps at every shopfront, glowing vending machines and a kei truck at the end of the road
- Detailed restaurants: open-fronted ramen shops with one counter, two cooks, customers on the stools, menu strips over the pass, a waiting-list easel and queue bench outside, noodle boilers, topping trays, a TV and a lucky cat; plastic-food sample cases with price tags; a five-seat omakase counter with guests, a neta case, a prep bench with glass-door fridges, fuda menu tags, a shrine shelf, and an entry with a coat rail, umbrella stand and a tokonoma holding a cherry branch; izakaya fronts with sake barrels, a standing table, a wall-mounted charcoal yakitori grill, an oden handcart, nobori flags and a chalkboard; and stair bars with beer crates, a lit snack menu and lantern strings
- Rain, wet reflections, a train overhead and sound to match
- An anime mode that redraws the whole city in flat colors with ink outlines

Everything is generated in code. There are no external models, textures or audio files.

## Run it locally

You need [Node.js](https://nodejs.org) and [pnpm](https://pnpm.io), both of which [mise](https://mise.jdx.dev) can install.

```bash
pnpm install
```

```bash
node build.mjs
```

```bash
node serve.mjs
```

Then open <http://localhost:4173>.

`node build.mjs` bundles the whole project into one self-contained file, `dist/index.html`. Add `--dev` to skip minifying.

## Controls

A guided walk starts on its own. Take over whenever you like.

| Input | Action |
|---|---|
| Drag | Look around |
| `W` `A` `S` `D` or arrow keys | Walk |
| `Shift` | Hurry |
| Scroll | Zoom |
| `F` | Take off or land |
| `Space` | Climb while flying |
| `V` | Anime mode on or off |
| `T` | Guided walk on or off |
| `C` | Camera viewfinder |
| `M` | Mute |
| `H` | Hide the on-screen buttons |

While flying, you move where you're looking, and you can pass through buildings. Flying and anime mode need a keyboard.

## Project layout

| Path | What's there |
|---|---|
| `src/main.js` | Startup, frame loop and key bindings |
| `src/camera/` | Walking, flying and the guided walk |
| `src/world/` | Street, shops, towers, sky, rain, train, people and props |
| `src/entities/` | Cats and the big screen |
| `src/core/` | Materials, textures, lights and anime shading |
| `src/render/` | Reflections, shadows and post-processing |
| `src/audio/` | Sound, synthesized in the browser |
| `previews/` | Screenshots |

## Notes for editing

- The street layout comes from one shared random sequence in `src/core/utils.js`. Adding or removing a call to it moves things around, so give new decorations their own seed with `mulberry32`.
- New street dressing goes in `src/world/streetlife.js` (lanterns, truck, signs, plants), `src/world/eateries.js` (ramen, izakaya and bar details) and `src/world/omakase.js` (the sushi counter's room). Both are called from `src/main.js` between the cats and the rain, inside `rng.save()` and `rng.restore()`, so they never shift the shared random sequence, and before the rain so its steam and drip lists pick up what they add.
- The cobalt night look comes from the ambient and fog colours in `src/core/materials.js` and the shadow tint in the `final` shader of `src/render/pipeline.js`.
- The three Tsunami bikes live in `src/world/tsunami.js` (track bike, plus the shared tube, wheel, chain and paint helpers), `src/world/triathlon.js` (time-trial bike) and `src/world/kintsugi.js` (pursuit bike). `spareDraw()` in `src/world/machines.js` keeps the random sequence of the props that follow each plain bike that one of the new bikes replaced.
- The build doesn't check shader code. Shader errors only show up in the browser console.
- `window.__zero` in the browser console has debugging helpers, such as `__zero.shot(40)` to jump to a moment in the guided walk and `__zero.anime(true)` to switch on anime mode.
