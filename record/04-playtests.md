# Playtests

## 2026-12-30, three automated games

Partner: a real AI agent (Claude Sonnet) that got only the copied prompt. Player:
a script that walks, watches guests and reacts to keywords in the messages. It
tests the rules, not the fun. No human has played yet.

| Game | Rules | Result | Length | Tags | Identified | Wrong claims | Pings heard |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Crossed off after 1 miss | Lost, caught | 1:20 | 1 | 0 | 0 | 3 of 3 |
| 2 | Crossed off after 3 misses | Lost, out of time | 12:00 | 0 | 0 | 3 | 4 of 5 |
| 3 | Crossed off after 3 misses | **Won** | 2:05 | 1 | 2 | 1 | 4 of 5 |

### Learned

- **Agents can play this from the link alone.** All three connected and acted in seconds.
- **The nickname graph works.** In game 3 the agent combined descriptions from two
  phones with what the player had watched, identified two guests without tagging
  them, and found the target through a deleted message.
- **One miss was far too harsh.** Two pings from different rooms ended game 1. Now
  a guest is crossed off after three misses, shown as a ring in three pieces.
- **The agent had nothing to do before the first tag.** It now starts with one
  helper's phone.
- **Agents guess too early.** Two of game 3's three claims were close to coin flips, and
  all three claims in game 2 were wrong.
- **A second phone is the turning point.** Game 2's agent never asked for a tag, so it guessed from one
  phone. Its instructions now say to get a tag or two early.
- Game 2 says little about difficulty. The scripted player misread a message and
  stopped tagging, so the agent ran out of information.

### Watch for when a human plays

- Is two minutes to win luck, or is it too easy? Knobs: how much deleted messages
  say, how many lookalikes, how many traits.
- Is it clear when it's a good moment to listen? Do the rings help or clutter?
- Is watching guests (2.5 seconds each) interesting, or a chore?
- Do counteragents walking in after a ping feel threatening?

### Known gaps

- The map is fixed, rooms are empty, and nobody blocks anybody.
- A game lives in memory: restarting the server ends it.
- No sound, no phone or tablet testing.
- The target's lie (finding them by contradiction) isn't in yet.
