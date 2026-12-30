import * as THREE from 'three';
import {
  describe, DURATION, findPath, HEAD_START, HIDEOUTS, partyTime, passable, phrase, type Point, type PublicGuest, roomAt, ROOMS, type RoomId, slotPoint, CIRCLES,
  type Stop, STRIKES, TAG_REACH, tileOf, TRAIT_IDS,
} from '../shared/world';
import { guestMesh, playerMesh } from './people';
import { Stage } from './stage';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const el = (tag: string, props: Record<string, unknown> = {}, ...children: (Node | string)[]) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const near = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.z - b.z);
const SIGNALS = ['yes', 'no', "can't find them", 'say again'];
const WALK = 1.7;
const PLAYER_SPEED = 3.4;
const HUNTER_SPEED = 2.9;

const stage = new Stage($('stage'));
const flat = (color: number, inner: number, outer: number) => {
  const m = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 24), new THREE.MeshBasicMaterial({ color }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.04;
  return m;
};

const arc = (from: number, length: number) => {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.6, 12, 1, from, length), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.04;
  return m;
};

class Body {
  readonly group = new THREE.Group();
  readonly alibi = Array.from({ length: STRIKES }, (_, i) => arc((i * Math.PI * 2) / STRIKES, (Math.PI * 2) / STRIKES - 0.35));
  readonly hit = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 2.3), new THREE.MeshBasicMaterial({ visible: false }));
  readonly label = el('span', { hidden: true });
  path: Point[] = [];
  stop: Stop | null = null;
  order: { room: RoomId; until: number } | null = null;
  private bob = Math.random() * 6;

  constructor(readonly guest: PublicGuest, seed: number) {
    this.hit.position.y = 1.1;
    this.hit.userData.id = guest.id;
    this.group.add(guestMesh(guest.look, seed), this.hit, ...this.alibi);
    stage.scene.add(this.group);
    $('labels').append(this.label);
  }
  get at(): Point {
    return this.group.position;
  }
  get room() {
    return roomAt(this.at) ?? 'hall';
  }
  go(to: Point) {
    this.path = findPath(this.at, to);
  }
  place(t: number) {
    this.stop = this.guest.stops.findLast((s) => s.at <= t) ?? this.guest.stops[0];
    const p = slotPoint(this.stop.room, this.stop.circle, this.stop.slot);
    this.group.position.set(p.x, 0, p.z);
  }
  face(p: Point, dt: number) {
    const want = Math.atan2(p.x - this.at.x, p.z - this.at.z);
    const diff = Math.atan2(Math.sin(want - this.group.rotation.y), Math.cos(want - this.group.rotation.y));
    this.group.rotation.y += diff * Math.min(1, dt * 10);
  }
  update(dt: number, t: number) {
    if (this.order && t > this.order.until) {
      this.order = null;
      this.stop = null;
    }
    if (!this.order && !game.hunters.has(this.guest.id)) {
      const due = this.guest.stops.findLast((s) => s.at <= t) ?? this.guest.stops[0];
      if (due !== this.stop) {
        this.stop = due;
        this.go(slotPoint(due.room, due.circle, due.slot));
      }
    }
    walk(this, dt, game.hunters.has(this.guest.id) ? HUNTER_SPEED : WALK);
    this.bob += dt * (this.path.length ? 11 : 2);
    this.group.position.y = this.path.length ? Math.abs(Math.sin(this.bob)) * 0.07 : 0;
    if (!this.path.length && this.stop && !this.order) this.face(CIRCLES[this.stop.room][this.stop.circle], dt);
  }
}

function walk(b: { path: Point[]; group: THREE.Group; face(p: Point, dt: number): void }, dt: number, speed: number) {
  const next = b.path[0];
  if (!next) return;
  const d = near(b.group.position, next);
  const step = speed * dt;
  b.face(next, dt);
  if (d <= step) {
    b.group.position.set(next.x, 0, next.z);
    b.path.shift();
  } else {
    b.group.position.x += ((next.x - b.group.position.x) / d) * step;
    b.group.position.z += ((next.z - b.group.position.z) / d) * step;
  }
}

