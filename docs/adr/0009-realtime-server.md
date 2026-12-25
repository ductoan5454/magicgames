# 0009 – Realtime server for online RPGs

**Status:** accepted for the closed test (Tro Bạc, phase 2).

**Context.** Tro Bạc needs one world shared by many players, on its own machine, with results no browser can fake. The plan first named Colyseus.

**Decision.**
- A small Node server (`apps/realtime`) on `ws`, not Colyseus. Each player gets only what their hero can see, so Colyseus' automatic state sync would stay unused, while it adds about 29 MB of dependencies and a browser library. `ws` is one dependency and the browser needs none.
- The rules live in `packages/tro-bac` and run in both places: on the server for every result, in the browser only to move the player's own hero at once (the server corrects it).
- 20 steps per second, 10 snapshots per second, only changed rows, JSON.
- One process holds many channels of 30 players. A second process would need a shared list of who plays where (Redis); not built until one process is too small.
- Own accounts with an invitation code for the closed test. Sign-in with the Magic Games account (single-use ticket) comes before any public opening.
- Own PostgreSQL. A character belongs to the latest session: saves from an older session are ignored, so gear cannot be duplicated.

**Consequences.** The shared story (fires, embers) and parties live in memory and start over when the server restarts; characters do not. Protocol changes must raise `PROTOCOL`, which asks open pages to reload.
