import { Game, createI18n, createRng, drawButton, hit, roundRect, text, type Scene } from '@magic-games/game-engine';
import { LANES, SONGS, freq, newRun, step, tapLane, type Run } from './logic';

const W = 600, H = 1000, HIT_Y = 800, PX = 170, LW = W / LANES;
const t = createI18n({
  en: { pick: 'Pick a tune', start: 'START', tiles: '{n} tiles', lap: 'Encore! Faster!', over: 'Game over', songs: 'Songs', retry: 'Play again', help: 'Tap the dark tiles in order. Never tap the white!' },
  vi: { pick: 'Chọn bài nhạc', start: 'BẮT ĐẦU', tiles: '{n} phím', lap: 'Thêm lượt nữa! Nhanh hơn!', over: 'Kết thúc', songs: 'Bài hát', retry: 'Chơi lại', help: 'Chạm lần lượt các phím đen. Đừng chạm vào ô trắng!' },
});

new Game({
  id: 'melody-tiles', title: 'Melody Tiles', width: W, height: H,
  capabilities: { gamepad: false, keyboard: true },
  createScene(game): Scene {
    const rng = createRng(Date.now() >>> 0);
    let run: Run | null = null, songIx = 0, flash = 0, banner: { s: string; t: number } | null = null, endT = 0, reported = false;
    const songBtns = SONGS.map((s, i) => ({ x: 70, y: 230 + i * 100, w: 460, h: 80, label: s.title }));
    const retryBtn = { x: 150, y: 560, w: 300, h: 70, label: t('retry') };
    const songsBtn = { x: 150, y: 650, w: 300, h: 62, label: t('songs') };
    const bestOf = (i: number) => game.getData<number>(`song_${SONGS[i]!.id}`) ?? 0;
    const start = (i: number) => { songIx = i; run = newRun(SONGS[i]!, rng); endT = 0; reported = false; banner = null; };
    const press = (lane: number) => {
      if (!run || run.over) return;
      const wasStarted = run.started;
      const ok = tapLane(run, lane, rng);
      if (!wasStarted && run.started) game.sdk.gameStart();
      if (!ok && !run.over) return;
      for (const e of run.events) {
        if (e.startsWith('hit:')) game.sound.tone(freq(e.slice(4)), 260, 'triangle', 0.12);
        else if (e === 'lap') { banner = { s: t('lap'), t: 1.5 }; }
        else if (e === 'wrong') { flash = 1; game.sound.tone(110, 300, 'sawtooth', 0.08); }
      }
      run.events = [];
    };
    return {
      onPointer(p) {
        if (p.kind === 'up' && !run) { songBtns.forEach((b, i) => { if (hit(b, p.x, p.y)) start(i); }); return; }
        if (!run) return;
        if (run.over) { if (p.kind === 'up' && endT > 0.6) { if (hit(retryBtn, p.x, p.y)) start(songIx); else if (hit(songsBtn, p.x, p.y)) run = null; } return; }
        if (p.kind === 'down') press(Math.max(0, Math.min(LANES - 1, Math.floor(p.x / LW))));
      },
      onKey(k) { const m: Record<string, number> = { KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3, Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3 }; if (m[k] !== undefined) press(m[k]!); },
      update(dt) {
        dt = Math.min(dt, 0.05);
        if (banner && (banner.t -= dt) <= 0) banner = null;
        flash = Math.max(0, flash - dt * 2);
        if (!run) return;
        step(run, dt);
        for (const e of run.events) if (e === 'miss') { flash = 1; game.sound.tone(110, 300, 'sawtooth', 0.08); }
        run.events = [];
        if (run.over) {
          endT += dt;
          if (!reported) {
            reported = true;
            game.recordScore(run.score); game.sdk.gameOver(run.score);
            if (run.score > bestOf(songIx)) game.setData(`song_${SONGS[songIx]!.id}`, run.score);
          }
        }
      },
      render(ctx) {
        ctx.fillStyle = '#F8FAFC'; ctx.fillRect(0, 0, W, H);
        if (!run) {
          ctx.fillStyle = '#0F172A'; ctx.fillRect(0, 0, W, H);
          text(ctx, 'Melody Tiles', W / 2, 130, 52, '#F8FAFC', 'center', 800);
          text(ctx, t('pick'), W / 2, 186, 22, '#94A3B8', 'center', 600);
          songBtns.forEach((b, i) => { drawButton(ctx, b, ['#7C3AED', '#2563EB', '#0891B2', '#059669', '#D97706', '#DB2777'][i]); const bs = bestOf(i); if (bs) text(ctx, `${t('best')}: ${bs}`, b.x + b.w - 14, b.y + b.h - 10, 14, 'rgba(255,255,255,0.8)', 'right', 600); });
          text(ctx, t('help'), W / 2, 880, 16, '#CBD5E1', 'center', 600);
          return;
        }
        // Lanes
        ctx.strokeStyle = '#E2E8F0'; ctx.lineWidth = 2;
        for (let l = 1; l < LANES; l++) { ctx.beginPath(); ctx.moveTo(l * LW, 0); ctx.lineTo(l * LW, H); ctx.stroke(); }
        // Tiles
        for (let k = Math.max(0, run.next - 4); k < run.tiles.length; k++) {
          const tl = run.tiles[k]!;
          const bottom = HIT_Y - (tl.beat - run.pos) * PX + PX * 0.5, h = Math.max(1, tl.len) * PX - 4;
          if (bottom < -10) break;
          if (bottom - h > H) continue;
          const missed = run.over && k === run.next && run.missLane === tl.lane;
          ctx.fillStyle = tl.hit ? 'rgba(148,163,184,0.35)' : missed ? '#DC2626' : '#0F172A';
          roundRect(ctx, tl.lane * LW + 3, bottom - h, LW - 6, h, 8); ctx.fill();
          if (!tl.hit && k === 0 && !run.started) text(ctx, t('start'), tl.lane * LW + LW / 2, bottom - h / 2 + 8, 22, '#F8FAFC', 'center', 800);
        }
        if (run.over && run.missLane >= 0 && run.tiles[run.next]?.lane !== run.missLane) { ctx.fillStyle = 'rgba(220,38,38,0.6)'; ctx.fillRect(run.missLane * LW, 0, LW, H); }
        // Hit zone
        ctx.fillStyle = 'rgba(56,189,248,0.10)'; ctx.fillRect(0, HIT_Y - PX * 0.5, W, PX);
        // Score
        text(ctx, String(run.score), W / 2, 80, 56, '#DC2626', 'center', 900);
        if (banner) text(ctx, banner.s, W / 2, 140, 24, '#7C3AED', 'center', 800);
        if (flash > 0) { ctx.fillStyle = `rgba(220,38,38,${flash * 0.25})`; ctx.fillRect(0, 0, W, H); }
        if (run.over && endT > 0.4) {
          ctx.fillStyle = 'rgba(15,23,42,0.8)'; ctx.fillRect(0, 0, W, H);
          text(ctx, t('over'), W / 2, 360, 44, '#F8FAFC', 'center', 800);
          text(ctx, t('tiles', { n: run.score }), W / 2, 420, 30, '#FDE68A', 'center', 800);
          text(ctx, `${SONGS[songIx]!.title} · ${t('best')}: ${bestOf(songIx)}`, W / 2, 470, 18, '#CBD5E1', 'center', 600);
          drawButton(ctx, retryBtn, '#7C3AED'); drawButton(ctx, songsBtn, '#334155');
        }
      },
    };
  },
});
