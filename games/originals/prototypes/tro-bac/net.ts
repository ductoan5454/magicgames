import { Mirror, PROTOCOL, stepHero, type Act, type ClientMsg, type Input, type ServerMsg } from '@magic-games/tro-bac';
import type { Link } from './game';

export type Bye = Extract<ServerMsg, { t: 'bye' }>['why'];
export interface Line { to: 'all' | 'party' | 'sys'; from: string; s: string }

/** The connection to the server. It comes back by itself after a drop; the page only hears about it when that is hopeless. */
export class Net implements Link {
  status = ''; people = 1; channel = 0; party: Link['party'] = []; invite: Link['invite'] = null; mirror: Mirror | null = null;
  onDid?: Link['onDid']; onBag?: Link['onBag'];
  onWelcome?: () => void; onLine?: (l: Line) => void; onEnd?: (why: Bye | 'gone') => void; openChat: () => void = () => undefined;
  private ws: WebSocket | null = null; private n = 0; private sentAt = 0; private was = ''; private tries = 0; private over = false; private live = false; ping = 0; got = 0;
  constructor(private readonly url: string, private readonly token: string) { this.connect(); }
  get s(): Mirror['s'] { return this.mirror!.s; }

  private connect(): void {
    const ws = new WebSocket(this.url); this.ws = ws; this.live = false; let why: Bye | null = null;
    ws.onopen = () => this.send({ t: 'hi', token: this.token, v: PROTOCOL, ch: this.channel || undefined });
    ws.onmessage = (e) => { const d = String(e.data); this.got += d.length; const m = JSON.parse(d) as ServerMsg; if (m.t === 'bye') why = m.why; else this.take(m); };
    ws.onclose = () => {
      if (this.over || this.ws !== ws) return; this.live = false;
      if (why === 'auth' || why === 'version' || why === 'full' || why === 'other' || why === 'flood' || ++this.tries > 9) { this.close(); this.onEnd?.(why ?? 'gone'); return; }
      this.status = 'Mất kết nối, đang nối lại…'; setTimeout(() => { if (!this.over) this.connect(); }, Math.min(5000, 400 * 2 ** this.tries) * (0.7 + Math.random() * 0.6));
    };
  }
  close(): void { this.over = true; this.ws?.close(); }
  send(m: ClientMsg): void { if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(m)); }
  act(a: Act): void { this.send(a); }
  askParty(k: 'invite' | 'accept' | 'leave', id = 0): void { this.send({ t: 'party', k, id }); }
  chat(s: string, to: 'all' | 'party'): void { this.send({ t: 'chat', to, s }); }

  private take(m: ServerMsg): void {
    const now = performance.now();
    switch (m.t) {
      case 'hi': {
        this.tries = 0; this.status = ''; this.channel = m.ch; this.people = m.people; this.n = 0; this.was = ''; this.live = true;
        // A fresh copy of the world, but in the same object, because the picture holds on to it.
        const next = new Mirror(m.id, m.name); if (this.mirror) { const s = this.mirror.s; Object.assign(s, next.s); next.adopt(s); } this.mirror = next; this.party = []; this.onWelcome?.(); break;
      }
      case 's': this.mirror?.apply(m, now); break;
      case 'bag': this.mirror?.bag(m.gear, m.bag); this.onBag?.(); break;
      case 'did': this.onDid?.(m.act, m.r); break;
      case 'chat': this.onLine?.(m); break;
      case 'party': this.party = m.m; break;
      case 'invite': this.invite = { id: m.id, name: m.name, until: Date.now() + 28_000 }; break;
      case 'people': this.people = m.n; break;
      case 'pong': this.ping = now - m.n; break;
      case 'bye': break;
    }
  }
  tick(dt: number, i: Input): void {
    const w = this.mirror; if (!w) return;
    const now = performance.now(), s = w.s;
    if (this.live) {
      const key = `${i.mx.toFixed(2)},${i.mz.toFixed(2)},${i.attack ? 1 : 0},${i.target ?? 0}`, busy = key !== '0.00,0.00,0,0';
      if (now - this.sentAt >= 48 && (key !== this.was || (busy && now - this.sentAt > 250) || now - this.sentAt > 5000)) {
        this.was = key; this.sentAt = now; this.n++; w.note(this.n, now); this.send({ t: 'in', q: this.n, x: +i.mx.toFixed(3), z: +i.mz.toFixed(3), a: i.attack ? 1 : 0, g: i.target ?? 0 });
      }
      if (i.skill >= 0) this.send({ t: 'skill', n: i.skill }); if (i.potion) this.send({ t: 'potion' });
      // The own hero answers at once; the server's word arrives later and only nudges him.
      for (let left = Math.min(dt, 0.25), first = true; left > 1e-4; first = false) { const d = Math.min(0.05, left); stepHero(s, s.hero, d, first ? i : { ...i, skill: -1 }); left -= d; }
      w.track(now);
    }
    w.glide(dt);
  }
}
