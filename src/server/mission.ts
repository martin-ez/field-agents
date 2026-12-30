import {
  ADJ, CIRCLES, DURATION, HIDEOUTS, type Look, partyTime, phrase, type PublicGuest, ROOM_IDS, ROOMS, type RoomId, SLOTS, type Stop,
  TRAIT_IDS, TRAITS, type Trait,
} from '../shared/world';

export type Role = 'target' | 'inner' | 'associate' | 'bystander' | 'counteragent';
export type Message = { order: number; when: string; from: string; to: string; text: string; deleted: boolean };
export type Guest = PublicGuest & { name: string; job: string; nick: string; role: Role; part: string; links: string[] };
export type Mission = {
  guests: Map<string, Guest>;
  messages: Message[];
  brief: string;
  targetNick: string;
  openingPhone: string;
  story: string[];
};

const NAMES = `Ines Okafor,Tomas Lindqvist,Priya Raman,Hugo Salvatierra,Mei Tanaka,Anton Beric,Clara Whitlock,Yusuf Demir,Nadia Petrov,Oscar Lindgren,Zofia Nowak,Rafael Duarte,Amara Diallo,Felix Brandt,Leila Haddad,Marcus Thorne,Sofia Castellano,Kenji Mori,Greta Holm,Samuel Adeyemi,Vera Kozlova,Diego Montoya,Hana Novak,Ivan Marchetti,Beatrix Lowe,Omar Farouk,Elena Vasquez,Jonas Weiss,Camille Roux,Arjun Mehta,Freya Dahl,Mateo Rivas,Isolde Crane,Dmitri Orlov,Paloma Reyes,Theo Ashworth,Noor Rahman,Bruno Keller,Lucia Ferrante,Wei Zhang`.split(',');
const JOBS = `art curator,shipping heir,retired diplomat,film producer,surgeon,hotel owner,concert pianist,wine importer,architect,racing driver,novelist,venture investor,fashion editor,auctioneer,museum trustee,yacht broker,opera singer,chemist,gallery owner,newspaper columnist`.split(',');
const NICKS = `Magpie,Duchess,Bear,Velvet,Domino,Captain,Juniper,Sparrow,Professor,Biscuit,Onyx,Marlowe,Pepper,Lotus,Jackal,Clover,Admiral,Saffron,Ghost,Tulip,Comet,Badger,Pearl,Rook,Cricket,Mercury,Sable,Mango,Bishop,Willow,Ember,Falcon,Dice,Honey,Atlas,Minx`.split(',');

const OPS = [
  { asset: 'a list of every agent we have in Vienna', short: 'the list', past: ['copied the list from an embassy safe', 'paid for it through a gallery that sells no paintings', 'got the case past the front door'] },
  { asset: 'the access keys to a private satellite', short: 'the keys', past: ['took the keys from a launch site', 'hid the payment in a racehorse', 'added a name to tonight\'s guest list'] },
  { asset: 'the only prototype of a silent engine', short: 'the prototype', past: ['walked the prototype out of a shipyard', 'moved the money through a chain of florists', 'bribed the night porter'] },
];

const rnd = (n: number) => Math.floor(Math.random() * n);
const pick = <T>(a: readonly T[]): T => a[rnd(a.length)];
const shuffle = <T>(a: readonly T[]) => a.map((v) => [Math.random(), v] as const).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
const randomLook = () => Object.fromEntries(TRAIT_IDS.map((t) => [t, pick(Object.keys(TRAITS[t]))])) as Look;
const lookKey = (l: Look) => TRAIT_IDS.map((t) => l[t]).join();

function dress(count: number, lookalikes: number): Look[] {
  const target = randomLook();
  const looks = [target];
  for (let i = 0; i < lookalikes; i++) {
    const odd = TRAIT_IDS[i % TRAIT_IDS.length];
    looks.push({ ...target, [odd]: pick(Object.keys(TRAITS[odd]).filter((v) => v !== target[odd])) });
  }
  while (looks.length < count) {
    const look = randomLook();
    const shared = TRAIT_IDS.filter((t) => look[t] === target[t]).length;
    if (shared < 4 && !looks.some((l) => lookKey(l) === lookKey(look))) looks.push(look);
  }
  return looks;
}

type Meeting = { a: string; b: string; at: number; room: RoomId; circle: number };