const player = {
  group: new THREE.Group(), path: [] as Point[],
  face(p: Point, dt: number) {
    Body.prototype.face.call({ at: this.group.position, group: this.group } as unknown as Body, p, dt);
  },
};
player.group.add(playerMesh(), flat(0xffcf4a, 0.5, 0.66));
player.group.position.set(11, 0, 11);
stage.scene.add(player.group);
const pointer = flat(0xffcf4a, 0.66, 0.8);
pointer.visible = false;
stage.scene.add(pointer);

type Known = { name?: string; nick?: string; burned?: boolean };
const game = {
  socket: null as WebSocket | null, bodies: new Map<string, Body>(), known: {} as Record<string, Known>, alibis: 36, missed: {} as Record<string, number>, hunters: new Set<string>(),
  startedAt: 0, running: false, room: 'hall' as RoomId, selected: null as string | null, note: '', brief: '', heard: 0, incoming: false, agent: false, huntAt: 0,
  watching: 0, sureToMark: false, marksLeft: 2, showAlibi: true,
};
const clock = () => (game.startedAt ? (performance.now() - game.startedAt) / 1000 : 0);
const where = () => Object.fromEntries([...game.bodies].map(([id, b]) => [id, b.room]));
const send = (type: string, data: Record<string, unknown> = {}) => game.socket?.send(JSON.stringify({ type, room: game.room, where: where(), ...data }));

let toastTimer = 0;
function toast(text: string, bad = false) {
  $('toast').textContent = text;
  $('toast').className = bad ? 'on bad' : 'on';
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => ($('toast').className = ''), 4200);
}

// ---------- Screens ----------

function showHome() {
  $('screen').replaceChildren(el('div', {},
    el('h1', { textContent: 'Field Agents' }),
    el('p', { textContent: 'You are undercover at a masquerade. Somebody here is your target, and you do not know who. Your partner is an AI agent: they read the phones, you walk the floor.' }),
    el('div', { className: 'row' }, el('button', {
      className: 'go', textContent: 'New game',
      onclick: async () => {
        const keys = (await (await fetch('/new', { method: 'POST' })).json()) as { player: string; agent: string };
        sessionStorage.setItem(keys.player, keys.agent);
        location.hash = keys.player;
        location.reload();
      },
    }))));
}

function showLobby(agentId: string) {
  const prompt = `Be my partner in a game of Field Agents. Read ${location.origin}/a/${agentId} with curl, follow it, and keep playing until you receive the "end" event.`;
  const box = el('textarea', { readOnly: true, rows: 4, value: prompt });
  $('screen').replaceChildren(el('div', {},
    el('h1', { textContent: 'Your mission' }), el('p', { textContent: game.brief }),
    el('h2', { textContent: '1. Send this to your AI agent' }), box,
    el('div', { className: 'row' }, el('button', {
      textContent: 'Copy',
      onclick: async (e: MouseEvent) => {
        await navigator.clipboard.writeText(prompt);
        (e.target as HTMLElement).textContent = 'Copied';
      },
    }), el('span', { id: 'agent-state', textContent: 'Waiting for your agent…' })),
    el('h2', { textContent: '2. Know the rules' }),
    el('ul', {},
      el('li', { textContent: 'Watch a guest to describe them to your agent. It is silent.' }),
      el('li', { textContent: 'Tag a guest to open their phone for your agent. Counteragents nearby will notice.' }),
      el('li', { textContent: 'Listening to your agent can be noticed too. Pick your moment.' }),
      el('li', { textContent: 'When they notice, every guest who was not in the room with you loses a piece of their white ring. Guests with a ring are your alibi. When nobody has one left, they come for you.' }),
      el('li', { textContent: 'Mark the target to win. You have two marks.' })),
    el('p', { innerHTML: 'Move with <kbd>WASD</kbd> or by clicking. Turn the camera with <kbd>Q</kbd> <kbd>Z</kbd>.' }),
    el('div', { className: 'row' }, el('button', { className: 'go', textContent: 'Enter the party', onclick: () => send('start') }))));
  showAgent();
}
function showAgent() {
  const state = document.getElementById('agent-state');
  if (state && game.agent) Object.assign(state, { textContent: 'Your agent is here.', className: 'ok' });
}

