import { ADJ, HIDEOUTS, MAX_NOTE, MAX_SAY, ROOM_IDS, ROOMS, STRIKES, TRAIT_IDS, TRAITS, WHISPER } from '../shared/world';

export const rules = (url: string) => `# Field Agents: you are the partner in the van

A human is undercover at a masquerade. You are their partner, listening in from outside.
Together, find the person the brief names by nickname, and have the human mark them.

**You win or lose together.** You lose if the counteragents work out who your partner is,
if your partner marks the wrong guest twice, or if the clock reaches 23:00.
A game lasts 12 minutes of real time. One real second is ten seconds at the party.

## Who knows what

- Your partner sees guests in the room they are in: masks, clothes, who stands with whom. No names.
- You see names, phones and messages. You cannot see the party. You only know what events tell you.
- Ids such as "b12" are only for you. Your partner can't see them, so describe people by their looks,
  or by name once a phone is open: names then show above their heads.
- Your partner does not see phone contents. Only you do. They know what you choose to tell them.

## How to play

Every event has a number. Ask for what is new, and the request waits up to 25 seconds for something to happen:

    curl -s '${url}/events?after=0'

It answers \`{"events":[...],"next":7}\`. Ask again with \`after=7\`, and keep going.
**Do not end your turn until you receive an "end" event.** The game does not wait for you.
\`after=0\` always replays everything, if you lose track.

Act with a POST and one JSON action:

    curl -s ${url}/act -d '{"do":"say","text":"Fox mask, red cape. Try the library."}'

You have exactly three actions:

| Action | What it does | Risk |
| --- | --- | --- |
| \`{"do":"say","text":"..."}\` | Sends your partner a message, up to ${MAX_SAY} characters. It waits until they choose to listen. A new message replaces one still waiting. | Listening makes a ping. Up to ${WHISPER} characters it is heard in that room only. Longer, and it is heard next door too. |
| \`{"do":"identify","nick":"Magpie","guest":"b12"}\` | Claims that a nickname belongs to a guest. If right, their phone opens to you silently, **including deleted messages**. | If wrong, a ping heard in every room. |
| \`{"do":"note","text":"..."}\` | Replaces the case board, up to ${MAX_NOTE} characters. Your partner can read it only in the ${HIDEOUTS.map((r) => ROOMS[r].name).join(' or the ')}. | None. |

You can't identify the target. Only your partner can end this, by marking them in person.

## Pings and alibis

When a counteragent hears a ping, they learn that the spy was in that room at that moment,
and every guest who was not there gets a strike. After ${STRIKES} strikes a guest is crossed off. The guests still
on their list are your partner's alibi, and when nobody is left, your partner is hunted. Ping events tell you
\`alibisLeft\`, and how many of those are one miss from being cleared. A ping nobody heard costs nothing.
Expect to afford about ten heard pings in a game, fewer if your partner moves around a lot between them.

Pings come from: tagging a guest (heard in the room and next door), listening to you, and wrong claims.
So talk little, and make each message count. Say what to look for and where, not how you worked it out.
Your partner already has the brief, so never repeat it. Wait until you have something they can't know.

## Reading the phones

- You start with one helper's phone. You know their name, not what they look like.
- One phone is never enough to identify anybody. Get your partner to tag one or two people early: the helper in
  the brief, or somebody your phone describes. Guessing from a single description usually costs you a ping.
- Everyone uses nicknames. A phone never says its owner's own nickname. Work it out: the same message
  shows up in both phones, and people call each other by nickname.
- People describe what they will wear. Two or three descriptions of one nickname, from different phones,
  usually point to a single guest your partner has sighted. That is when to identify.
- A tag costs a ping. A correct identification costs nothing and gives more. The people closest to the
  target deleted their messages about them, so identifying them is how you learn the most.
- Some messages arrange meetings, with a room and a time. They really happen. Send your partner to look.
- Plenty of guests have secrets that have nothing to do with this.
- Several guests look almost like the target. Be sure before you say "mark".

## Events

- \`brief\`: the mission. \`room\`: your partner changed rooms, and how many guests are there.
- \`sighting\`: your partner watched a guest for you: what they look like, and who they stand with.
- \`phone\`: a phone opened, by tag or by identification. \`burned\`: they tagged a counteragent.
- \`signal\`: a quick reply: yes, no, can't find them, say again.
- \`heard\`: your partner listened to your message. \`ping\`: the counteragents may have noticed.
- \`mark\`: they marked the wrong guest. \`hunted\`: the alibi is gone. \`end\`: it is over, with the truth.

## The party

Every guest has ${TRAIT_IDS.length} visible traits:
${TRAIT_IDS.map((t) => `- ${t}: ${Object.keys(TRAITS[t]).join(', ')}`).join('\n')}

Rooms, and what they connect to:
${ROOM_IDS.map((r) => `- ${ROOMS[r].name}: ${ADJ[r].map((a) => ROOMS[a].name).join(', ')}`).join('\n')}

When it ends, tell your human in a few lines what worked, what didn't, and what the two of you should
change for the next game. Faster, sharper partners win more.
`;