function schedule(guests: Guest[], meetings: Meeting[]) {
  const seats = new Map<string, (string | null)[]>();
  const seatsAt = (room: RoomId, circle: number) => {
    const k = `${room}:${circle}`;
    if (!seats.has(k)) seats.set(k, Array(SLOTS).fill(null));
    return seats.get(k)!;
  };
  const free = (room: RoomId) => CIRCLES[room].map((_, i) => i).filter((i) => seatsAt(room, i).includes(null));
  const until = new Map<string, number>();
  const attending = new Map<string, Meeting>();
  const open = ROOM_IDS.filter((r) => !HIDEOUTS.includes(r));
  const weighted = (rooms: RoomId[]) => {
    let left = Math.random() * rooms.reduce((s, r) => s + ROOMS[r].weight, 0);
    return rooms.find((r) => (left -= ROOMS[r].weight) <= 0) ?? rooms[0];
  };
  const move = (g: Guest, at: number, room: RoomId, circle: number) => {
    const last = g.stops.at(-1);
    if (last) {
      const row = seatsAt(last.room, last.circle);
      if (row[last.slot] === g.id) row[last.slot] = null;
    }
    const row = seatsAt(room, circle);
    const slot = row.indexOf(null) >= 0 ? row.indexOf(null) : rnd(SLOTS);
    row[slot] = g.id;
    g.stops.push({ at, room, circle, slot } satisfies Stop);
  };

  for (let t = 0; t < DURATION; t += 5)
    for (const g of guests) {
      const due = meetings.find((m) => (m.a === g.id || m.b === g.id) && t >= m.at - 25 && t < m.at + 50);
      if (due && attending.get(g.id) !== due) {
        attending.set(g.id, due);
        move(g, t, due.room, due.circle);
        until.set(g.id, due.at + 70);
        continue;
      }
      if (t < (until.get(g.id) ?? 0)) continue;
      const last = g.stops.at(-1);
      const options = (last && Math.random() < 0.85 ? ADJ[last.room] : open).filter((r) => open.includes(r) && free(r).length);
      const room = options.length ? weighted(options) : pick(open.filter((r) => free(r).length));
      const circles = free(room);
      const friendly = circles.filter((c) => seatsAt(room, c).some((id) => id && g.links.includes(id)));
      move(g, t, room, friendly.length && Math.random() < 0.7 ? pick(friendly) : pick(circles));
      until.set(g.id, t + (g.role === 'counteragent' ? 25 + rnd(25) : 80 + rnd(100)));
    }
}