function showEnd(m: any) {
  game.running = false;
  const s = m.stats;
  $('screen').hidden = false;
  $('screen').replaceChildren(el('div', {},
    el('h1', { textContent: m.win ? 'Target marked' : 'Mission failed' }), el('p', { textContent: m.reason }),
    el('h2', { textContent: 'What really happened' }), el('ul', {}, ...m.story.map((line: string) => el('li', { textContent: line })), el('li', { textContent: `Tonight the target was ${m.target.looks}.` })),
    el('h2', { textContent: 'How the two of you did' }),
    el('ul', {},
      el('li', { textContent: `${s.tags} tags, ${s.identified} guests identified without one, ${s.wrongClaims} wrong claims.` }),
      el('li', { textContent: `${s.pingsHeard} of ${s.pings} pings were heard.` }),
      el('li', { textContent: `${s.messages} messages heard. Your agent took ${s.agentReplySeconds ?? '–'} seconds to reply on average.` })),
    el('div', { className: 'row' }, el('button', { className: 'go', textContent: 'Play again', onclick: () => { location.hash = ''; location.reload(); } }))));
}

// ---------- HUD ----------

for (const [i, value] of SIGNALS.entries())
  $('signals').append(el('button', { innerHTML: `${value} <kbd>${i + 1}</kbd>`, onclick: () => signal(i) }));
function signal(i: number) {
  if (!game.running) return;
  send('signal', { value: SIGNALS[i] });
  toast(`You signalled "${SIGNALS[i]}".`);
}
function setIncoming(on: boolean, loud = false) {
  game.incoming = on;
  const b = $<HTMLButtonElement>('listen');
  b.disabled = !on;
  b.className = on ? 'live' : '';
  b.innerHTML = on ? `Listen to your agent <kbd>Space</kbd>${loud ? '<br><small>Long message: it carries next door</small>' : ''}` : 'Earpiece quiet';
}
const listen = () => game.incoming && (setIncoming(false), send('listen'));
$('listen').onclick = listen;

function showAlibi() {
  const n = game.alibis;
  $('alibi-count').textContent = game.hunters.size ? 'They know' : `${n} alibi${n === 1 ? '' : 's'}`;
  $('alibi-text').textContent = game.hunters.size ? 'Mark the target or get caught' : 'Rings show how solid each one is';
  $('alibi').className = `chip ${game.hunters.size ? 'gone' : n <= 5 ? 'low' : ''}`;
}

function select(id: string | null) {
  game.selected = id;
  game.watching = 0;
  game.sureToMark = false;
  $('card').hidden = !id;
  if (!id) return;
  const { look } = game.bodies.get(id)!.guest;
  $('card-look').replaceChildren(...TRAIT_IDS.map((t) => el('li', { textContent: phrase(t, look[t]) })));
}
function updateCard() {
  const id = game.selected;
  if (!id) return;
  const b = game.bodies.get(id)!;
  if (b.room !== game.room) return select(null);
  const k = game.known[id] ?? {};
  const close = near(b.at, player.group.position) <= TAG_REACH;
  $('card-name').textContent = k.burned ? 'Counteragent' : k.name ? `${k.name}${k.nick ? `, "${k.nick}"` : ''}` : 'Unknown guest';
  $<HTMLButtonElement>('tag').disabled = !close || !!k.name || !!k.burned;
  $<HTMLButtonElement>('mark').disabled = !close;
  $('mark').className = game.sureToMark ? 'sure' : '';
  $('mark').innerHTML = game.sureToMark ? 'Sure?' : 'Mark <kbd>M</kbd>';
  $('card-hint').textContent = game.watching ? `Watching… ${Math.ceil(game.watching)}` : close ? '' : 'Get closer to tag or mark.';
}
$('watch').onclick = () => game.selected && ((game.watching = 2.5), (player.path = []));
$('tag').onclick = () => game.selected && !$<HTMLButtonElement>('tag').disabled && send('tag', { id: game.selected });
$('mark').onclick = () => {
  if (!game.selected || $<HTMLButtonElement>('mark').disabled) return;
  if (!game.sureToMark) return void (game.sureToMark = true);
  game.sureToMark = false;
  send('mark', { id: game.selected });
};

// ---------- Server ----------

