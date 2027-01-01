import pg from 'pg';
import { readSave, type HeroSave } from '@magic-games/tro-bac';

export interface Character { hero?: HeroSave; kills: number; wins: number }
export interface Account { id: number; name: string; hash: string }
export interface Store {
  ready(): Promise<void>;
  /** `hero` is the character the account starts with. */
  create(name: string, hash: string, hero?: HeroSave): Promise<Account | null>;
  byName(name: string): Promise<Account | null>;
  /** Takes the character for this session. From then on, saves of any older session are ignored. */
  claim(account: number, session: string): Promise<{ name: string; character: Character } | null>;
  save(account: number, session: string, c: Character): Promise<boolean>;
  ping(): Promise<void>;
  close(): Promise<void>;
}
const fold = (name: string): string => name.normalize('NFC').toLocaleLowerCase('vi');
const read = (kills: unknown, wins: unknown, hero: unknown): Character => ({ hero: readSave(hero), kills: Number(kills) || 0, wins: Number(wins) || 0 });

const SCHEMA = `
CREATE TABLE IF NOT EXISTS trobac_accounts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name text NOT NULL, name_key text NOT NULL UNIQUE, password_hash text NOT NULL,
  blocked boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS trobac_characters (
  account_id bigint PRIMARY KEY REFERENCES trobac_accounts(id) ON DELETE CASCADE,
  hero jsonb, level int NOT NULL DEFAULT 1, kills int NOT NULL DEFAULT 0, wins int NOT NULL DEFAULT 0,
  session text, updated_at timestamptz NOT NULL DEFAULT now()
);`;

export class PgStore implements Store {
  private pool: pg.Pool;
  constructor(url: string) { this.pool = new pg.Pool({ connectionString: url, max: 10, connectionTimeoutMillis: 5000 }); this.pool.on('error', (e) => console.error(JSON.stringify({ level: 'error', msg: 'database connection lost', error: e.message }))); }
  async ready(): Promise<void> { await this.pool.query(`BEGIN; SELECT pg_advisory_xact_lock(727001); ${SCHEMA} COMMIT;`); }
  async create(name: string, hash: string, hero?: HeroSave): Promise<Account | null> {
    const r = await this.pool.query<{ id: string }>('WITH a AS (INSERT INTO trobac_accounts (name, name_key, password_hash) VALUES ($1, $2, $3) ON CONFLICT (name_key) DO NOTHING RETURNING id), c AS (INSERT INTO trobac_characters (account_id, hero) SELECT id, $4 FROM a) SELECT id FROM a', [name, fold(name), hash, hero ? JSON.stringify(hero) : null]);
    return r.rows[0] ? { id: Number(r.rows[0].id), name, hash } : null;
  }
  async byName(name: string): Promise<Account | null> {
    const r = await this.pool.query<{ id: string; name: string; password_hash: string }>('SELECT id, name, password_hash FROM trobac_accounts WHERE name_key = $1 AND NOT blocked', [fold(name)]), a = r.rows[0];
    return a ? { id: Number(a.id), name: a.name, hash: a.password_hash } : null;
  }
  async claim(account: number, session: string): Promise<{ name: string; character: Character } | null> {
    const r = await this.pool.query<{ name: string; hero: unknown; kills: number; wins: number }>('UPDATE trobac_characters c SET session = $2 FROM trobac_accounts a WHERE a.id = c.account_id AND a.id = $1 AND NOT a.blocked RETURNING a.name, c.hero, c.kills, c.wins', [account, session]), a = r.rows[0];
    if (!a) return null;
    const character = read(a.kills, a.wins, a.hero); if (a.hero && !character.hero) throw new Error(`character ${account} cannot be read`);
    return { name: a.name, character };
  }
  async save(account: number, session: string, c: Character): Promise<boolean> {
    const r = await this.pool.query('UPDATE trobac_characters SET hero = $3, level = $4, kills = $5, wins = $6, updated_at = now() WHERE account_id = $1 AND session = $2', [account, session, JSON.stringify(c.hero), c.hero?.lv ?? 1, c.kills, c.wins]);
    return r.rowCount === 1;
  }
  async ping(): Promise<void> { await this.pool.query('SELECT 1'); }
  async close(): Promise<void> { await this.pool.end(); }
}

/** For tests only: forgets everything when the process ends. */
export class MemoryStore implements Store {
  private rows: { a: Account; json: string | null; kills: number; wins: number; session: string }[] = [];
  async ready(): Promise<void> { /* nothing to prepare */ }
  async create(name: string, hash: string, hero?: HeroSave): Promise<Account | null> { if (await this.byName(name)) return null; const a = { id: this.rows.length + 1, name, hash }; this.rows.push({ a, json: hero ? JSON.stringify(hero) : null, kills: 0, wins: 0, session: '' }); return a; }
  async byName(name: string): Promise<Account | null> { return this.rows.find((r) => fold(r.a.name) === fold(name))?.a ?? null; }
  async claim(account: number, session: string): Promise<{ name: string; character: Character } | null> { const r = this.rows[account - 1]; if (!r) return null; r.session = session; return { name: r.a.name, character: read(r.kills, r.wins, r.json && JSON.parse(r.json)) }; }
  async save(account: number, session: string, c: Character): Promise<boolean> { const r = this.rows[account - 1]; if (!r || r.session !== session) return false; Object.assign(r, { json: JSON.stringify(c.hero), kills: c.kills, wins: c.wins }); return true; }
  async ping(): Promise<void> { /* always there */ }
  async close(): Promise<void> { /* nothing to close */ }
}
