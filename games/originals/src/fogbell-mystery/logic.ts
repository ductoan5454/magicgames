import { say, type L, type Line } from '../../lib/story';
import { CLUES, DEDUCTION, DRAWER, FLAGS, INTRO, PADLOCK, TESTIMONY, type Clue, type Ending, type Place, type Suspect } from './story';

export interface Save { clues: Clue[]; flags: string[]; place: Place; stage: Record<Suspect, number>; mistakes: number; hearts: number; asked: number; beam: number }
/** What the screen must open after examining something. */
export type Puzzle = 'drawer' | 'padlock';
export const HEARTS = 5;

export class Case {
  clues = new Set<Clue>();
  flags = new Set<string>();
  place: Place = 'lamp';
  stage: Record<Suspect, number> = { tilly: 0, vera: 0, brack: 0, finch: 0 };
  mistakes = 0;
  hearts = HEARTS;
  /** Deduction questions answered. */
  asked = 0;
  /** Mirror puzzles solved. */
  beam = 0;
  constructor(s?: Save) {
    if (!s) return;
    this.clues = new Set(s.clues); this.flags = new Set(s.flags); this.place = s.place; this.stage = { ...s.stage };
    this.mistakes = s.mistakes; this.hearts = s.hearts || HEARTS; this.asked = s.asked; this.beam = s.beam;
  }
  save(): Save { return { clues: [...this.clues], flags: [...this.flags], place: this.place, stage: { ...this.stage }, mistakes: this.mistakes, hearts: this.hearts, asked: this.asked, beam: this.beam }; }

  done(p: Suspect): boolean { return this.stage[p] >= TESTIMONY[p].length; }
  places(): Place[] { return ['lamp', 'inn', ...(this.done('vera') ? ['pier' as const] : []), ...(this.flags.has('open') ? ['boat' as const] : [])]; }
  get canDeduce(): boolean { return this.asked < DEDUCTION.length && (['tilly', 'vera', 'brack', 'finch'] as const).every((p) => this.done(p)) && (['valve', 'log', 'crate', 'receipt'] as const).every((c) => this.clues.has(c)); }
  /** Story time shown on the watch, in minutes after midnight. */
  get minutes(): number { return Math.min(335, 60 + this.clues.size * 15 + (this.stage.tilly + this.stage.vera + this.stage.brack + this.stage.finch) * 15 + this.asked * 6 + (this.flags.has('open') ? 15 : 0)); }

  private find(c: Clue, lines: Line[]): Line[] {
    if (this.clues.has(c)) return [say('', ...(CLUES[c].d as L))];
    this.clues.add(c); this.flags.add(`new:${c}`);
    return [...lines, say('', `Added to the notebook: ${CLUES[c].n[0]}.`, `Đã ghi vào sổ tay: ${CLUES[c].n[1]}.`)];
  }

