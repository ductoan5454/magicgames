// Online version: sign in, then play in a shared world. The page itself holds no secrets; the server decides everything.
import { launch } from './game';
import { Net, type Line } from './net';

const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const form = $<HTMLFormElement>('enter'), msg = $('msg'), name = $<HTMLInputElement>('name'), pass = $<HTMLInputElement>('pass'), invite = $<HTMLInputElement>('invite'), go = $<HTMLButtonElement>('go'), swap = $<HTMLButtonElement>('swap');
const chat = $<HTMLFormElement>('chat'), say = $<HTMLInputElement>('say'), to = $<HTMLButtonElement>('to'), log = $('log');
const WHY = { auth: 'Phiên đăng nhập đã hết hạn. Đăng nhập lại nhé', version: 'Game vừa cập nhật. Tải lại trang để chơi tiếp', full: 'Máy chủ đang đầy, thử lại sau ít phút', other: 'Nhân vật vừa vào game ở nơi khác', closing: 'Máy chủ đang khởi động lại', slow: 'Mạng quá chậm', flood: 'Kết nối bị ngắt vì gửi quá nhiều', gone: 'Không nối lại được với máy chủ' } as const;
let fresh = false, party = false, net: Net | null = null, started = false;

const mode = (): void => { invite.parentElement!.hidden = $('jobs').hidden = !fresh; invite.required = fresh; pass.autocomplete = fresh ? 'new-password' : 'current-password'; go.textContent = fresh ? 'Tạo nhân vật' : 'Vào game'; swap.textContent = fresh ? 'Đã có nhân vật? Đăng nhập' : 'Chưa có nhân vật? Tạo bằng mã mời'; };
swap.onclick = () => { fresh = !fresh; msg.textContent = ''; mode(); }; mode();
const store = { get: () => { try { return sessionStorage.getItem('trobac.pass'); } catch { return null; } }, set: (v: string | null) => { try { if (v) sessionStorage.setItem('trobac.pass', v); else sessionStorage.removeItem('trobac.pass'); } catch { /* private mode */ } } };

function play(token: string): void {
  msg.textContent = 'Đang vào…'; go.disabled = true;
  net = new Net(`${location.origin.replace(/^http/, 'ws')}/ws`, token);
  net.onLine = line;
  net.onWelcome = () => { if (started) return; started = true; store.set(token); form.hidden = true; $('box').hidden = false; const game = launch(net!); if (location.hash === '#test') Object.assign(globalThis, { net, tbg: game }); };
  // Focus after this key press has ended, or the same Enter would send an empty message.
  net.openChat = () => { chat.hidden = false; setTimeout(() => say.focus()); };
  net.onEnd = (why) => {
    store.set(null);
    if (!started) { msg.textContent = WHY[why]; go.disabled = false; return; }
    // The game is on screen: say why it stopped and offer the way back.
    $('end').hidden = false; $('why').textContent = WHY[why]; $<HTMLButtonElement>('again').onclick = () => { if (why !== 'auth' && why !== 'version') store.set(token); location.reload(); };
  };
}
form.onsubmit = async (e) => {
  e.preventDefault(); msg.textContent = 'Chờ một chút…'; go.disabled = true;
  try {
    const r = await fetch(fresh ? '/api/register' : '/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: name.value, password: pass.value, ...(fresh ? { invite: invite.value, job: new FormData(form).get('job') } : {}) }) }), b = await r.json() as { token?: string; error?: string };
    if (b.token) { pass.value = ''; play(b.token); return; }
    msg.textContent = b.error ?? 'Có lỗi, thử lại nhé';
  } catch { msg.textContent = 'Không nối được với máy chủ'; }
  go.disabled = false;
};

function line(l: Line): void {
  const p = document.createElement('p'); p.className = l.to; if (l.from) { const b = document.createElement('b'); b.textContent = `${l.to === 'party' ? '[Tổ đội] ' : ''}${l.from}: `; p.append(b); }
  p.append(l.s); log.append(p); while (log.childElementCount > 30) log.firstElementChild!.remove(); log.scrollTop = log.scrollHeight; setTimeout(() => p.classList.add('old'), 12_000);
}
to.onclick = () => { party = !party; to.textContent = party ? 'Tổ đội' : 'Kênh'; say.focus(); };
chat.onsubmit = (e) => { e.preventDefault(); const s = say.value.trim(); if (s) net?.chat(s, party ? 'party' : 'all'); say.value = ''; chat.hidden = true; say.blur(); };
for (const t of ['keydown', 'keyup'] as const) chat.addEventListener(t, (e) => { e.stopPropagation(); if (t === 'keydown' && e.key === 'Escape') { chat.hidden = true; say.blur(); } });
say.onblur = () => setTimeout(() => { if (!chat.contains(document.activeElement)) chat.hidden = true; }, 150);

const kept = store.get(); if (kept) play(kept);
