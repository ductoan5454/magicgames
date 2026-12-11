# Magic Games SDK (v1.0.0, protocol v1)

Package: `packages/game-sdk`. Engine-agnostic; works standalone (all calls no-op, ads resolve `unavailable`).

```ts
import { MagicGamesSDK } from '@magic-games/game-sdk';
const sdk = new MagicGamesSDK({ gameId: 'my-game' }).init();
sdk.loading(0.5);
sdk.ready({ pause: true, mute: true, restart: true, keyboard: true, touch: true, gamepad: false });
sdk.on('pause', pauseLoop); sdk.on('resume', resumeLoop); sdk.on('restart', restart);
sdk.on('audio', ({ muted, volume }) => audio.set(muted, volume));
sdk.gameStart(); sdk.levelStart(1); sdk.levelComplete(1, 120); sdk.submitScore(480); sdk.gameOver(480);
sdk.unlockAchievement('first_win');
sdk.saveProgress({ level: 3 }); const p = sdk.loadProgress<{ level: number }>();
const ad = await sdk.requestRewardedAd();      // 'completed' | 'skipped' | 'unavailable'
const profile = await sdk.getPlayerProfile();  // { displayName, isGuest } – never tokens or email
sdk.reportError('texture failed');
```

| API | Notes |
|---|---|
| `init()` | starts listening; posts `init` |
| `ready(capabilities)` | **declare only what the game really supports** – the player shows only those controls |
| `gameStart/gamePause/gameResume/gameOver(score?)` | lifecycle; `gameStart` triggers a counted play (dedup 30 min) |
| `levelStart/levelComplete(level, score?)`, `submitScore(score)` | integers 0…1e9; for signed-in players the score from `gameOver(score)` / `submitScore(score)` is posted to the leaderboard (higher is better) |
| `saveProgress/loadProgress` | stored in the **game origin's** localStorage, namespaced `mg:progress:<gameId>` (cloud save = Phase 7) |
| `requestRewardedAd/requestInterstitialAd` | resolves via host; this build has no ad provider → `unavailable` |
| `getPlayerProfile()` | display name + guest flag only |
| `setAudioState`, `on('audio')` | host mute/volume |
| `unlockAchievement(id)` | `[a-z0-9_-]{1,64}`; persisted server-side in Phase 7 |
| `reportError(msg)` | ≤ 500 chars |

## Wire protocol
Envelope `{ protocol: 'magic-games-sdk', v: 1, msg: {...} }`. Game → host targets the `host` query parameter origin only. Both sides validate with `parseGameMessage` / `parseHostMessage` and check `event.origin` and `event.source`. Unknown types are dropped. The host never forwards tokens/cookies to games.

## Embedding contract for game builds
Entry `index.html` served by the game host at `/g/<slug>/<version>/`; the player appends `?host=<site origin>`. Games must not navigate the top window, open popups or use forms (sandbox blocks them). Third-party games without the SDK still run; the player then shows only fullscreen/theater.