export function createMission(): Mission {
  const op = pick(OPS);
  const roles: Role[] = [
    'target', ...Array(3).fill('inner'), ...Array(8).fill('associate'), ...Array(24).fill('bystander'), ...Array(4).fill('counteragent'),
  ];
  const looks = dress(roles.length, 5);
  const lookOrder = [0, ...shuffle([...looks.keys()].slice(1))];
  const ids = shuffle(roles.map((_, i) => `b${i + 1}`));
  const names = shuffle(NAMES);
  const nicks = shuffle(NICKS);
  const guests: Guest[] = roles.map((role, i) => ({
    id: ids[i], name: names[i], job: pick(JOBS), nick: nicks[i] ?? '', role, look: looks[lookOrder[i]], stops: [], links: [],
    part: role === 'target' ? 'the seller' : role === 'inner' ? op.past[i - 1] : '',
  }));
  const [target] = guests;
  const inner = guests.filter((g) => g.role === 'inner');
  const associates = guests.filter((g) => g.role === 'associate');
  const bystanders = guests.filter((g) => g.role === 'bystander');
  const everyone = [target, ...inner, ...associates, ...bystanders];

  const messages: Message[] = [];
  const write = (from: Guest, to: Guest, text: string, deleted = false) => {
    const day = rnd(4);
    const minute = 9 * 60 + rnd(day === 3 ? 660 : 780);
    const clock = `${Math.floor(minute / 60)}:${String(minute % 60).padStart(2, '0')}`;
    messages.push({ order: day * 2000 + minute, when: `${['Sunday', 'Monday', 'Tuesday', 'Today'][day]} ${clock}`, from: from.id, to: to.id, text, deleted });
  };
  const link = (a: Guest, b: Guest) => {
    if (a === b || a.links.includes(b.id)) return;
    a.links.push(b.id);
    b.links.push(a.id);
  };

  for (const g of inner) link(target, g);
  associates.forEach((g, i) => link(g, inner[i % 3]));
  for (let i = 0; i < 8; i += 2) link(associates[i], associates[(i + 3) % 8]);
  shuffle(bystanders).slice(0, 8).forEach((g, i) => link(g, associates[i]));
  const ring = shuffle(bystanders);
  ring.forEach((g, i) => link(g, ring[(i + 1) % ring.length]));

  const get = new Map(guests.map((g) => [g.id, g]));

  // Everyone tells each contact something different about what they will wear.
  for (const g of everyone) {
    if (g === target) continue;
    const traits = shuffle(TRAIT_IDS);
    g.links.forEach((id, i) => {
      const said = [traits[i % 5], ...(Math.random() < 0.5 ? [traits[(i + 3) % 5]] : [])].map((t) => phrase(t, g.look[t]).replace('their', 'my')).join(' and ');
      write(g, get.get(id)!, pick([`I'll be ${said}, so you can find me.`, `Look for me ${said}.`, `Decided at last: tonight I'm ${said}.`, `You'll know me, I'm ${said}.`]));
    });
  }

  // The target tells only the inner circle, and they delete it.
  const targetTraits = shuffle(TRAIT_IDS);
  inner.forEach((g, i) => {
    const two = [targetTraits[(i * 2) % 5], targetTraits[(i * 2 + 1) % 5]].map((t) => phrase(t, target.look[t]));
    write(target, g, `I'll be ${two.join(' and ')}. Delete this.`, true);
    write(g, target, `Understood. ${op.short[0].toUpperCase()}${op.short.slice(1)} will be ready.`, true);
    write(target, g, pick(['Everything still on for tonight?', 'Do not be late.', 'We never spoke about this.']));
    write(g, target, pick(['All set.', 'You worry too much.', 'I have done my part.']));
  });
  shuffle(associates).slice(0, 5).forEach((g, i) => {
    const boss = inner.find((x) => g.links.includes(x.id))!;
    write(boss, g, pick([
      `${target.nick} is ${phrase(targetTraits[i], target.look[targetTraits[i]])}. Do not say hello first.`,
      `If you see someone ${phrase(targetTraits[i], target.look[targetTraits[i]])}, that could be ${target.nick}. Keep walking.`,
    ]));
  });

  // Meetings really happen on the floor, at the time the messages say.
  const quiet: RoomId[] = ['library', 'study', 'lounge', 'kitchen', 'bar'];
  const meetings: Meeting[] = [];
  const meet = (a: Guest, b: Guest, at: number, text: (room: string, time: string) => string) => {
    const room = pick(quiet);
    meetings.push({ a: a.id, b: b.id, at, room, circle: rnd(CIRCLES[room].length) });
    write(a, b, text(ROOMS[room].name, partyTime(at)));
  };
  inner.forEach((g, i) => {
    const contact = associates.find((x) => x.links.includes(g.id))!;
    meet(g, contact, 100 + i * 150 + rnd(40), (room, time) => `${contact.nick}, ${room} at ${time}. Bring nothing.`);
  });
  meet(inner[0], target, 560, (room, time) => `Final handover: ${room}, ${time}.`);
  shuffle(bystanders).slice(0, 5).forEach((g, i) => {
    const friend = get.get(g.links[0])!;
    meet(g, friend, 80 + i * 110 + rnd(50), (room, time) => pick([`Escape with me to the ${room} at ${time}?`, `${friend.nick}, ${room}, ${time}. I need to tell you something.`]));
  });

  // Business and gossip read alike, so no phone stands out by its shape.
  for (const g of associates) {
    const boss = get.get(g.links[0])!;
    write(boss, g, pick([`Nobody writes about ${op.short} again. Nobody.`, 'Half now, half after midnight.', `${g.nick}, your envelope is with the coats.`]));
    write(g, boss, pick(['The transfer cleared. Eleven thousand.', 'I want more for this.', 'I did what you asked. We are even.']));
  }
  for (const g of bystanders) {
    const friend = get.get(pick(g.links))!;
    write(g, friend, pick([
      'You still owe me nine thousand. I have not forgotten.', 'If anyone asks, I was with you on Tuesday.', 'Delete the photos. Please.',
      `${friend.nick}, the envelope is in your coat.`, 'The payment went through. Do not tell my partner.', 'I know what you did with the money.',
      'They are selling the company. Say nothing until Monday.', 'I hate these parties. Save me a drink.',
    ]));
    if (Math.random() < 0.45) {
      const seen = pick(Math.random() < 0.6 ? associates : bystanders);
      const two = shuffle(TRAIT_IDS).slice(0, 2).map((t) => phrase(t, seen.look[t]));
      write(friend, g, pick([`Who is the one ${two.join(' and ')}? They keep asking about the study.`, `Somebody ${two.join(' and ')} just gave me a very odd look.`]));
    }
  }
  messages.sort((a, b) => a.order - b.order);

  schedule(guests, meetings);

  const [first, copied] = shuffle(associates);
  const lead = shuffle(TRAIT_IDS).slice(0, 3).map((t) => phrase(t, first.look[t]));
  const brief = `Tonight, somebody at this masquerade is selling ${op.asset}. We know them only as "${target.nick}". Nobody has seen their face. Find them and mark them before they leave at 23:00. One of their helpers was seen ${lead.join(', ')}. Headquarters copied another helper's phone before the party, and your agent has it. Four counteragents are at the party, looking for you.`;

  const story = [
    `${target.name} (${target.nick}) was selling ${op.asset}.`,
    ...inner.map((g) => `${g.name} (${g.nick}) ${g.part}.`),
    `The helper in your brief was ${first.name} (${first.nick}), working for ${get.get(first.links[0])!.name}.`,
  ];
  return { guests: get, messages, brief, targetNick: target.nick, openingPhone: copied.id, story };
}

export function openPhone(mission: Mission, id: string, withDeleted: boolean) {
  const line = (m: Message) => {
    const other = mission.guests.get(m.from === id ? m.to : m.from)!.nick;
    return m.from === id ? `${m.when}  me -> ${other}: ${m.text}` : `${m.when}  ${other} -> me: ${m.text}`;
  };
  const mine = mission.messages.filter((m) => m.from === id || m.to === id);
  return {
    messages: mine.filter((m) => !m.deleted).map(line),
    ...(withDeleted ? { recovered: mine.filter((m) => m.deleted).map(line) } : {}),
  };
}
