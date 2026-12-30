# Field Agents: record

The game's memory. Read this first, then whichever file you need.

## State (2026-12-30)

- [x] 1. Record the premise: `01-premise.md`
- [x] 2. Prior art: `02-research.md`
- [x] 3. Tech stack: `03-design.md`, last section
- [ ] 4. Mechanics: first playable prototype built, needs Martin's playtest
- [ ] 5. Mission and map generation: missions are generated, the map is still fixed
- [ ] 6. Development loop: build a mechanic, playtest, refine, repeat

Playtest notes: `04-playtests.md`.

## Decided by Martin

- Web game, TypeScript, hosted on Cloudflare's free plan. Open source, public repository.
- Co-op with an AI agent only. The agent is a player and never manages the story.
- It is a spy operation, not a murder mystery.
- Isometric low-poly, after Tokyo 42. three.js for drawing, our own engine on top.
- The target is found by crossing off guests, plus a mechanic that rewards
  analysing the connection graph.
- The agent is told what the player does (tags, room changes) and has a small,
  strict set of actions. It need not be fast, but being fast is an advantage that
  teams tune between games.
- No unit tests or documentation during the jam.

## Run it

`nvm use && pnpm install && pnpm dev`, then open the address it prints. Checks: `pnpm check`.

- `src/shared/world.ts`: map, traits, timings. The knobs to tune live here.
- `src/server/mission.ts`: mission generator. `index.ts`: the game's rules. `rules.ts`: what the agent reads.
- `src/client/`: `main.ts` game and interface, `stage.ts` map and camera, `people.ts` guests.
- `prototypes/01-balance/sim.mjs`: throwaway balance model.
