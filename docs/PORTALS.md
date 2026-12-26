# Publishing our games on other portals

Only first-party games that are not `held` may be submitted. Imported open-source games stay on our site. Requirements below were read on 2026-12-25; check the portal's page again before a submission.

| | CrazyGames | GameDistribution | Poki |
|---|---|---|---|
| Exclusive | no | no | prefers a 5-year web exclusive; otherwise a one-time fee |
| Link to our site in the game | not allowed when it leads to a playable web version | not allowed | external requests blocked |
| Ads | only through their SDK, off in Basic Launch | their SDK, pre-roll and mid-roll required | their SDK |
| Limits | one game in review until 3 were reviewed and 30% accepted; 14-day wait after 3 rejections in a row | game id needed before the final build | under 8 MB at first load |
| Audience | 13+, games for small children can be refused | age groups must be chosen | – |

Sources: [CrazyGames requirements](https://docs.crazygames.com/requirements/intro/), [CrazyGames FAQ](https://docs.crazygames.com/faq/), [GameDistribution guidelines](https://static.gamedistribution.com/developer/developers-guidelines.html), [Poki deals](https://sdk.poki.com/deals).

**Poki:** a web-exclusive game would have to leave our own site, so nothing is submitted there without the owner's decision for that game.

## Building
```
node scripts/build-portal.mjs crazygames <out> dragon-bay-drift
node scripts/build-portal.mjs gamedistribution <out> dragon-bay-drift=<32-character game id>
```
CrazyGames takes no ZIP: drop `index.html` and `game.js` from `<out>/<slug>/` into its upload box, and add covers and videos in the later Details step. Choose "Data Module from the CrazyGames SDK" for progress save. The build swaps `@magic-games/game-sdk` for `packages/game-sdk/src/portals/<portal>.ts`; the games do not change. It

- waits for the portal's SDK for at most 5 seconds and starts without it when it is blocked;
- reports loading, start and stop of play, and follows CrazyGames' mute setting;
- shows an ad only when the player starts the next round (GameDistribution: also the first), with the game paused, muted and covered;
- keeps progress in the CrazyGames account when the Data Module is chosen in the submission, else in the browser;
- refuses `held` games and removes our site's name from the kart tracks.
