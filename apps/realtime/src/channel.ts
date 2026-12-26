import { addHero, best, cleanChat, equip, forge, newWorld, packHero, PARTY_MAX, sell, sellJunk, Sender, sheet, spend, step, TICK, Wishes, type ClientMsg, type Ev, type Hero, type ServerMsg, type State } from '@magic-games/tro-bac';
import type { Character } from './store';

/** What the channel needs from a connection; the socket itself stays outside. */
export interface Wire { send(m: ServerMsg): void; /** Bytes still waiting to leave. */ waiting(): number }
export interface Player { account: number; session: string; h: Hero; wire: Wire | null; sender: Sender; wishes: Wishes; events: Ev[]; talk: number; asked: Map<number, number>; gone: number; saved: number }
/** How long a hero stays in the world after the connection drops, so a short outage costs nothing. */
export const LINGER = 20;

/** One copy of the world with its players. */
export class Channel {
  readonly s: State; readonly players = new Set<Player>(); empty = 0; busy = 0;
  private ticks = 0; private parties = new Map<number, string>();
  constructor(readonly id: number, rnd: () => number = Math.random) { this.s = newWorld(rnd, undefined, true); }

  join(account: number, session: string, name: string, c: Character, wire: Wire): Player {
    const h = addHero(this.s, c.hero, { name, kills: c.kills, wins: c.wins, x: (Math.random() - 0.5) * 7, z: 3 + Math.random() * 3, safe: 2.5 });
    const p: Player = { account, session, h, wire, sender: new Sender(h), wishes: new Wishes(), events: [], talk: 3, asked: new Map(), gone: 0, saved: this.s.time };
    this.players.add(p); this.tell(`${name} đã vào kênh`, p); return p;
  }
  /** The same player comes back on a new connection. */
  resume(p: Player, wire: Wire): void { p.wire = wire; p.gone = 0; p.sender = new Sender(p.h); p.wishes = new Wishes(); p.events = []; this.parties.clear(); }
  drop(p: Player): void { p.wire = null; p.gone = LINGER; p.wishes.stop(); }
  remove(p: Player): void { this.players.delete(p); this.s.heroes = this.s.heroes.filter((h) => h !== p.h); this.s.drops = this.s.drops.filter((d) => d.owner !== p.h.id); this.leave(p); this.tell(`${p.h.name} đã rời kênh`); }
  tell(text: string, but?: Player): void { for (const p of this.players) if (p !== but) p.wire?.send({ t: 'chat', to: 'sys', from: '', id: 0, s: text }); }
  private mates(p: Player): Player[] { return p.h.party ? [...this.players].filter((o) => o.h.party === p.h.party) : [p]; }
  private leave(p: Player): void {
    const rest = this.mates(p).filter((o) => o !== p), had = p.h.party; p.h.party = 0; if (!had) return;
    p.wire?.send({ t: 'party', m: [] }); this.parties.delete(had);
    if (rest.length === 1) { rest[0]!.h.party = 0; rest[0]!.wire?.send({ t: 'party', m: [] }); }
  }