  examine(id: string): { lines?: Line[]; puzzle?: Puzzle } {
    this.flags.add(`seen:${id}`);
    switch (id) {
      case 'clock': return { lines: this.find('clock', [say('juno', 'Knocked off the wall by someone in a great hurry. It stopped at eleven forty.', 'Có người vội quá va rơi khỏi tường. Kim dừng ở mười một giờ bốn mươi.')]) };
      case 'heart': return { lines: this.find('heart', [say('juno', 'The crystal they call the Heart. The most precious thing on the island.', 'Khối pha lê người ta gọi là Trái Tim. Báu vật quý nhất trên đảo.'), say('juno:shock', 'Wait. Air bubbles? Crystal has no bubbles. This is ordinary glass!', 'Khoan đã. Có bọt khí? Pha lê làm gì có bọt. Đây là thuỷ tinh thường!')]) };
      case 'ink': return { lines: this.find('ink', [say('juno', 'A thumbprint on the brass, in violet ink. Orin writes in pencil.', 'Dấu ngón cái trên khung đồng, bằng mực tím. Ông Orin thì viết bút chì.')]) };
      case 'valve': return { lines: this.find('valve', [say('juno', 'Closed three neat turns, and the wick is trimmed. Whoever did this loved the lamp.', 'Khoá gọn ba vòng, bấc đèn cắt phẳng. Người làm việc này rất yêu ngọn đèn.')]) };
      case 'plaque': return { lines: [say('', '“FOGBELL LIGHT. First lit in the year 1874. May it never lie.”', '“HẢI ĐĂNG FOGBELL. Thắp sáng lần đầu năm 1874. Nguyện không bao giờ nói dối.”')] };
      case 'desk':
        if (this.clues.has('log')) return { lines: this.find('log', []) };
        return { lines: [say('juno', 'A drawer with a four-number lock. There is a note on it: “The year she first shone.”', 'Ngăn kéo có khoá bốn số. Trên đó dán mẩu giấy: “Năm nàng toả sáng lần đầu.”')], puzzle: 'drawer' };
      case 'guest': return { lines: this.find('guest', [say('juno', 'Pencil, pencil… and one signature in violet ink. Dr. Aldous Finch.', 'Bút chì, bút chì… và một chữ ký bằng mực tím. Tiến sĩ Aldous Finch.')]) };
      case 'receipt': return { lines: this.find('receipt', [say('juno', 'Someone burned a paper here, but the corner fell out of the flames.', 'Ai đó đã đốt giấy ở đây, nhưng một góc rơi ra khỏi ngọn lửa.')]) };
      case 'boots': return { lines: this.find('boots', [say('juno', 'Sea boots, still dripping. Red clay on the soles, like the path to the pier.', 'Ủng đi biển, còn nhỏ nước. Đế dính đất đỏ, giống lối ra bến.')]) };
      case 'photo': return { lines: [say('', 'Two boys in a leaky rowing boat, laughing. On the back: “Orin and Brack, the terrors of Fogbell.”', 'Hai cậu bé cười toe trên con thuyền thủng. Mặt sau ghi: “Orin và Brack, nỗi khiếp sợ của đảo Fogbell.”')] };
      case 'tide': return { lines: this.find('tide', [say('juno', 'Low water from eleven until two. The whole harbour was mud.', 'Nước ròng từ mười một giờ đến hai giờ. Cả bến toàn bùn.')]) };
      case 'flags': return { lines: [say('juno', 'Signal flags and their letters: A, B, E, G, L, O. Sailors use them to spell words.', 'Bảng cờ hiệu và chữ cái tương ứng: A, B, E, G, L, O. Thuỷ thủ dùng chúng để ghép chữ.')] };
      case 'crate':
        if (!this.done('brack')) return { lines: [say('brack:angry', 'Hands off! That is private cargo.', 'Bỏ tay ra! Hàng riêng của người ta đấy.')] };
        return { lines: this.find('crate', [say('', 'You lift the lid. Under the straw, something catches the moonlight and breaks it into seven colours.', 'Bạn nhấc nắp thùng. Dưới lớp rơm, có thứ gì bắt ánh trăng rồi toả ra bảy sắc màu.'), say('juno:shock', 'The real Heart! And the seal is violet ink.', 'Trái Tim thật! Và dấu niêm phong là mực tím.')]) };
      case 'door':
        if (this.flags.has('open')) return { lines: [say('juno', 'The boathouse is open now.', 'Nhà thuyền đã mở rồi.')] };
        if (this.asked < DEDUCTION.length) return { lines: [say('juno', 'A heavy padlock with little signal flags on it. Did something knock inside? It could be the waves…', 'Ổ khoá to có mấy lá cờ hiệu nhỏ. Hình như có tiếng gõ bên trong? Hay chỉ là tiếng sóng…')] };
        return { puzzle: 'padlock', lines: [say('juno', 'Four little flags. “The thing you hear in the fog.” The chart on the wall shows which flag is which letter.', 'Bốn lá cờ nhỏ. “Thứ ta nghe thấy trong sương mù.” Bảng trên tường cho biết cờ nào là chữ nào.')] };
      default: return {};
    }
  }
  tryDrawer(code: number[]): Line[] | null {
    if (code.some((n, i) => n !== DRAWER[i])) return null;
    return this.find('log', [say('', 'Click. Inside lies the keeper’s log.', 'Tách. Bên trong là cuốn nhật ký gác đèn.'), say('juno', '“The Heart is false… A dark light is safer than a lying one.” And his keys went missing on Tuesday.', '“Trái Tim là đồ giả… Đèn tắt còn an toàn hơn đèn nói dối.” Và hôm thứ Ba ông ấy bị mất chùm chìa khoá.')]);
  }
  tryPadlock(code: number[]): boolean {
    const ok = code.every((n, i) => FLAGS[n] === PADLOCK[i]);
    if (ok) { this.flags.add('open'); this.place = 'boat'; }
    return ok;
  }