function receive(m: any) {
  if (m.type === 'hello') {
    Object.assign(game, { known: m.known, alibis: m.alibis, missed: m.missed, note: m.note, brief: m.brief, agent: m.agent, marksLeft: m.marksLeft });
    m.guests.forEach((g: PublicGuest, i: number) => game.bodies.set(g.id, new Body(g, i)));
    if (m.started) begin(m.t);
    else {
      game.bodies.forEach((b) => b.place(0));
      showLobby(sessionStorage.getItem(location.hash.slice(1)) ?? '');
    }
    setIncoming(!!m.incoming, m.incoming?.loud);
  }
  if (m.type === 'started') {
    begin(0);
    toast('Tap a guest to look at them.');
  }
  if (m.type === 'agent') {
    game.agent = true;
    showAgent();
  }
  if (m.type === 'incoming') setIncoming(true, m.loud);
  if (m.type === 'note') game.note = m.text;
  if (m.type === 'message') {
    $('log').append(el('li', {}, el('time', { textContent: m.time }), m.text));
    while ($('log').children.length > 3) $('log').firstChild!.remove();
  }
  if (m.type === 'known') {
    game.known[m.id] = { ...game.known[m.id], ...m };
    toast(m.burned ? 'That was a counteragent.' : m.how === 'tagged' ? `Phone cloned: ${m.name}.` : `Your agent worked out who "${m.nick}" is: ${m.name}. No tag needed.`, m.burned);
  }
  if (m.type === 'ping') {
    Object.assign(game, { alibis: m.alibis, missed: m.missed });
    stage.ring(player.group.position, m.heard ? 0xff5a5f : 0xffffff, m.range === 'room' ? 5 : m.range === 'near' ? 10 : 24);
    if (m.range === 'all') toast(`They noticed ${m.cause}.`, true);
    m.react.forEach((id: string, i: number) => {
      const b = game.bodies.get(id)!;
      b.order = { room: m.room, until: clock() + 22 };
      const p = player.group.position;
      setTimeout(() => b.go({ x: p.x + Math.cos(i * 2) * 0.9, z: p.z + Math.sin(i * 2) * 0.9 }), 900 + i * 500);
    });
  }
  if (m.type === 'wrongMark') {
    game.marksLeft = m.marksLeft;
    toast('Wrong guest. One mark left.', true);
  }
  if (m.type === 'hunted') {
    game.hunters = new Set(m.hunters);
    game.huntAt = clock() + HEAD_START;
    toast('Your cover is gone. Run, or mark the target now.', true);
  }
  if (m.type === 'end') showEnd(m);
}

function begin(t: number) {
  game.startedAt = performance.now() - t * 1000;
  game.running = true;
  game.bodies.forEach((b) => b.place(t));
  for (const id of ['hud', 'ear']) $(id).hidden = false;
  $('screen').hidden = true;
}

// ---------- Input ----------

const keys = new Set<string>();
addEventListener('keydown', (e) => {
  if (e.repeat || !game.running) return;
  const k = e.key.toLowerCase();
  keys.add(k);
  if (k === ' ') (e.preventDefault(), listen());
  if (k === 'q') stage.rotate(-1);
  if (k === 'z') stage.rotate(1);
  if (k === 'r') $('watch').click();
  if (k === 'e') $('tag').click();
  if (k === 'm') $('mark').click();
  if (k === 'h') game.showAlibi = !game.showAlibi;
  if (k === 'escape') select(null);
  if ('1234'.includes(k)) signal(Number(k) - 1);
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());

const ray = new THREE.Raycaster();
stage.renderer.domElement.addEventListener('pointerdown', (e) => {
  if (!game.running) return;
  ray.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), stage.camera);
  const here = [...game.bodies.values()].filter((b) => b.room === game.room);
  const hit = ray.intersectObjects(here.map((b) => b.hit))[0];
  if (hit) return select(hit.object.userData.id);
  const p = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), new THREE.Vector3());
  if (p && roomAt(p)) player.path = findPath(player.group.position, { x: p.x, z: p.z });
});

function movePlayer(dt: number) {
  const f = Number(keys.has('w') || keys.has('arrowup')) - Number(keys.has('s') || keys.has('arrowdown'));
  const r = Number(keys.has('d') || keys.has('arrowright')) - Number(keys.has('a') || keys.has('arrowleft'));
  const pos = player.group.position;
  if (f || r) {
    player.path = [];
    game.watching = 0;
    const [s, c] = [Math.sin(stage.heading), Math.cos(stage.heading)];
    const len = Math.hypot(f, r);
    const [dx, dz] = [(-s * f + c * r) / len, (-c * f - s * r) / len];
    player.face({ x: pos.x + dx, z: pos.z + dz }, dt);
    const margin = 0.35;
    const free = (x: number, z: number, mx: number, mz: number) => passable(...tileOf(pos), ...tileOf({ x: x + mx, z: z + mz }));
    const x = pos.x + dx * PLAYER_SPEED * dt;
    if (free(x, pos.z, Math.sign(dx) * margin, 0)) pos.x = x;
    const z = pos.z + dz * PLAYER_SPEED * dt;
    if (free(pos.x, z, 0, Math.sign(dz) * margin)) pos.z = z;
  } else {
    if (player.path.length) game.watching = 0;
    walk(player, dt, PLAYER_SPEED);
  }
}

