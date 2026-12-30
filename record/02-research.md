# Prior art

Researched 2026-12-30. "Search only" means the claim comes from a search summary,
not from reading the page.

## Has it been done?

No game found where your own AI agent joins as player two through a link. Closest,
all search only: games built for agents alone (LLM Skirmish, NexWorld), an
[LLM advisor for Hearts of Iron IV](https://github.com/Xocas12/hoi4-agent-harness/issues/31)
still in planning, and research on LLM partners in Overcooked.

## Tokyo 42

From an [interview with Maciek Strychalski](https://www.thumbsticks.com/tokyo-42-developer-interview/)
and [PC Gamer's review](https://www.pcgamer.com/tokyo-42-review/).

- **It isn't isometric.** A true orthographic camera was "far too confusing for
  people as they couldn't read depth quickly enough". They used "a normal camera
  that was pulled like a kilometre back with a tight FOV". This also gives
  parallax and depth of field.
- The look is baked global illumination plus "simple floor textures": soft light on
  flat colour, and strong graphic shapes. Built in Unity by one artist.
- Reviewers disliked fighting the camera. It turns in steps, with a slight delay.
- Influences: Monument Valley's legibility against eBoy's busyness.

## SpyParty and social stealth

From [Game Developer on SpyParty's stress and relief](https://gamedeveloper.com/design/-i-spyparty-i-s-vicious-and-entertaining-cycle-of-stress-and-relief),
[the reasons behind SpyParty](https://gamedeveloper.com/design/the-reasons-behind-i-spyparty-i-)
and [why Assassin's Creed isn't social stealth](https://gamedeveloper.com/design/why-assassin-s-creed-series-isn-t-social-stealth-and-what-to-do-about-that-).

- Keep deliberate, risky, visible actions ("hard tells"). Getting away with one
  is where the relief comes from.
- "It's not about behavior when there's a radar." Pings should give a clue, not a position.
- Judging behaviour automatically is hard and breeds exceptions. Avoid it.
- No visible reaction from the hunters is "a big blunder".

## Split information

- Keep Talking and Nobody Explodes: one player has the bomb, the other the
  manual, so talking *is* the game (search only).
- [PingParty](https://arxiv.org/abs/2612.04935), LLM agents in real-time teams:
  forcing messages into a fixed vocabulary cut puzzle clears from 95.6% to 57.8%
  for one model and 75.6% to 4.4% for another. Let the agent write freely.
- Same paper: reasoning models took roughly 4.5 to 51 seconds to reply, and clears
  fell from 38.2% to 1.0% once the world stopped waiting for them. Nothing may
  depend on the agent being quick.

## Generated mysteries

Search only.

- Puzzle makers build the solution first, add true clues, and run a solver until
  exactly one answer fits. Generate and verify beats clever generation.
- Shadows of Doubt simulates citizens with 23 traits each. The complaint is that
  the culprit turns out to be "some random coworker": solvable, but no story.

## Which agents can connect

- Claude Code and similar run shell commands: one command, one answer. A
  WebSocket needs a background process and something to wake the agent up. An HTTP
  request that waits for news does the same job with plain `curl`.
- claude.ai: [custom connectors (MCP)](https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp)
  work on every plan, one on Free, with no sign-in needed.
- ChatGPT: [custom MCP servers](https://help.openai.com/en/articles/12584461-developer-mode-apps-and-full-mcp-connectors-in-chatgpt-beta)
  are listed for Business and Enterprise/Edu only.
- Not confirmed: whether free chat sandboxes can call any domain, and Codex CLI's
  default network access.

## Cloudflare free plan

From the [Durable Objects pricing](https://developers.cloudflare.com/durable-objects/platform/pricing/) page.

- Durable Objects are included (SQLite storage). Static assets are free and unlimited.
- 13,000 GB-s a day. A session kept awake for 15 minutes costs 115.2, so about
  112 sessions a day. Letting the object hibernate raises that a lot.
- 100,000 requests a day, incoming WebSocket messages counted 20 to 1. Not a limit for us.
