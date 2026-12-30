import { DurableObject, exports } from 'cloudflare:workers';
import { ADJ, describe, DURATION, HIDEOUTS, MAX_NOTE, MAX_SAY, partyTime, ROOMS, type RoomId, STRIKES, WHISPER } from '../shared/world';
import { createMission, type Mission, openPhone } from './mission';
import { rules } from './rules';

type Event = { n: number; time: string; type: string } & Record<string, unknown>;
type Range = 'room' | 'near' | 'all';
type Reply = { status: number; body: unknown };

const SIGNALS = ['yes', 'no', "can't find them", 'say again'];

export class Game extends DurableObject {
  private mission: Mission = createMission();
  private playerKey = '';
  private agentKey = '';
  private startedAt = 0;
  private over = false;
  private events: Event[] = [];
  private waiting = new Set<() => void>();
  private player: WebSocket | null = null;
  private agentSeen = false;
  private room: RoomId = 'hall';
  private where: Record<string, RoomId> = {};
  private missed: Record<string, number> = {};
  private hunted = false;
  private pending: { text: string; at: number } | null = null;
  private note = '';
  private known: Record<string, { name?: string; nick?: string; burned?: boolean }> = {};
  private marksLeft = 2;
  private askedAt = 0;
  private replies: number[] = [];
  private stats = { tags: 0, identified: 0, wrongClaims: 0, messages: 0, pings: 0, pingsHeard: 0 };

  async create(playerKey: string, agentKey: string) {
    this.playerKey = playerKey;
    this.agentKey = agentKey;
  }

  private now() {
    return this.startedAt ? (Date.now() - this.startedAt) / 1000 : 0;
  }

  private push(type: string, data: Record<string, unknown> = {}) {
    this.events.push({ n: this.events.length + 1, time: partyTime(this.now()), type, ...data });
    for (const wake of this.waiting) wake();
    this.waiting.clear();
  }

  private send(type: string, data: Record<string, unknown> = {}) {
    this.player?.send(JSON.stringify({ type, ...data }));
  }

  // ---------- The agent ----------

  private agentArrived() {
    if (this.agentSeen) return;
    this.agentSeen = true;
    this.send('agent', { connected: true });
  }

  async readEvents(key: string, after: number): Promise<Reply> {
    if (!key || key !== this.agentKey) return { status: 404, body: { error: 'No such game.' } };
    this.agentArrived();
    if (this.events.length <= after && !this.over)
      await new Promise<void>((resolve) => {
        const wake = () => {
          clearTimeout(timer);
          this.waiting.delete(wake);
          resolve();
        };
        const timer = setTimeout(wake, 25_000);
        this.waiting.add(wake);
      });
    const fresh = this.events.slice(after);
    return {
      status: 200,
      body: { events: fresh, next: after + fresh.length, ...(this.startedAt ? {} : { waitingFor: 'your partner to start the game' }) },
    };
  }

  async act(key: string, raw: string): Promise<Reply> {
    if (!key || key !== this.agentKey) return { status: 404, body: { error: 'No such game.' } };
    this.agentArrived();
    const no = (error: string): Reply => ({ status: 400, body: { ok: false, error } });
    let action: Record<string, unknown>;
    try {
      action = JSON.parse(raw);
    } catch {
      return no('Send one JSON object, such as {"do":"say","text":"..."}.');
    }
    if (this.over) return no('The game is over.');
    if (!this.startedAt) return no('The game has not started.');

    if (action?.do === 'say') {
      const text = String(action.text ?? '').trim();
      if (!text || text.length > MAX_SAY) return no(`text must have 1 to ${MAX_SAY} characters, and yours has ${text.length}.`);
      if (this.askedAt) this.replies.push((Date.now() - this.askedAt) / 1000);
      this.askedAt = 0;
      const replaced = this.pending !== null;
      this.pending = { text, at: Date.now() };
      this.send('incoming', { loud: text.length > WHISPER });
      return { status: 200, body: { ok: true, replaced, carries: text.length > WHISPER ? 'heard next door too' : 'heard in the room only' } };
    }
    if (action?.do === 'note') {
      const text = String(action.text ?? '');
      if (text.length > MAX_NOTE) return no(`text can have up to ${MAX_NOTE} characters, and yours has ${text.length}.`);
      this.note = text;
      this.send('note', { text });
      return { status: 200, body: { ok: true } };
    }
    if (action?.do === 'identify') {
      const guest = this.mission.guests.get(String(action.guest));
      const nick = String(action.nick ?? '').trim().toLowerCase();
      if (!guest) return no('guest must be an id such as "b12", from a sighting or a phone.');
      if (![...this.mission.guests.values()].some((g) => g.nick && g.nick.toLowerCase() === nick)) return no('Nobody at the party goes by that nickname.');
      if (nick === this.mission.targetNick.toLowerCase()) return no('The target can only be marked, by your partner.');
      if (this.known[guest.id]?.nick) return no(`${guest.id} is already identified as ${guest.nick}.`);
      if (guest.nick.toLowerCase() !== nick) {
        this.stats.wrongClaims++;
        this.ping('a wrong identification', 'all');
        return { status: 200, body: { ok: true, correct: false } };
      }
      this.stats.identified++;
      this.known[guest.id] = { name: guest.name, nick: guest.nick };
      this.send('known', { id: guest.id, ...this.known[guest.id], how: 'identified' });
      this.openedPhone(guest.id, 'identified');
      return { status: 200, body: { ok: true, correct: true } };
    }
    return no('"do" must be "say", "identify" or "note".');
  }