  private miss(lines: Line[]): Line[] {
    this.mistakes++; this.hearts--;
    if (this.hearts > 0) return lines;
    this.hearts = HEARTS;
    return [...lines, say('juno:sad', '(I am guessing now, and people are losing trust in me. Breathe. Read the notebook again, then start afresh.)', '(Mình đang đoán mò, mọi người bắt đầu mất lòng tin. Hít thở nào. Đọc lại sổ tay rồi bắt đầu lại.)')];
  }
  /** Shows a clue against one statement. */
  present(p: Suspect, line: number, clue: Clue): { ok: boolean; lines: Line[] } {
    const st = TESTIMONY[p][this.stage[p]];
    if (!st) return { ok: false, lines: [] };
    if (line === st.at && st.with.includes(clue)) {
      if (p === 'finch' && this.stage.finch === 0 && !(this.clues.has('ink') && this.clues.has('guest') && this.clues.has('keys'))) return { ok: false, lines: [say('finch', 'And how would I get in? That door is always locked. And lots of people own violet ink.', 'Thế tôi vào bằng cách nào? Cửa đó luôn khoá. Mà mực tím thì thiếu gì người dùng.'), say('juno', '(I need three things: the ink on the frame, whose ink it is, and how he got the keys.)', '(Mình cần ba thứ: vết mực trên khung, chủ nhân của mực, và cách ông ta có chìa khoá.)')] };
      if (p === 'finch' && this.stage.finch === 1 && !this.clues.has('receipt')) return { ok: false, lines: [say('finch', 'A crate? Captain Brack carries crates every day. My name is nowhere on it.', 'Thùng hàng à? Ngày nào Thuyền trưởng Brack chẳng chở thùng. Trên đó đâu có tên tôi.'), say('juno', '(I need paper with his name on it. Where would someone at the inn get rid of paper?)', '(Mình cần giấy tờ có tên ông ta. Ở quán trọ thì người ta huỷ giấy ở đâu nhỉ?)')] };
      this.stage[p]++;
      if (p === 'tilly') { this.clues.add('keys'); this.flags.add('new:keys'); }
      return { ok: true, lines: st.win };
    }
    if (st.near && st.near.clue === clue) return { ok: false, lines: st.near.say };
    return { ok: false, lines: this.miss([say(`${p}`, 'What does that have to do with it?', 'Cái đó thì liên quan gì?'), say('juno:sad', '(That does not contradict this statement.)', '(Thứ này không mâu thuẫn với câu đó.)')]) };
  }
  /** Answers the current deduction question. */
  answer(i: number): { ok: boolean; lines: Line[] } {
    const q = DEDUCTION[this.asked]!;
    if (i !== q.right) return { ok: false, lines: this.miss(q.wrong) };
    this.asked++;
    if (this.asked === DEDUCTION.length) this.place = 'pier';
    return { ok: true, lines: q.yes };
  }

