// Throwaway balance model. Run: node sim.mjs
// Q1: how many tags until the target is the only guest left who fits the clues?
// Q2: how many pings until the counteragents have only you left as a suspect?

const RUNS = 4000;
const rnd = (n) => Math.floor(Math.random() * n);
const pick = (a) => a[rnd(a.length)];
const shuffle = (a) => a.map((v) => [Math.random(), v]).sort((x, y) => x[0] - y[0]).map((x) => x[1]);
const stats = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  const q = (p) => s[Math.floor(p * (s.length - 1))];
  return `p10 ${q(0.1)}  median ${q(0.5)}  p90 ${q(0.9)}`;
};

// ---------- Q1: hunting the target ----------
// Everyone has TRAITS visible traits. Rings: 3 inner circle, 8 associates, the rest bystanders.
// A tag yields a lead (a description of someone, maybe closer to the plot) and, from
// people involved, one trait of the target. Lookalikes share all but one target trait.
function hunt({ guests = 40, traits = 5, values = 4, lookalikes = 0, leadQuality = 0.6, follow = true, innerGives = 1 }) {
  const g = Array.from({ length: guests }, (_, i) => ({
    ring: i === 0 ? 'target' : i <= 3 ? 'inner' : i <= 11 ? 'assoc' : 'by',
    t: Array.from({ length: traits }, () => rnd(values)),
  }));
  for (let k = 0; k < lookalikes; k++) {
    const d = g[12 + k];
    d.t = [...g[0].t];
    const odd = k % traits;
    d.t[odd] = (d.t[odd] + 1 + rnd(values - 1)) % values;
  }
  const known = new Set();
  const tagged = new Set();
  let next = null;
  for (let tags = 1; tags <= guests; tags++) {
    const pool = g.filter((x) => !tagged.has(x) && x.ring !== 'target');
    if (!pool.length) return tags;
    const who = follow && next && !tagged.has(next) ? next : pick(pool);
    tagged.add(who);
    const reveals = who.ring === 'inner' ? innerGives : who.ring === 'assoc' ? 1 : 0;
    for (let r = 0; r < reveals; r++) {
      const unknown = [...Array(traits).keys()].filter((i) => !known.has(i));
      if (unknown.length) known.add(pick(unknown));
    }
    const involved = g.filter((x) => (x.ring === 'inner' || x.ring === 'assoc') && !tagged.has(x));
    next = Math.random() < leadQuality && involved.length ? pick(involved) : null;
    const fits = g.filter((x) => !tagged.has(x) && [...known].every((i) => x.t[i] === g[0].t[i]));
    if (fits.length === 1) return tags;
  }
  return guests;
}

// ---------- Q2: hunting you ----------
// Counteragents who hear a ping keep only the suspects who were in that room at the time.
const ROOMS = [
  { n: 'hall', w: 10, adj: [1, 2, 3, 4] }, { n: 'dance', w: 9, adj: [0, 2] }, { n: 'bar', w: 7, adj: [0, 1, 6] },
  { n: 'lounge', w: 6, adj: [0, 5] }, { n: 'library', w: 4, adj: [0, 5] }, { n: 'study', w: 2, adj: [3, 4] },
  { n: 'kitchen', w: 2, adj: [2] },
];
const weighted = (ids) => {
  let r = Math.random() * ids.reduce((s, i) => s + ROOMS[i].w, 0);
  for (const i of ids) if ((r -= ROOMS[i].w) <= 0) return i;
  return ids[ids.length - 1];
};
const all = ROOMS.map((_, i) => i);