  private openedPhone(id: string, how: string) {
    const g = this.mission.guests.get(id)!;
    const nick = this.known[id]?.nick;
    this.push('phone', {
      how, guest: id, name: g.name, job: g.job, ...(nick ? { nick } : {}), looks: describe(g.look), ...openPhone(this.mission, id, !!nick),
    });
    this.askedAt = Date.now();
  }

  // ---------- Pings ----------

  private ping(cause: string, range: Range) {
    const within = (r: RoomId) => range === 'all' || r === this.room || (range === 'near' && ADJ[this.room].includes(r));
    const hearers = [...this.mission.guests.values()].filter((g) => g.role === 'counteragent' && within(this.where[g.id])).map((g) => g.id);
    this.stats.pings++;
    const heard = hearers.length > 0;
    if (heard) {
      this.stats.pingsHeard++;
      for (const id of this.mission.guests.keys()) if (this.where[id] !== this.room) this.missed[id] = (this.missed[id] ?? 0) + 1;
    }
    const alibis = this.alibis();
    this.send('ping', { cause, range, heard, alibis: alibis.length, missed: this.missed, react: hearers, room: this.room });
    this.push('ping', { cause, heard, alibisLeft: alibis.length, oneMissFromCleared: alibis.filter((id) => this.missed[id] === STRIKES - 1).length });
    if (heard && !alibis.length && !this.hunted) {
      this.hunted = true;
      const hunters = [...this.mission.guests.values()].filter((g) => g.role === 'counteragent').map((g) => g.id);
      this.send('hunted', { hunters });
      this.push('hunted', { message: 'They know who your partner is and are closing in. Mark the target now, or lose.' });
    }
  }

  private alibis() {
    return [...this.mission.guests.values()].filter((g) => g.role !== 'counteragent' && (this.missed[g.id] ?? 0) < STRIKES).map((g) => g.id);
  }

  // ---------- The player ----------

  async fetch(request: Request): Promise<Response> {
    const key = new URL(request.url).searchParams.get('key');
    if (!key || key !== this.playerKey) return new Response('No such game.', { status: 404 });
    const [client, server] = Object.values(new WebSocketPair());
    server.accept();
    this.player?.close(1000, 'Opened somewhere else');
    this.player = server;
    server.addEventListener('message', (m) => this.fromPlayer(JSON.parse(String(m.data))));
    server.addEventListener('close', () => {
      if (this.player === server) this.player = null;
    });
    this.send('hello', {
      t: this.now(), started: !!this.startedAt, over: this.over, agent: this.agentSeen, brief: this.mission.brief, known: this.known,
      alibis: this.alibis().length, missed: this.missed, marksLeft: this.marksLeft, note: this.note, incoming: this.pending && { loud: this.pending.text.length > WHISPER },
      guests: [...this.mission.guests.values()].map(({ id, look, stops }) => ({ id, look, stops })),
    });
    return new Response(null, { status: 101, webSocket: client });
  }