  handle(p: Player, m: ClientMsg, now: number): void {
    if (p.wishes.want(m, now)) return;
    const h = p.h, s = this.s, did = (act: 'equip' | 'sell' | 'forge' | 'best' | 'junk' | 'spend', r: number | string, id?: number) => p.wire?.send({ t: 'did', act, r, id });
    switch (m.t) {
      case 'equip': equip(h, m.id); break;
      case 'sell': did('sell', sell(h, m.id), m.id); break;
      case 'best': did('best', best(h)); break;
      case 'junk': did('junk', sellJunk(h)); break;
      case 'spend': spend(h, m.k); break;
      case 'forge': { const i = h.bag.find((o) => o.id === m.id) ?? Object.values(h.gear).find((o) => o.id === m.id); if (i) did('forge', forge(s, h, i), i.id); break; }
      case 'ping': p.wire?.send({ t: 'pong', n: m.n }); break;
      case 'chat': {
        const text = cleanChat(m.s); if (!text) break;
        if (p.talk < 1) { p.wire?.send({ t: 'chat', to: 'sys', from: '', id: 0, s: 'Bạn nhắn nhanh quá, chờ vài giây nhé' }); break; }
        p.talk--; const out: ServerMsg = { t: 'chat', to: m.to, from: h.name, id: h.id, s: text };
        for (const o of m.to === 'party' ? this.mates(p) : this.players) o.wire?.send(out); break;
      }
      case 'party': {
        if (m.k === 'leave') { this.leave(p); break; }
        const o = [...this.players].find((q) => q.h.id === m.id); if (!o || o === p) break;
        const sys = (t: string) => p.wire?.send({ t: 'chat', to: 'sys', from: '', id: 0, s: t });
        if (m.k === 'invite') {
          if (o.h.party && o.h.party === h.party) break;
          if (o.h.party) { sys(`${o.h.name} đang ở tổ đội khác`); break; }
          if (this.mates(p).length >= PARTY_MAX) { sys(`Tổ đội tối đa ${PARTY_MAX} người`); break; }
          if ((o.asked.get(h.id) ?? 0) > now) { sys('Đã mời rồi, chờ trả lời nhé'); break; }
          o.asked.set(h.id, now + 30_000); o.wire?.send({ t: 'invite', id: h.id, name: h.name }); sys(`Đã mời ${o.h.name} vào tổ đội`);
        } else {
          // Accept: only an invitation that was really made and has not run out.
          if ((p.asked.get(o.h.id) ?? 0) < now) { sys('Lời mời đã hết hạn'); break; }
          p.asked.delete(o.h.id); if (this.mates(o).length >= PARTY_MAX) { sys('Tổ đội đã đủ người'); break; }
          this.leave(p); o.h.party ||= s.nextId++; h.party = o.h.party; for (const q of this.mates(p)) q.wire?.send({ t: 'chat', to: 'sys', from: '', id: 0, s: `${h.name} đã vào tổ đội` });
        }
      }
    }
  }

  /** One step of the world. Half of the players get their snapshot in each step, so the work is spread out. */
  tick(now: number): void {
    const s = this.s, by = new Map([...this.players].map((p) => [p.h, p])); this.ticks++;
    s.crowd = Math.max(1, [...this.players].filter((p) => p.wire).length);
    step(s, TICK, (h) => by.get(h)!.wishes.take(h, TICK));
    const events = s.events.splice(0); let i = 0;
    for (const p of this.players) {
      p.talk = Math.min(4, p.talk + TICK / 2); if (!p.wire) { p.gone -= TICK; continue; }
      p.events.push(...events); if (p.events.length > 400) p.events.splice(0, p.events.length - 400);
      if ((this.ticks + i++) % 2 || p.wire.waiting() > 65_536) continue;
      const b = p.sender.bag(); if (b) p.wire.send(b); p.wire.send(p.sender.snap(s, p.events, p.wishes.ack, now - p.wishes.at)); p.events = [];
    }
    if (this.ticks % 10 === 0) this.shareParties();
  }
  private shareParties(): void {
    const all = new Map<number, Player[]>(); for (const p of this.players) if (p.h.party) all.set(p.h.party, [...(all.get(p.h.party) ?? []), p]);
    for (const [id, list] of all) { const m = list.map(({ h }) => ({ id: h.id, name: h.name, lv: h.lv, hp: Math.ceil(h.hp / p100(h)) })), key = JSON.stringify(m); if (this.parties.get(id) === key) continue; this.parties.set(id, key); for (const p of list) p.wire?.send({ t: 'party', m }); }
  }
}

const p100 = (h: Hero): number => sheet(h).hp / 100;
export const character = (h: Hero): Character => ({ hero: packHero(h), kills: h.kills, wins: h.wins });
