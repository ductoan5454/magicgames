# Online RPG: Tro Bạc

Closed test only. Do not open it to the public before the G1 licence question is settled (see the plan document).

## Parts
| Part | Where |
|---|---|
| Rules, protocol, browser mirror | `packages/tro-bac` |
| Server | `apps/realtime` |
| Browser game (solo `main.ts`, online `online.ts`) | `games/originals/prototypes/tro-bac` |
| Setup | `infrastructure/realtime` |

## Content
Three classes (`JOBS` in `rules.ts`): Kiếm Lửa (sword), Cung Than (bow), Giữ Đèn (lantern, heals nearby heroes). Seven areas after the camp, eleven kinds of monster, two of them bosses: Vua Tro Orsel ends the first half, Mẹ Sao Lạc the second. A test plays the whole story with each class. The built-in helper needs 11 to 16 minutes; people take longer.

## Run locally
```
pnpm --filter @magic-games/realtime build
cd apps/realtime
DATABASE_URL=postgres://… REALTIME_TOKEN_SECRET=$(openssl rand -hex 32) REALTIME_ORIGINS=http://localhost:4200 \
REALTIME_INVITE_CODE=… PUBLIC_DIR=dist/public node dist/server.mjs
```
Tests: `pnpm --filter @magic-games/tro-bac --filter @magic-games/realtime test`. Set `REALTIME_TEST_DATABASE_URL` (name must contain "test") to include PostgreSQL.

## Set up the game machine
1. Install Docker and nginx. Open only ports 80, 443 and SSH. Point the game's subdomain at the machine.
2. In `infrastructure/realtime`: `cp .env.example .env`, fill it in, run `./deploy.sh`.
3. Install `nginx.conf.template` as its first line says, then add HTTPS with certbot.
4. Add `backup.sh` to cron, copy the dumps to another machine, and run `./restore.sh --verify <file>` once.

Changing the invitation code: edit `.env`, run `./deploy.sh`. Blocking a player: `UPDATE trobac_accounts SET blocked = true WHERE name_key = '…'` (takes effect at the next sign-in or reconnect after leaving).

### Beside the site, for a small closed test
The owner asked for 50 players online (25 Dec 2026). That fits next to the site: a separate compose project, database and `.env`, published only on `127.0.0.1:4200`, held back by the limits in the last line of `.env.example`. The site's own files and `.env` are not touched. nginx gets one new file, `nginx.cloudflare.conf.template`, in place of step 3. Step 1 above is then only the DNS record, and `.env` never goes in the repository. Move the game to its own machine before raising the cap.

The site's home page shows a banner for the game when `ONLINE_RPG_URL` is set in the site's `.env` (web container). Its picture, `apps/web/public/promo/tro-bac.webp`, was rendered from the game's own models. Live since 25 Dec 2026. Build outside the working hours of other services on that machine: the first build kept one of them from answering for a minute.

## Load test
`node apps/realtime/build.mjs --load`, then run `dist/load.mjs` against a throwaway server and database (it creates accounts; needs `TRUST_PROXY=true`).

Measured 25 Dec 2026 on a 4-core cloud machine, server, database and 300 simulated players together, for 40 s:
300 of 300 joined, 10 channels, 52% of one core, 150 MB memory, no late steps, answers 0.6 ms median and 18 ms p99, 10 KB/s per player (25 Mbit/s upload in all). Network distance was zero; measure again on the real machine.
Measured again the same day with all three classes for 30 s: 47% of one core, 163 MB, 10 KB/s per player, no late steps. These bots only reached the first areas.

50 players in one channel, 40 s: 15% of one core, 128 MB, 16 KB/s per player (6.6 Mbit/s upload), no late steps.
The container setup with the 50-player limits (0.5 CPU, 384 MB each) behind nginx, all from one address: 50 joined, 2 turned away as full, 35% of one core at the peak sample, 89 MB, no late steps.

## Known gaps
- No link to Magic Games accounts yet, no password reset, no word filter, reports or mute.
- Shared progress and parties are lost on restart.
- No guilds or events yet. Changing class means a new character.