  private fromPlayer(m: Record<string, any>) {
    if (m.type === 'start' && !this.startedAt) {
      this.startedAt = Date.now();
      this.where = Object.fromEntries([...this.mission.guests.values()].map((g) => [g.id, g.stops[0].room]));
      this.push('brief', { text: this.mission.brief, target: this.mission.targetNick, guests: this.mission.guests.size });
      const copied = this.mission.guests.get(this.mission.openingPhone)!;
      this.push('phone', { how: 'copied before the party', guest: 'unknown', name: copied.name, job: copied.job, ...openPhone(this.mission, copied.id, false) });
      this.push('room', { room: ROOMS[this.room].name, guests: this.crowd() });
      setTimeout(() => this.end(false, 'The target left the party.'), DURATION * 1000);
      this.send('started');
      return;
    }
    if (!this.startedAt || this.over) return;
    if (m.where) {
      this.where = m.where;
      if (m.room !== this.room) {
        this.room = m.room;
        this.push('room', { room: ROOMS[this.room].name, guests: this.crowd(), ...(HIDEOUTS.includes(this.room) ? { note: 'They can read your case board here.' } : {}) });
      }
    }
    const guest = this.mission.guests.get(m.id);
    if (m.type === 'watch' && guest) {
      this.push('sighting', { guest: guest.id, looks: describe(guest.look), room: ROOMS[this.room].name, standingWith: m.standingWith, ...(this.known[guest.id] ?? {}) });
      this.askedAt = Date.now();
    }
    if (m.type === 'signal' && SIGNALS.includes(m.value)) {
      this.push('signal', { value: m.value });
      this.askedAt = Date.now();
    }
    if (m.type === 'listen' && this.pending) {
      const { text } = this.pending;
      this.pending = null;
      this.stats.messages++;
      this.send('message', { text, time: partyTime(this.now()) });
      this.push('heard', { text });
      this.ping('listening to you', text.length > WHISPER ? 'near' : 'room');
    }
    if (m.type === 'tag' && guest && !this.known[guest.id]) {
      this.stats.tags++;
      if (guest.role === 'counteragent') {
        this.known[guest.id] = { burned: true };
        this.send('known', { id: guest.id, burned: true, how: 'tagged' });
        this.push('burned', { guest: guest.id, looks: describe(guest.look), message: 'This guest is a counteragent. The phone was a trap.' });
      } else {
        this.known[guest.id] = { name: guest.name };
        this.send('known', { id: guest.id, name: guest.name, how: 'tagged' });
        this.openedPhone(guest.id, 'tagged');
      }
      this.ping('a tag', 'near');
    }
    if (m.type === 'mark' && guest) {
      if (guest.role === 'target') return this.end(true, 'You marked the target.');
      this.marksLeft--;
      if (!this.marksLeft) return this.end(false, 'You marked the wrong guest twice.');
      this.send('wrongMark', { id: guest.id, marksLeft: this.marksLeft });
      this.push('mark', { guest: guest.id, correct: false, marksLeft: this.marksLeft });
      this.ping('marking the wrong guest', 'all');
    }
    if (m.type === 'caught' && this.hunted) this.end(false, 'A counteragent marked you.');
  }

  private crowd() {
    return Object.values(this.where).filter((r) => r === this.room).length;
  }

  private end(win: boolean, reason: string) {
    if (this.over) return;
    this.over = true;
    const target = [...this.mission.guests.values()].find((g) => g.role === 'target')!;
    const report = {
      win, reason, target: { guest: target.id, name: target.name, nick: target.nick, looks: describe(target.look) }, story: this.mission.story,
      stats: {
        ...this.stats, length: Math.round(this.now()),
        agentReplySeconds: this.replies.length ? Math.round(this.replies.reduce((a, b) => a + b, 0) / this.replies.length) : null,
      },
    };
    this.send('end', report);
    this.push('end', report);
  }
}

const secret = (length: number) => {
  const letters = 'abcdefghjkmnpqrstuvwxyz23456789';
  return Array.from(crypto.getRandomValues(new Uint8Array(length)), (b) => letters[b % letters.length]).join('');
};

const games = () => exports.Game as unknown as DurableObjectNamespace<Game>;

export default {
  async fetch(request): Promise<Response> {
    const url = new URL(request.url);
    const [, area, id, action] = url.pathname.split('/');

    if (area === 'new' && request.method === 'POST') {
      const [code, playerKey, agentKey] = [secret(6), secret(12), secret(12)];
      await games().getByName(code).create(playerKey, agentKey);
      return Response.json({ player: `${code}-${playerKey}`, agent: `${code}-${agentKey}` });
    }
    const [code, key] = (id ?? '').split('-');
    if (!code || !key) return new Response('Not found.', { status: 404 });
    const game = games().getByName(code);

    if (area === 'play') {
      if (request.headers.get('Upgrade') !== 'websocket') return new Response('Expected a WebSocket.', { status: 426 });
      return game.fetch(new Request(`${url.origin}/?key=${key}`, request));
    }
    if (area === 'a') {
      if (!action) return new Response(rules(`${url.origin}/a/${id}`), { headers: { 'content-type': 'text/markdown; charset=utf-8' } });
      if (action === 'events') {
        const { status, body } = await game.readEvents(key, Math.max(0, Number(url.searchParams.get('after')) || 0));
        return Response.json(body, { status });
      }
      if (action === 'act' && request.method === 'POST') {
        const { status, body } = await game.act(key, await request.text());
        return Response.json(body, { status });
      }
    }
    return new Response('Not found.', { status: 404 });
  },
} satisfies ExportedHandler;
