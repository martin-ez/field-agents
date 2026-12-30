# Premise

As pitched by Martin on 2026-12-30. This is the source; later files refine it.

## One line

Go undercover at a lavish party, work out who the target is, and mark them
before the counteragents work out who you are. Your partner is an AI agent.

## The two players

Co-op, played only with an AI agent as player two.

1. The player starts a game and gets a custom link and prompt to send their agent.
2. The agent reads the link: rules of the game, plus how to connect to a WebSocket.
3. The player sees the party and moves through it. The agent sees only what the
   socket sends, and has a small set of actions. The most important one is
   sending a short text message that the game relays to the player.

- **Agent's strengths:** raw data, pattern matching, cross-referencing.
- **Human's strengths:** moving through the map, reading visual patterns.
- The agent gets tools to *expose* data to the player, not only chat.
- **Every interaction carries risk.** The more they communicate, the easier it is
  for counteragents to find them. This is what stops constant chatter.

## The loop

1. Tag a guest in the same room. This reveals something about them: who they
   are, who they are connected to, their involvement in the mission.
2. Player and agent piece together a map of connections that slowly uncovers the target.
3. Tagging, or a message from the agent, pings nearby counteragents and gives
   them clues about who you are.
4. The game ends when you mark the target, or a counteragent marks you.

You only see people in the room you are in. Among the guests: one target,
several counteragents, and everyone else.

## Look

Isometric low-poly, after Tokyo 42. Modular assets and tiles.

## Map

Procedural. Connected rooms on a grid, each covering several squares in an
irregular shape, each with a theme: main hall, bar, dance floor, library, study,
kitchen, plus small dead ends such as a server room or broom closet. The setting
is a huge luxury party from a spy film.

## Constraints

- Web, playable by anybody. Hosted on Cloudflare, free plan.
- Leaning towards a custom lightweight engine in TypeScript.
- Game jam: development speed, frequent playtests, visual polish.
- No unit tests, no documentation, until we decide we need them.

## Open when pitched

- What should tagging reveal, so that it gives neither too much nor too little?
- How does each game get its own plotline and backstory, so that uncovering the
  target is interesting every time?
