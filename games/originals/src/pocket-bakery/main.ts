import { Game, createI18n, drawButton, hit, roundRect, text, type Scene } from '@magic-games/game-engine';
import { HELPERS, UPGRADES, buyHelper, buyUpgrade, fmt, helperCost, newBakery, newShop, offline, perSecond, perTap, starsFor, tap, tick, upgradeVisible, type Bakery } from './logic';

const W = 600, H = 800, LIST_Y = 430, ROW = 74;
const ICONS: Record<string, string> = { apprentice: '🧑‍🍳', mixer: '🥣', oven: '🔥', cafe: '☕', truck: '🚚', factory: '🏭', airship: '🎈', moonbase: '🌙', gloves: '🧤', recipe: '📜', whisk: '🥄', rollingPin: '🪵', stone: '🪨', sign: '🪧', menu: '📋', route: '🗺️', robots: '🤖', fame: '⭐', sails: '⛵', rocket: '🚀' };
const t = createI18n({
  en: {
    perSec: '{n} per second', helpers: 'Helpers', upgrades: 'Upgrades', owned: 'owned {n}', away: 'While you were away the shop baked {n} cookies!', collect: 'Collect',
    newShop: 'Open a new shop', starsNow: '+{n} ★ (+{p}% forever)', needMore: 'Bake {n} in total for your first ★', tapHere: 'Tap to bake!', none: 'Buy helpers to unlock upgrades',
    apprentice: 'Apprentice', mixer: 'Stand mixer', oven: 'Brick oven', cafe: 'Corner café', truck: 'Cookie truck', factory: 'Factory', airship: 'Sky bakery', moonbase: 'Moon bakery',
    gloves: 'Oven gloves: taps x2', recipe: 'Family recipe: apprentices x3', whisk: 'Golden whisk: mixers x3', rollingPin: 'Magic rolling pin: taps x3', stone: 'Baking stone: ovens x3', sign: 'Neon sign: everything x1.5', menu: 'Seasonal menu: cafés x3', route: 'Delivery map: trucks x3', robots: 'Robot arms: factories x3', fame: 'Famous brand: everything x2', sails: 'Bigger sails: sky bakeries x3', rocket: 'Faster rockets: moon bakeries x3',
  },
  vi: {
    perSec: '{n} mỗi giây', helpers: 'Người giúp', upgrades: 'Nâng cấp', owned: 'có {n}', away: 'Trong lúc bạn vắng mặt, tiệm đã nướng được {n} bánh!', collect: 'Nhận bánh',
    newShop: 'Mở tiệm mới', starsNow: '+{n} ★ (+{p}% vĩnh viễn)', needMore: 'Nướng tổng cộng {n} bánh để có ★ đầu tiên', tapHere: 'Chạm để nướng bánh!', none: 'Mua người giúp để mở khóa nâng cấp',
    apprentice: 'Thợ học việc', mixer: 'Máy trộn bột', oven: 'Lò gạch', cafe: 'Quán cà phê', truck: 'Xe bánh lưu động', factory: 'Nhà máy', airship: 'Tiệm trên mây', moonbase: 'Tiệm trên mặt trăng',
    gloves: 'Găng tay lò: chạm x2', recipe: 'Công thức gia truyền: thợ học việc x3', whisk: 'Phới vàng: máy trộn x3', rollingPin: 'Cây cán bột thần: chạm x3', stone: 'Đá nướng: lò gạch x3', sign: 'Biển đèn neon: tất cả x1.5', menu: 'Thực đơn theo mùa: quán cà phê x3', route: 'Bản đồ giao hàng: xe bánh x3', robots: 'Cánh tay robot: nhà máy x3', fame: 'Thương hiệu nổi tiếng: tất cả x2', sails: 'Cánh buồm lớn: tiệm trên mây x3', rocket: 'Tên lửa nhanh: tiệm mặt trăng x3',
  },
});