  /** Current goal, and the exact next step for the hint button. */
  next(): { goal: L; hint: L; at?: string; place: Place } {
    const need = (c: Clue) => !this.clues.has(c), g = (goal: L, hint: L, place: Place, at?: string) => ({ goal, hint, place, at });
    if (this.flags.has('free')) return g(['Light the lamp before six', 'Thắp đèn trước sáu giờ'], ['Tap the mirrors to turn them.', 'Chạm vào gương để xoay.'], 'boat', 'orin');
    if (this.flags.has('open')) return g(['Talk to Orin', 'Nói chuyện với ông Orin'], ['Orin is in the boathouse.', 'Ông Orin ở trong nhà thuyền.'], 'boat', 'orin');
    if (this.asked >= DEDUCTION.length) return g(['Open the boathouse', 'Mở nhà thuyền'], ['What rings in the fog? A BELL. Match the flags with the chart.', 'Thứ gì vang lên trong sương? Cái chuông: BELL. So cờ với bảng trên tường.'], 'pier', 'door');
    const lampGoal: L = ['Search the lamp room', 'Lục soát phòng đèn'];
    if (need('heart')) return g(lampGoal, ['Look closely at the great lens.', 'Nhìn kỹ thấu kính lớn.'], 'lamp', 'heart');
    if (need('ink')) return g(lampGoal, ['There is a mark on the brass frame.', 'Có dấu gì đó trên khung đồng.'], 'lamp', 'ink');
    if (need('valve')) return g(lampGoal, ['Check the oil valve under the lens.', 'Kiểm tra van dầu dưới thấu kính.'], 'lamp', 'valve');
    if (need('log')) return g(['Open the keeper’s drawer', 'Mở ngăn kéo của ông Orin'], ['The plaque on the wall shows the year: 1874.', 'Tấm biển trên tường có ghi năm: 1874.'], 'lamp', 'desk');
    if (!this.done('tilly')) return g(['Ask Tilly about the keys', 'Hỏi Tilly về chùm chìa khoá'], ['Tilly says the keys never leave his belt. Show her the keeper’s log.', 'Tilly nói chìa khoá không rời thắt lưng ông. Hãy đưa nhật ký gác đèn ra.'], 'lamp', 'tilly');
    if (need('boots')) return g(['Search the inn', 'Lục soát quán trọ'], ['Something is dripping by the fire.', 'Có thứ gì nhỏ nước cạnh lò sưởi.'], 'inn', 'boots');
    if (!this.done('vera')) return g(['Find out what Vera is hiding', 'Tìm xem bà Vera giấu điều gì'], ['Vera says nobody came through the door. Show her the dripping boots.', 'Bà Vera nói không ai bước qua cửa. Hãy đưa đôi ủng ướt ra.'], 'inn', 'vera');
    if (need('guest')) return g(['Find the owner of the violet ink', 'Tìm chủ nhân của mực tím'], ['Guests sign the book on the counter.', 'Khách trọ ký vào cuốn sổ trên quầy.'], 'inn', 'guest');
    if (this.stage.finch === 0) return g(['Question Dr. Finch', 'Thẩm vấn Tiến sĩ Finch'], ['He says he was never in the lamp room. Show him the violet ink.', 'Ông ta nói chưa từng vào phòng đèn. Hãy đưa vết mực tím ra.'], 'inn', 'finch');
    if (need('tide')) return g(['Search the pier', 'Lục soát bến thuyền'], ['A board on the pier lists the tides.', 'Trên bến có tấm bảng ghi giờ thuỷ triều.'], 'pier', 'tide');
    if (!this.done('brack')) return g(['Check the captain’s story', 'Kiểm tra lời khai của thuyền trưởng'], ['He says he was out at sea. Show him the tide table.', 'Ông ấy nói đang ở ngoài khơi. Hãy đưa bảng thuỷ triều ra.'], 'pier', 'brack');
    if (need('crate')) return g(['Open the crate', 'Mở thùng hàng'], ['The captain lets you open the crate now.', 'Giờ thuyền trưởng đã cho mở thùng.'], 'pier', 'crate');
    if (need('receipt')) return g(['Tie the copy to Dr. Finch', 'Tìm bằng chứng gắn bản sao với Finch'], ['Somebody burned paper in the inn fireplace.', 'Ai đó đã đốt giấy trong lò sưởi quán trọ.'], 'inn', 'receipt');
    if (!this.done('finch')) return g(['Question Dr. Finch again', 'Thẩm vấn Tiến sĩ Finch lần nữa'], ['He says he ordered nothing. Show him the burnt receipt.', 'Ông ta nói không đặt mua gì. Hãy đưa hoá đơn cháy dở ra.'], 'inn', 'finch');
    return g(['Put the facts together', 'Xâu chuỗi mọi sự việc'], ['Press “Solve the case”.', 'Bấm “Phá án”.'], this.place);
  }
  score(): number { return Math.max(100, 1000 - this.mistakes * 60); }
  rank(): 'S' | 'A' | 'B' | 'C' { return this.mistakes === 0 ? 'S' : this.mistakes <= 2 ? 'A' : this.mistakes <= 5 ? 'B' : 'C'; }
}
export { INTRO };
export type { Ending };

/** Mirror puzzle: S lamp (beam goes right), T ship, # pillar, m mirror. */
export const BEAMS = [
  ['....T', '..m.m', '.....', 'S.m..'],
  ['m....m.', '......T', 'm.m#...', '...#.mm', 'S.m..m.'],
];
/** true = '/', false = '\'. */
export type Mirrors = Map<string, boolean>;
export function newMirrors(level: number): Mirrors {
  const m: Mirrors = new Map();
  BEAMS[level]!.forEach((r, y) => [...r].forEach((c, x) => { if (c === 'm') m.set(`${x},${y}`, (x + y) % 2 === 1); }));
  if (trace(level, m).hit) for (const k of m.keys()) m.set(k, !m.get(k));
  return m;
}
export function trace(level: number, m: Mirrors): { path: [number, number][]; hit: boolean } {
  const g = BEAMS[level]!, y0 = g.findIndex((r) => r.includes('S'));
  let x = g[y0]!.indexOf('S'), y = y0, dx = 1, dy = 0;
  const path: [number, number][] = [[x, y]];
  for (let i = 0; i < 80; i++) {
    x += dx; y += dy; path.push([x, y]);
    const c = g[y]?.[x];
    if (c === 'T') return { path, hit: true };
    if (!c || c === '#' || c === 'S') break;
    if (c === 'm') { if (m.get(`${x},${y}`)) [dx, dy] = [-dy, -dx]; else [dx, dy] = [dy, dx]; }
  }
  return { path, hit: false };
}
