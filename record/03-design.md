# Design: mechanics, missions, stack

What Martin has agreed to is in `README.md` under Decided. The rest is still a
proposal, being tested in the prototype.

## The idea in one line

You find the target by crossing off guests. The counteragents find you the same way.

## Who knows what

- **The player sees bodies without names:** masks, outfits, who stands with whom, where.
- **The agent sees names without bodies:** the guest list, records, phone contents.
- **A tag joins the two.** It clones one guest's phone, and the raw contents go to the agent.

Setting: a masquerade. It explains why nobody knows the target's face, and masks
give low-poly guests a trait you can read by shape, not only by colour.

## What a tag gives

Never "the target is X". Always that guest's own phone: messages, payments, calendar.

| Guest | Roughly | What the phone holds |
| --- | --- | --- |
| Bystander | 25 | Gossip, and sometimes a lead: a description of someone more involved |
| Associate | 8 | One trait of the target, plus a lead |
| Inner circle | 3 | A trait, and part of the plan for tonight |
| Counteragent | 4 | A burned phone. They now know someone is tagging |
| Target | 1 | A clean cover story with one lie in it |

Two ways to find the target:

1. **By description.** Traits add up until one guest fits. Needs the player's eyes.
2. **By contradiction.** The target's record says something another phone
   disproves. Needs the agent's cross-referencing.

A few lookalikes share all but one of the target's traits, so an early guess is a gamble.

## Rewarding good analysis: nicknames

Asked for by Martin: teams that analyse the connection graph well should gain from it.

Phones never use real names, only nicknames. So there are two graphs: nicknames
linked by messages, and bodies seen on the floor. The agent's job is to line them up.

- **`identify`** claims that a nickname is a certain guest. If right, that guest's
  phone opens **with no tag and no ping**, and shows the messages they deleted.
  If wrong, a ping goes out that every room hears.
- The people closest to the target deleted what they said about them. Tags alone
  don't show it, so analysis is the best route to the target.
- It takes both players. The agent collects descriptions of one nickname across
  several phones, and the player finds and watches the guest who fits.
- Every phone looks alike: bystanders also have nicknames, meetings and secrets.

In short: a tag buys information with exposure, and analysis buys it for free.

Later, if it's fun: once someone is identified, use their secret to turn them
into an asset who vouches for you, or feed them to the counteragents as a suspect.

## What a ping costs: alibis

When a counteragent hears a ping, they learn only that the spy was in that room
at that moment. They keep a suspect list and cross off everyone who wasn't there.
When only the player is left, they come for them.

- The guests still on the list are your **alibi**. Act when they are around you.
- It is fair and easy to picture, and needs no judging of "suspicious behaviour".
- It gives the player a visual job (who was here last time?) and the agent a data
  job (listening in on the counteragents: "suspects down to 6").

## Talking

- The agent's message doesn't arrive by itself. The earpiece blinks, and the
  **player chooses when to take it.** That moment is the ping. This hides the
  agent's slow replies and turns them into a decision.
- Longer messages carry further: a short one stays in the room, a long one
  reaches the rooms next door.
- The agent writes freely. The player answers with a few quick taps: yes, no,
  can't find them, say again.
- The agent also pins people and links to a shared **case board**, silently. The
  player can open it only in the small dead-end rooms, where they have no alibi.

## Ending

- Mark the target: win. Mark the wrong guest: a loud ping, and one mark left.
- The evening has a schedule (arrivals, toast, auction, fireworks), and the
  target leaves at the end. About 12 to 15 minutes.

## Balance, from `prototypes/01-balance`

40 guests, 5 visible traits with 4 values each, 4 counteragents, 4,000 runs.

| | p10 | median | p90 |
| --- | --- | --- | --- |
| Tags to isolate the target, no lookalikes | 3 | 5 | 8 |
| **Tags, 5 lookalikes, following leads** | 6 | **7** | 10 |
| Tags, 5 lookalikes, tagging at random | 10 | 15 | 21 |
| **Pings survived, careless** | 2 | **3** | 5 |
| **Pings survived, careful** | 5 | **12** | 31 |

Seven tags plus about five messages is 12 pings, so a careful team just makes it
and a careless one doesn't. The model is generous: its player never misreads a
description and always knows who is still a suspect. Real players will do worse.

## Missions

1. Pick a story: the handoff, the defector, the inside job, the impostor.
2. Cast it: target, inner circle, associates, each with a motive.
3. Play out the past week as events: a meeting, a payment, an argument.
4. Every event leaves traces in the phones of those involved, each from their own
   side. All clues come from one truth, so they fit together.
5. Give the target a cover story, and break it in one place.
6. Run a solver. If the target can't be found, or is found too soon, reroll.

### The agent is a player, not the narrator

Raised by Martin: an agent that manages the story knows too much.

- The game writes the whole story and keeps it on the server. The agent never
  receives the story type, anyone's role, or the solution.
- The agent gets the same opening brief as the player, the guest list, and the
  phones of guests already tagged. Nothing else. What it tells the player is its
  own reading of those, and it can be wrong.
- The mission's seed never leaves the server. With a public repository, an agent
  holding the seed could run our generator and read the answer.
- Phones must not give away a role by their shape. Bystanders get secrets, odd
  payments and descriptions of people too, so that finding a clue takes
  cross-referencing and not spotting which phone looks different.
- The game tells the full story itself, in a debrief once the mission ends.

## Stack

- **Rendering:** three.js, WebGL. Our own engine on top: loop, grid, guests, generation.
  Writing shadows, instancing and picking ourselves would cost jam time and not show.
- **Models:** built in code from simple shapes, flat colours. No modelling tool.
- **Camera:** far away with a narrow field of view, turning in 90 degree steps.
- **Interface:** plain HTML and CSS over the canvas.
- **World:** movement and drawing run in the player's browser, which knows guests
  only by how they look.
- **Server:** one Cloudflare Worker plus a Durable Object per game. It generates the
  mission, holds the roles and the solution, decides what tags and pings do, and
  passes messages between browser and agent. No separate database, no Firebase.
- **Agent connection:** two-way over plain HTTP. The game keeps one numbered list
  of events. `GET events?after=12` answers with what is new, or waits up to 25
  seconds until something happens. `POST act` takes one JSON action from a strict
  set (`say`, `identify`, `note`) and answers with the result or a clear error.
  A WebSocket or an MCP server can be added on top of the same list and actions.
- **Speed is part of the game.** Nothing requires a fast agent, but a faster one
  helps. The debrief shows its average reply time, so teams can tune between games.
- **Build:** Vite with the Cloudflare plugin.