new Game({
  id: 'pocket-bakery', title: 'Pocket Bakery', width: W, height: H,
  capabilities: { gamepad: false, keyboard: false },
  createScene(game): Scene {
    const saved = game.getData<Bakery>('bakery');
    let b: Bakery = saved ? { ...newBakery(), ...saved } : newBakery(0, Date.now());
    let awayGain = saved ? offline(b, Date.now()) : 0;
    let tab: 'helpers' | 'upgrades' = 'helpers', scroll = 0, dragY: number | null = null, dragMoved = 0, squash = 0, saveT = 0, started = false;
    let floaters: Array<{ x: number; y: number; text: string; t: number }> = [];
    const cookie = { x: 300, y: 250, r: 110 };
    const tabH = { x: 30, y: LIST_Y - 52, w: 170, h: 42, label: t('helpers') }, tabU = { x: 210, y: LIST_Y - 52, w: 170, h: 42, label: t('upgrades') };
    const shopBtn = { x: 400, y: LIST_Y - 52, w: 170, h: 42, label: '★' };
    const collectBtn = { x: 200, y: 470, w: 200, h: 56, label: t('collect') };
    const save = () => { b.last = Date.now(); game.setData('bakery', b); game.recordScore(Math.floor(b.stars * 1000 + Math.log10(1 + b.earned) * 100)); };
    const rows = () => tab === 'helpers' ? HELPERS.map((h) => ({ id: h.id, cost: helperCost(b, h), sub: t('owned', { n: b.owned[h.id] ?? 0 }) + ' · +' + fmt(h.rate * (1 + b.stars * 0.1)) + '/s' }))
      : UPGRADES.filter((u) => upgradeVisible(b, u)).map((u) => ({ id: u.id, cost: u.cost, sub: '' }));

    return {
      onPointer(p) {
        if (awayGain > 0) { if (p.kind === 'up' && hit(collectBtn, p.x, p.y)) awayGain = 0; return; }
        if (p.kind === 'down') { dragY = p.y; dragMoved = 0; }
        if (p.kind === 'move' && dragY !== null && p.y > LIST_Y) { scroll = Math.max(0, Math.min(Math.max(0, rows().length * ROW - (H - LIST_Y)), scroll - (p.y - dragY))); dragMoved += Math.abs(p.y - dragY); dragY = p.y; }
        if (p.kind === 'release') dragY = null;
        if (p.kind === 'down' && Math.hypot(p.x - cookie.x, p.y - cookie.y) < cookie.r) {
          if (!started) { started = true; game.sdk.gameStart(); }
          const n = tap(b); squash = 0.12;
          floaters.push({ x: p.x + (Math.random() - 0.5) * 30, y: p.y - 20, text: '+' + fmt(n), t: 0.9 });
          game.sound.tone(500 + Math.random() * 200, 30, 'triangle', 0.04);
          return;
        }
        if (p.kind !== 'up' || dragMoved > 10) return;
        if (hit(tabH, p.x, p.y)) { tab = 'helpers'; scroll = 0; return; }
        if (hit(tabU, p.x, p.y)) { tab = 'upgrades'; scroll = 0; return; }
        if (hit(shopBtn, p.x, p.y)) { const n = newShop(b, Date.now()); if (n) { b = n; save(); game.sound.chord([523, 659, 784, 1047], 300); } return; }
        if (p.y > LIST_Y) {
          const i = Math.floor((p.y - LIST_Y + scroll) / ROW), r = rows()[i];
          if (!r) return;
          const ok = tab === 'helpers' ? buyHelper(b, r.id) : buyUpgrade(b, r.id);
          if (ok) { game.sound.tone(880, 60, 'sine', 0.06, 1200); save(); } else game.sound.tone(160, 50, 'square', 0.03);
        }
      },
      update(dt) {
        tick(b, dt);
        squash = Math.max(0, squash - dt);
        for (const f of floaters) { f.t -= dt; f.y -= 60 * dt; }
        floaters = floaters.filter((f) => f.t > 0);
        if ((saveT += dt) > 5) { saveT = 0; save(); }
      },
      render(ctx) {
        const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#FFF1E6'); g.addColorStop(1, '#FDE2CF'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        text(ctx, fmt(b.cookies), W / 2, 48, 40, '#7C2D12', 'center', 900);
        text(ctx, t('perSec', { n: fmt(perSecond(b)) }), W / 2, 86, 16, '#9A3412', 'center', 700);
        if (b.stars) text(ctx, `★ ${b.stars}`, W - 24, 40, 18, '#CA8A04', 'right', 900);
        // The big cookie.
        const s = 1 - squash * 0.6;
        ctx.save(); ctx.translate(cookie.x, cookie.y); ctx.scale(s, s);
        ctx.fillStyle = 'rgba(0,0,0,0.12)'; ctx.beginPath(); ctx.ellipse(0, cookie.r + 6, cookie.r * 0.8, 14, 0, 0, Math.PI * 2); ctx.fill();
        const cg = ctx.createRadialGradient(-30, -30, 10, 0, 0, cookie.r); cg.addColorStop(0, '#FBBF24'); cg.addColorStop(1, '#B45309');
        ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(0, 0, cookie.r, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#451A03'; for (const [x, y, r] of [[-40, -30, 12], [30, -45, 10], [45, 20, 13], [-20, 40, 11], [-55, 15, 8], [10, 5, 9], [60, -10, 7]] as const) { ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill(); }
        ctx.restore();
        if (!started && b.earned < 20) text(ctx, t('tapHere'), W / 2, 385, 16, '#9A3412', 'center', 700);
        for (const f of floaters) { ctx.globalAlpha = Math.min(1, f.t * 2); text(ctx, f.text, f.x, f.y, 20, '#7C2D12', 'center', 900); } ctx.globalAlpha = 1;
        // Shop.
        drawButton(ctx, tabH, tab === 'helpers' ? '#EA580C' : '#FDBA74');
        drawButton(ctx, tabU, tab === 'upgrades' ? '#EA580C' : '#FDBA74');
        const st = starsFor(b.earned);
        shopBtn.label = st > 0 ? `${t('newShop')}` : '★ ?';
        drawButton(ctx, shopBtn, st > 0 ? '#CA8A04' : '#D6D3D1');
        text(ctx, st > 0 ? t('starsNow', { n: st, p: st * 10 }) : t('needMore', { n: fmt(1_000_000) }), W - 30, LIST_Y - 64, 12, '#9A3412', 'right', 700);
        ctx.save(); ctx.beginPath(); ctx.rect(0, LIST_Y, W, H - LIST_Y); ctx.clip();
        const list = rows();
        if (!list.length) text(ctx, t('none'), W / 2, LIST_Y + 40, 15, '#9A3412', 'center', 600);
        list.forEach((r, i) => {
          const y = LIST_Y + i * ROW - scroll; if (y < LIST_Y - ROW || y > H) return;
          const can = b.cookies >= r.cost;
          ctx.fillStyle = can ? '#FFFFFF' : 'rgba(255,255,255,0.5)'; roundRect(ctx, 24, y + 6, W - 48, ROW - 10, 14); ctx.fill();
          text(ctx, ICONS[r.id] ?? '🍪', 60, y + ROW / 2, 30, '#000', 'center', 400);
          text(ctx, t(r.id), 96, y + (r.sub ? 28 : ROW / 2), 17, can ? '#431407' : '#A8A29E', 'left', 800);
          if (r.sub) text(ctx, r.sub, 96, y + 50, 13, '#9A3412', 'left', 600);
          text(ctx, '🍪 ' + fmt(r.cost), W - 40, y + ROW / 2, 16, can ? '#15803D' : '#A8A29E', 'right', 900);
        });
        ctx.restore();
        if (awayGain > 0) {
          ctx.fillStyle = 'rgba(67,20,7,0.75)'; ctx.fillRect(0, 0, W, H);
          ctx.fillStyle = '#FFF7ED'; roundRect(ctx, 60, 280, 480, 280, 20); ctx.fill();
          text(ctx, '🍪', W / 2, 340, 48, '#000');
          const msg = t('away', { n: fmt(awayGain) });
          const words = msg.split(' '); let line = '', y = 400;
          for (const w of words) { if ((line + w).length > 34) { text(ctx, line, W / 2, y, 17, '#7C2D12', 'center', 700); y += 26; line = ''; } line += w + ' '; }
          text(ctx, line, W / 2, y, 17, '#7C2D12', 'center', 700);
          drawButton(ctx, collectBtn, '#EA580C');
        }
      },
    };
  },
});