function hide({ guests = 40, counters = 4, dwell = 60, gap = 35, careful = false, need = 5, patience = 45, range = 1 }) {
  const room = Array.from({ length: guests }, () => weighted(all));
  const patrol = Array.from({ length: counters }, () => rnd(ROOMS.length));
  let me = 0;
  let suspects = new Set(room.keys());
  const step = () => {
    for (let i = 0; i < guests; i++) if (Math.random() < 1 / dwell) room[i] = weighted(ROOMS[room[i]].adj);
    for (let i = 0; i < counters; i++) if (Math.random() < 1 / 25) patrol[i] = pick(ROOMS[patrol[i]].adj);
  };
  for (let pings = 1; pings <= 60; pings++) {
    for (let s = 0; s < gap; s++) step();
    me = weighted([me, ...ROOMS[me].adj]);
    if (careful) {
      // Wait, or change rooms, until enough of the people still suspected are here too.
      const cover = () => [...suspects].filter((i) => room[i] === me).length;
      for (let s = 0; s < patience && cover() < Math.min(need, suspects.size); s++) {
        step();
        if (s % 12 === 11) me = ROOMS[me].adj.reduce((b, r) => ([...suspects].filter((i) => room[i] === r).length > [...suspects].filter((i) => room[i] === b).length ? r : b), me);
      }
    }
    const heard = patrol.some((p) => p === me || (range > 0 && ROOMS[me].adj.includes(p)));
    if (heard) suspects = new Set([...suspects].filter((i) => room[i] === me));
    if (suspects.size === 0) return pings;
  }
  return 60;
}

// ---------- Q2b: after the first playtest, where two pings ended the game ----------
// "strikes": how many heard pings a guest must miss before they are crossed off.
// The player roams (does not track suspects) or waits a little for a crowd.
function hide2({ guests = 40, counters = 4, dwell = 130, gap = 30, wait = 0, need = 3, strikes = 1, near = 1 }) {
  const room = Array.from({ length: guests }, () => weighted(all));
  const patrol = Array.from({ length: counters }, () => rnd(ROOMS.length));
  const missed = Array(guests).fill(0);
  let me = 0;
  const step = () => {
    for (let i = 0; i < guests; i++) if (Math.random() < 1 / dwell) room[i] = weighted(ROOMS[room[i]].adj);
    for (let i = 0; i < counters; i++) if (Math.random() < 1 / 37) patrol[i] = pick(ROOMS[patrol[i]].adj);
  };
  const cover = () => room.filter((r, i) => r === me && missed[i] < strikes).length;
  for (let pings = 1; pings <= 40; pings++) {
    for (let s = 0; s < gap; s++) step();
    if (Math.random() < 0.6) me = weighted(ROOMS[me].adj);
    for (let s = 0; s < wait && cover() < need; s++) {
      step();
      if (s % 10 === 9) me = weighted(ROOMS[me].adj);
    }
    // Half the pings are tags (heard next door when near = 1), half are short messages (room only).
    const wide = near && pings % 2;
    if (!patrol.some((p) => p === me || (wide && ROOMS[me].adj.includes(p)))) continue;
    room.forEach((r, i) => r !== me && missed[i]++);
    if (missed.every((m) => m >= strikes)) return pings;
  }
  return 40;
}

const run = (f, o) => stats(Array.from({ length: RUNS }, () => f(o)));

console.log('Q1  tags until only the target fits');
for (const [label, o] of [
  ['independent traits, following leads', {}],
  ['5 lookalikes, following leads', { lookalikes: 5 }],
  ['10 lookalikes, following leads', { lookalikes: 10 }],
  ['5 lookalikes, tagging at random', { lookalikes: 5, follow: false }],
]) console.log(`  ${label.padEnd(44)} ${run(hunt, o)}`);

console.log('\nQ2  pings until you are the only suspect (first model)');
for (const [label, o] of [['careless', { range: 1 }], ['careful', { careful: true }]]) console.log(`  ${label.padEnd(44)} ${run(hide, o)}`);

console.log('\nQ2b pings until you are the only suspect (player who roams)');
for (const strikes of [1, 2, 3])
  for (const near of [1, 0])
    for (const wait of [0, 30])
      console.log(`  ${`crossed off after ${strikes}, tag heard ${near ? 'next door' : 'in room  '}, ${wait ? 'waits for a crowd' : 'does not wait'}`.padEnd(66)} ${run(hide2, { strikes, near, wait })}`);