// ---------- Loop ----------

let last = performance.now();
let reported = 0;
let chase = 0;
function frame(nowMs: number) {
  const dt = Math.min(0.1, (nowMs - last) / 1000);
  last = nowMs;
  const t = clock();
  if (game.running) {
    movePlayer(dt);
    game.room = roomAt(player.group.position) ?? game.room;
    game.bodies.forEach((b) => b.update(dt, t));
    if (game.watching) {
      game.watching = Math.max(0, game.watching - dt);
      const b = game.selected && game.bodies.get(game.selected);
      if (b) player.face(b.at, dt);
      if (!game.watching && b) {
        const standingWith = [...game.bodies.values()].filter((o) => o !== b && near(o.at, b.at) < 2.1 && !o.path.length).map((o) => o.guest.id);
        send('watch', { id: b.guest.id, standingWith });
        toast('Description sent to your agent.');
      }
    }
    const chasing = game.hunters.size > 0 && t > game.huntAt;
    if (chasing && (chase -= dt) < 0) {
      chase = 0.4;
      game.hunters.forEach((id) => game.bodies.get(id)!.go({ x: player.group.position.x, z: player.group.position.z }));
    }
    if (chasing && [...game.hunters].some((id) => near(game.bodies.get(id)!.at, player.group.position) < 0.8)) send('caught');
    if (nowMs - reported > 1000) {
      reported = nowMs;
      send('pos');
    }
    $('clock').textContent = partyTime(Math.min(t, DURATION));
    $('room').textContent = ROOMS[game.room].name;
    $('crowd').textContent = `${[...game.bodies.values()].filter((b) => b.room === game.room).length} guests`;
    $('board').hidden = !HIDEOUTS.includes(game.room);
    $('board-text').textContent = game.note || 'Your agent has not written anything yet.';
    showAlibi();
    updateCard();
  } else game.bodies.forEach((b) => (b.group.rotation.y += 0));

  stage.light(game.room);
  const sel = game.selected && game.bodies.get(game.selected);
  pointer.visible = !!sel;
  if (sel) pointer.position.set(sel.at.x, 0.05, sel.at.z);
  game.bodies.forEach((b, id) => {
    b.group.visible = b.room === game.room;
    b.alibi.forEach((a, i) => (a.visible = game.showAlibi && game.running && i < STRIKES - (game.missed[id] ?? 0)));
    const k = game.known[id];
    b.label.hidden = !(k && b.group.visible && game.running);
    if (!b.label.hidden) {
      b.label.textContent = k.burned ? 'Counteragent' : (k.nick ?? k.name ?? '');
      b.label.className = k.burned ? 'burned' : '';
      const p = stage.project(new THREE.Vector3(b.at.x, 2.5, b.at.z));
      Object.assign(b.label.style, { left: `${p.x}px`, top: `${p.y}px` });
    }
  });
  stage.render(dt, player.group.position);
  requestAnimationFrame(frame);
}

// ---------- Start ----------

const id = location.hash.slice(1);
if (id) {
  game.socket = new WebSocket(`${location.origin.replace('http', 'ws')}/play/${id}`);
  game.socket.onmessage = (e) => receive(JSON.parse(e.data));
  game.socket.onclose = () => {
    if (!game.running && game.bodies.size) return;
    game.running = false;
    $('screen').hidden = false;
    $('screen').replaceChildren(el('div', {}, el('h1', { textContent: 'Connection lost' }), el('p', { textContent: 'This game is no longer available.' }),
      el('div', { className: 'row' }, el('button', { className: 'go', textContent: 'New game', onclick: () => { location.hash = ''; location.reload(); } }))));
  };
} else showHome();
requestAnimationFrame(frame);

if (import.meta.env.DEV) Object.assign(window, { fa: { game, player, stage, select, send, describe, clock, near, findPath } });
