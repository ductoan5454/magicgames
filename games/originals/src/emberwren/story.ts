import { ask, say, type Cast, type L, type Line } from '../../lib/story';
import { oval, shape } from '../../lib/portrait';

export const CAST: Cast = {
  wren: { name: ['Wren', 'Wren'], color: '#FCA5A5', look: { skin: '#F0C3A0', hair: '#5B2E1D', style: 'bob', coat: '#B4452F', trim: '#FDE9C9', hat: 'scarf', hatColor: '#DC2626', eyes: '#7C4A1E' } },
  cinder: { name: ['Cinder', 'Cinder'], color: '#FDBA74', look: { skin: '', hair: '', coat: '', trim: '', style: 'short', custom: fox } },
  bram: { name: ['Elder Bram', 'Trưởng làng Bram'], color: '#A5B4FC', look: { skin: '#D9A47E', hair: '#E2E8F0', style: 'bald', coat: '#4B5A7A', trim: '#CBD5E1', beard: '#E2E8F0', old: true } },
  oda: { name: ['Nana Oda', 'Bà Oda'], color: '#F0ABFC', look: { skin: '#E7B896', hair: '#CBD5E1', style: 'bun', coat: '#7B4B94', trim: '#F3E8FF', old: true, glasses: true } },
  pip: { name: ['Pip', 'Bé Pip'], color: '#86EFAC', look: { skin: '#F2C9A8', hair: '#D9A441', style: 'short', coat: '#3F7F5F', trim: '#FEF3C7', hat: 'scarf', hatColor: '#F2B632', eyes: '#15803D' } },
  rook: { name: ['Rook', 'Tiều phu Rook'], color: '#FCD34D', look: { skin: '#A86F4B', hair: '#1F1720', style: 'long', coat: '#5B4B36', trim: '#A3432A', hat: 'hood', hatColor: '#6B4A34' } },
  tobb: { name: ['Tobb', 'Bác lái đò Tobb'], color: '#7DD3FC', look: { skin: '#D9A47E', hair: '#6B7280', style: 'short', coat: '#1E5F74', trim: '#E2E8F0', beard: '#8D9AA8', hat: 'cap', hatColor: '#24507A' } },
  maren: { name: ['The Winter Queen', 'Nữ hoàng Mùa Đông'], color: '#BAE6FD', look: { skin: '#D6E4F5', hair: '#EAF4FF', style: 'long', coat: '#3B6CA8', trim: '#E0F2FE', hat: 'crown', hatColor: '#A5DDF7', eyes: '#38BDF8', blush: 'rgba(96,165,250,0.35)' } },
  sister: { name: ['Maren', 'Maren'], color: '#FDA4AF', look: { skin: '#F0C3A0', hair: '#5B2E1D', style: 'long', coat: '#3B6CA8', trim: '#FDE9C9', eyes: '#7C4A1E' } },
};
/** Cinder, the ember fox. */
function fox(ctx: CanvasRenderingContext2D, mood: string, mouth: number, blink: boolean, t: number): void {
  ctx.translate(0, Math.sin(t * 2.4) * 3);
  const g = ctx.createRadialGradient(0, -80, 10, 0, -80, 130); g.addColorStop(0, 'rgba(251,146,60,0.5)'); g.addColorStop(1, 'rgba(251,146,60,0)'); ctx.fillStyle = g; ctx.fillRect(-130, -210, 260, 230);
  shape(ctx, 'M-52 16 C-58 -30 -34 -50 0 -50 C34 -50 58 -30 52 16 Z', '#EA580C'); shape(ctx, 'M-24 16 C-30 -20 -14 -40 0 -40 C14 -40 30 -20 24 16 Z', '#FFEDD5');
  for (const s of [-1, 1]) { ctx.save(); ctx.scale(s, 1); shape(ctx, 'M18 -128 L52 -176 L58 -104 Z', '#C2410C'); shape(ctx, 'M28 -128 L48 -158 L50 -112 Z', '#FDE68A'); ctx.restore(); }
  shape(ctx, 'M0 -44 C-18 -50 -64 -74 -58 -104 C-50 -140 50 -140 58 -104 C64 -74 18 -50 0 -44 Z', '#F97316'); shape(ctx, 'M0 -44 C-16 -48 -56 -70 -56 -92 C-36 -92 -14 -84 0 -66 C14 -84 36 -92 56 -92 C56 -70 16 -48 0 -44 Z', '#FFF7ED');
  const f = Math.sin(t * 7) * 4; shape(ctx, 'M-14 -128 C-18 -150 -2 -152 -4 -176 C10 -162 20 -148 13 -128 Z', '#FACC15'); oval(ctx, 0, -134 + f * 0.3, 6, 10, '#FFFBEB');
  for (const s of [-1, 1]) {
    if (blink) { ctx.strokeStyle = '#431407'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(s * 26, -98, 8, 0.1 * Math.PI, 0.9 * Math.PI); ctx.stroke(); } else { oval(ctx, s * 26, -97, 8, mood === 'shock' ? 12 : 10, '#431407'); oval(ctx, s * 26 + 2, -101, 3, 3.4, '#fff'); }
    if (mood === 'sad' || mood === 'angry') { const d = mood === 'sad' ? -5 : 5; ctx.strokeStyle = '#7C2D12'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(s * 16, -114 + d); ctx.lineTo(s * 36, -114 - d); ctx.stroke(); }
  }
  oval(ctx, 0, -62, 7, 5, '#431407'); if (mouth > 0.3) oval(ctx, 0, -52, 5, 5 * mouth, '#7F1D1D');
}

export type MapId = 'village' | 'wood' | 'lake' | 'spire';
export type FoeKind = 'frostling' | 'owl' | 'hound' | 'knight' | 'stag' | 'serpent' | 'queen';
/** Map letters: # tree or rock, ^ house corner with h around it, w water, i ice gate (opens when the hearth is lit), other letters are entities. */
export interface GameMap { name: L; rows: string[]; ents: Record<string, Ent> }
export type Ent =
  | { t: 'npc'; id: string } | { t: 'hearth' } | { t: 'memory'; id: string } | { t: 'bird' }
  | { t: 'foe'; id: string; kind: FoeKind } | { t: 'exit'; to: MapId } | { t: 'start' };

export const MAPS: Record<MapId, GameMap> = {
  village: { name: ['Hollowmere', 'Làng Hollowmere'], rows: [
    '######################',
    '##....,....##.....,###',
    '#..^hh....,....^hh...#',
    '#..hhh.........hhh..,#',
    '#...B....,.......O...#',
    '#.,......===.........#',
    '###.....==F==....,.###',
    '#....,...=S=.....P...#',
    '#.........=......^hh.#',
    '#..,..m...=......hhh.#',
    '#.........=====......#',
    '##..,.........=...,.##',
    '###...........a....###',
    '####....#.....=..#####',
    '##########....=.######',
    '##############E#######'],
    ents: { S: { t: 'start' }, B: { t: 'npc', id: 'bram' }, O: { t: 'npc', id: 'oda' }, P: { t: 'npc', id: 'pip' }, F: { t: 'hearth' }, m: { t: 'memory', id: 'm1' }, a: { t: 'foe', id: 'v1', kind: 'frostling' }, E: { t: 'exit', to: 'wood' } } },
  wood: { name: ['Whisperwood', 'Rừng Thì Thầm'], rows: [
    '#####S##################',
    '####.=.##......###..m.##',
    '###..=....,..#..##.....#',
    '##...==.......#......###',
    '###...=..##......a..####',
    '####..=..###...##...####',
    '##....===.###..###....##',
    '#..R....=..........,...#',
    '#.......====b=====.....#',
    '##..##.......#...=..####',
    '#######..,..###..=...###',
    '#####....#...##..==...##',
    '###..c..###...#...=....#',
    '#...,...####......F..,.#',
    '#..k...######.....=...##',
    '##....########...G=..###',
    '################.iii.###',
    '##################E#####'],
    ents: { S: { t: 'start' }, R: { t: 'npc', id: 'rook' }, a: { t: 'foe', id: 'w1', kind: 'frostling' }, b: { t: 'foe', id: 'w2', kind: 'owl' }, c: { t: 'foe', id: 'w3', kind: 'owl' }, k: { t: 'bird' }, m: { t: 'memory', id: 'm2' }, F: { t: 'hearth' }, G: { t: 'foe', id: 'stag', kind: 'stag' }, E: { t: 'exit', to: 'lake' } } },
  lake: { name: ['Glass Lake', 'Hồ Gương'], rows: [
    '####S###################',
    '###.=..##....,...#######',
    '##..==......m.....##..##',
    '#..T.=...wwwwwww.......#',
    '#....=.wwwwwwwwwww....,#',
    '##...a.wwwwwwwwwwww...##',
    '###..=.wwwwwwwwwwww..###',
    '##...=..wwwwwwwwwww...##',
    '#..,.==..wwwwwwwww..b..#',
    '#.....==..wwwwww.......#',
    '##.....===============.#',
    '###......,.....c.....F.#',
    '####..##.....####...=G.#',
    '###.n...########....=.##',
    '################...iii##',
    '####################E###'],
    ents: { S: { t: 'start' }, T: { t: 'npc', id: 'tobb' }, a: { t: 'foe', id: 'l1', kind: 'owl' }, b: { t: 'foe', id: 'l2', kind: 'hound' }, c: { t: 'foe', id: 'l3', kind: 'hound' }, m: { t: 'memory', id: 'm3' }, n: { t: 'memory', id: 'm4' }, F: { t: 'hearth' }, G: { t: 'foe', id: 'serpent', kind: 'serpent' }, E: { t: 'exit', to: 'spire' } } },
  spire: { name: ['The Winter Spire', 'Đỉnh Mùa Đông'], rows: [
    '##########################',
    '########......F....#######',
    '#######.......Q.....######',
    '#######.............######',
    '########.....=.....#######',
    '###########..=..##########',
    '##########...=...#########',
    '####.m....b..=.....#######',
    '####.......===....########',
    '######.....=....##########',
    '########...=...###########',
    '#######....===....########',
    '########.....a....########',
    '##########...=..##########',
    '###########..=.###########',
    '#############S############'],
    ents: { S: { t: 'start' }, a: { t: 'foe', id: 's1', kind: 'knight' }, b: { t: 'foe', id: 's2', kind: 'knight' }, m: { t: 'memory', id: 'm5' }, F: { t: 'hearth' }, Q: { t: 'foe', id: 'queen', kind: 'queen' } } },
};

export interface FoeInfo { name: L; hp: number; atk: number; need: number; xp: number; speed: number; warm: L[]; thaw: L; big?: L }
export const FOES: Record<FoeKind, FoeInfo> = {
  frostling: { name: ['Frostling', 'Tinh Linh Băng'], hp: 24, atk: 7, need: 3, xp: 10, speed: 1, warm: [['It tilts its head at the warmth.', 'Nó nghiêng đầu trước hơi ấm.'], ['It remembers being a puddle in the sun.', 'Nó nhớ lại hồi còn là vũng nước dưới nắng.']], thaw: ['The Frostling giggles and melts into a clear little stream.', 'Tinh Linh Băng khúc khích cười rồi tan thành dòng suối nhỏ trong veo.'] },
  owl: { name: ['Hollow Owl', 'Cú Rỗng'], hp: 32, atk: 10, need: 3.5, xp: 14, speed: 1.15, warm: [['Its hoot sounds like a question.', 'Tiếng rúc của nó nghe như một câu hỏi.'], ['A brown feather shows under the frost.', 'Dưới lớp sương lộ ra một chiếc lông nâu.']], thaw: ['The owl shakes off the frost, blinks, and flies home to its nest.', 'Con cú rũ sạch sương giá, chớp mắt rồi bay về tổ.'] },
  hound: { name: ['Ice Hound', 'Chó Băng'], hp: 42, atk: 13, need: 4, xp: 18, speed: 1.25, warm: [['It growls, but its tail moves a little.', 'Nó gầm gừ, nhưng cái đuôi khẽ động.'], ['There is an old collar round its neck: “Good boy”.', 'Trên cổ nó có vòng cũ ghi: “Chó ngoan”.']], thaw: ['The hound licks your hand and runs off to look for its family.', 'Con chó liếm tay bạn rồi chạy đi tìm gia đình.'] },
  knight: { name: ['Snow Knight', 'Hiệp Sĩ Tuyết'], hp: 54, atk: 15, need: 4.5, xp: 24, speed: 1.3, warm: [['“I guard… I forgot what I guard.”', '“Ta canh giữ… Ta quên mình canh giữ gì rồi.”'], ['“Was there… music, once?”', '“Đã từng có… tiếng nhạc, phải không?”']], thaw: ['“Thank you. I remember the song now.” The armour is empty, and it is snowing softly.', '“Cảm ơn. Ta nhớ ra bài hát rồi.” Bộ giáp trống không, tuyết rơi nhè nhẹ.'] },
  stag: { name: ['Old Thorn, the Forest Guardian', 'Gai Già, Thần Hộ Vệ Rừng'], hp: 88, atk: 14, need: 7, xp: 40, speed: 1.15, big: ['Old Thorn lowers his antlers…', 'Gai Già hạ cặp gạc xuống…'], warm: [['The forest holds its breath.', 'Cả khu rừng nín thở.'], ['A single green bud opens on his antler.', 'Một chồi xanh nở trên gạc của ông.'], ['“Little fire… you smell of spring.”', '“Đốm lửa nhỏ… ngươi có mùi mùa xuân.”']], thaw: ['Leaves burst from the antlers. “I was so tired of being cold,” says Old Thorn.', 'Lá bung ra khắp cặp gạc. “Ta mệt vì lạnh quá rồi,” Gai Già nói.'] },
  serpent: { name: ['Mirra, the Lake Guardian', 'Mirra, Thần Hộ Vệ Hồ'], hp: 114, atk: 16, need: 8, xp: 55, speed: 1.3, big: ['Mirra draws a deep breath…', 'Mirra hít một hơi thật sâu…'], warm: [['Cracks of light run across the ice.', 'Những vệt sáng chạy dọc mặt băng.'], ['She hums an old ferry song.', 'Nàng ngân nga bài hát cũ của người lái đò.'], ['“Is the summer still out there?”', '“Mùa hè vẫn còn ngoài kia chứ?”']], thaw: ['The ice falls from her scales like rain. Mirra dives, and the whole lake laughs.', 'Băng rơi khỏi vảy nàng như mưa. Mirra lặn xuống, cả mặt hồ reo cười.'] },
  queen: { name: ['The Winter Queen', 'Nữ hoàng Mùa Đông'], hp: 150, atk: 18, need: 10, xp: 0, speed: 1.4, big: ['The Queen raises her hand. All sound stops…', 'Nữ hoàng giơ tay. Mọi âm thanh ngưng bặt…'], warm: [['“Do not. Please. I will forget why I did this.”', '“Đừng. Xin em. Ta sẽ quên mất vì sao mình làm vậy.”'], ['Her crown drips.', 'Vương miện của nàng nhỏ nước.'], ['She whistles three notes without meaning to. You know the fourth.', 'Nàng vô thức huýt ba nốt nhạc. Bạn biết nốt thứ tư.'], ['“…Wren?”', '“…Wren?”']], thaw: ['The crown cracks from side to side.', 'Vương miện nứt toác làm đôi.'] },
};

export const INTRO: Line[] = [
  say('', 'It has been winter for ten years.', 'Mùa đông đã kéo dài mười năm.'),
  say('', 'In the village of Hollowmere, one hearth still glows. Tonight it is going out.', 'Ở làng Hollowmere chỉ còn một lò lửa le lói. Đêm nay nó sắp tắt.'),
  say('wren:sad', 'Come on, come on… just one more spark. Please!', 'Cố lên, cố lên… một tia lửa nữa thôi. Xin đấy!'),
  say('', 'The last ember jumps out of the ashes, yawns, and looks at you.', 'Đốm lửa cuối cùng nhảy ra khỏi đống tro, ngáp một cái rồi nhìn bạn.'),
  say('cinder', 'Well, that is a fine way to wake a person. You are the lamplighter’s girl. Wren, is it?', 'Chà, đánh thức người ta kiểu gì vậy. Cô bé thắp đèn đây mà. Wren, đúng không?'),
  say('wren:shock', 'The fire is a FOX?', 'Ngọn lửa là một con CÁO?'),
  say('cinder:smile', 'The fire is Cinder. And if you want spring back, you had better pick me up. Go and see Elder Bram.', 'Ngọn lửa tên là Cinder. Muốn mùa xuân trở lại thì nhấc ta lên đi. Đến gặp trưởng làng Bram nào.'),
];
export const BRAM: Line[] = [
  say('bram:shock', 'The ember… it walks! Then the old story is true.', 'Đốm lửa… biết đi! Vậy chuyện xưa là thật.'),
  say('bram', 'High on the Winter Spire stands the Great Hearth. It kept the whole valley warm, until the Winter Queen put it out.', 'Trên Đỉnh Mùa Đông có Lò Lửa Lớn. Nó từng sưởi ấm cả thung lũng, cho tới khi Nữ hoàng Mùa Đông dập tắt nó.'),
  say('bram', 'Two smaller hearths stand on the way: one in Whisperwood, one by Glass Lake. Light them, climb the Spire and wake the Great Hearth.', 'Trên đường đi có hai lò nhỏ hơn: một trong Rừng Thì Thầm, một bên Hồ Gương. Hãy thắp chúng, leo lên Đỉnh và đánh thức Lò Lửa Lớn.'),
  say('wren', 'Has anyone tried before?', 'Trước đây có ai thử chưa ạ?'),
  say('bram:sad', 'I… there was someone. A girl. How strange. I cannot remember her name.', 'Ta… đã từng có một người. Một cô gái. Lạ thật. Ta không nhớ nổi tên cô ấy.'),
  say('cinder:sad', '…', '…'),
  say('cinder', 'Let us go, Wren. The road south. And listen: frozen things are not wicked, only cold. You can strike them, or you can WARM them.', 'Đi thôi Wren. Đường phía nam. Và nghe này: những kẻ bị đóng băng không xấu, chỉ lạnh thôi. Cháu có thể đánh, hoặc có thể SƯỞI ẤM họ.'),
];
export const LINES: Record<string, Line[]> = {
  bram2: [say('bram', 'South through Whisperwood, little lamplighter. May the fire keep you.', 'Đi về phía nam, qua Rừng Thì Thầm, cô bé thắp đèn. Cầu lửa che chở cháu.')],
  oda: [
    say('oda:smile', 'Come in from the cold, dear. I have sat by that hearth for forty years.', 'Vào đây cho ấm, cháu. Bà ngồi cạnh lò lửa đó bốn mươi năm rồi.'),
    say('oda', 'I had a son, you know. He had… he was called… How silly. It will come back to me.', 'Bà có một đứa con trai. Nó… nó tên là… Lẩn thẩn quá. Rồi bà sẽ nhớ ra thôi.'),
    say('cinder:sad', '(It will not, Wren. Keep walking.)', '(Bà ấy sẽ không nhớ ra đâu, Wren. Đi tiếp đi.)')],
  pip: [
    say('pip:sad', 'I lost my wooden bird in Whisperwood! It is by the old stones, far to the west. Mama says I cannot go.', 'Em làm rơi con chim gỗ trong Rừng Thì Thầm! Ở tận phía tây, chỗ mấy tảng đá cũ. Mẹ không cho em đi.'),
    say('wren:smile', 'If I see it, I will bring it home.', 'Nếu thấy, chị sẽ mang về cho em.')],
  pipBird: [
    say('pip:smile', 'My bird! You found it! Here, take my lucky marble. It is always warm.', 'Chim của em! Chị tìm thấy rồi! Chị cầm viên bi may mắn của em đi. Lúc nào nó cũng ấm.'),
    say('', 'You can now hold 2 more embers.', 'Giờ bạn giữ được thêm 2 đốm lửa.')],
  pip3: [say('pip:smile', 'He says thank you! He says it in bird.', 'Nó cảm ơn chị đó! Bằng tiếng chim.')],
  bird: [say('', 'A small wooden bird lies under the snow. Somebody has painted a smile on it.', 'Một chú chim gỗ nhỏ nằm dưới tuyết. Ai đó đã vẽ cho nó nụ cười.')],
  rook: [
    say('rook', 'Careful, girl. Old Thorn sleeps on the south road, and he sleeps badly.', 'Cẩn thận đấy cô bé. Gai Già nằm trên đường phía nam, mà ông ấy ngủ không yên đâu.'),
    say('rook', 'I raised my axe to him once. He only looked at me, so sad. I walked home and hung up the axe.', 'Có lần ta giơ rìu với ông ấy. Ông ấy chỉ nhìn ta, buồn lắm. Ta đi về và treo rìu lên.'),
    say('rook:smile', 'Warming takes longer than striking, and it stings. But what you warm stays your friend.', 'Sưởi ấm lâu hơn đánh, lại đau nữa. Nhưng ai được cháu sưởi ấm sẽ mãi là bạn cháu.')],
  tobb: [
    say('tobb', 'No ferry today. No ferry for ten years. Mirra froze with the lake, poor lass.', 'Hôm nay không có đò. Mười năm nay không có đò. Mirra đóng băng cùng mặt hồ, tội nghiệp.'),
    say('tobb', 'You know, I carried the last girl across. Red scarf, like yours. She was crying, and she said: “Tell them I am sorry about the cold.”', 'Cháu biết không, chính bác chở cô gái cuối cùng qua hồ. Khăn đỏ, giống cháu. Cô ấy khóc và bảo: “Nói với mọi người là cháu xin lỗi vì cái lạnh.”'),
    say('wren:shock', 'The Winter Queen… cried?', 'Nữ hoàng Mùa Đông… đã khóc ư?'),
    say('cinder:sad', 'We should keep moving.', 'Ta nên đi tiếp thôi.')],
  stag: [
    say('', 'A giant stag of ice rises from the snow. The path behind him is sealed.', 'Một con hươu băng khổng lồ đứng dậy từ trong tuyết. Lối đi sau lưng nó bị bịt kín.'),
    say('cinder', 'Old Thorn guarded this wood when I was a spark. Remember, Wren: strike or warm. It matters more than you think.', 'Gai Già canh giữ khu rừng này từ hồi ta còn là tia lửa. Nhớ nhé Wren: đánh, hay sưởi ấm. Chuyện đó quan trọng hơn cháu nghĩ.')],
  serpent: [
    say('', 'The lake cracks. A serpent of glass coils round the hearth and stares at your scarf.', 'Mặt hồ nứt toác. Một con mãng xà thuỷ tinh cuộn quanh lò lửa, nhìn chằm chằm chiếc khăn của bạn.'),
    say('wren', 'She looks at me as if she knows me.', 'Nàng nhìn mình như thể quen mình vậy.'),
    say('cinder:sad', 'She thinks you are somebody else.', 'Nàng tưởng cháu là người khác.')],
  woodLit: [
    say('', 'The hearth roars. Snow slides from the branches, and somewhere a bird tries out a song.', 'Lò lửa bùng lên. Tuyết trượt khỏi cành cây, đâu đó có con chim cất tiếng hót thử.'),
    say('wren:smile', 'It worked! It is WARM, Cinder!', 'Được rồi! ẤM quá, Cinder ơi!'),
    say('cinder', 'A small fire. Small fires are honest. Remember that.', 'Một ngọn lửa nhỏ. Lửa nhỏ thì thật thà. Nhớ lấy điều đó.')],
  lakeLit: [
    say('', 'Firelight runs across the water. For the first time in your life you see waves.', 'Ánh lửa chạy trên mặt nước. Lần đầu tiên trong đời bạn nhìn thấy sóng.'),
    say('cinder:sad', 'Wren. Sit down. I have not been honest with you.', 'Wren. Ngồi xuống đi. Ta đã không thật lòng với cháu.'),
    say('cinder:sad', 'The Great Hearth never burned wood. It burned memories. Names, songs, faces. That was the price of a warm valley, and nobody noticed, because they forgot.', 'Lò Lửa Lớn chưa bao giờ đốt củi. Nó đốt ký ức. Những cái tên, bài hát, gương mặt. Đó là cái giá để thung lũng được ấm, và chẳng ai nhận ra, vì họ đã quên mất.'),
    say('wren:shock', 'Nana Oda’s son. The girl Elder Bram could not name…', 'Con trai bà Oda. Cô gái mà trưởng làng Bram không nhớ nổi tên…'),
    say('cinder:sad', 'One girl found out and put the fire out with her own hands. She saved every memory that was left, and the cold crowned her for it. Before that she hid one last ember, in case somebody kinder than a fire came along.', 'Có một cô gái phát hiện ra và tự tay dập lửa. Cô ấy giữ lại được những ký ức còn sót, và cái lạnh đã trao vương miện cho cô. Trước đó, cô giấu một đốm lửa cuối cùng, phòng khi có ai đó tử tế hơn ngọn lửa tìm đến.'),
    say('wren', 'You. She hid you.', 'Là cậu. Cô ấy đã giấu cậu.'),
    say('cinder', 'The Spire is straight ahead. What you do there is your choice. Not Bram’s. Not mine.', 'Đỉnh Mùa Đông ở ngay phía trước. Làm gì ở đó là do cháu chọn. Không phải Bram. Cũng không phải ta.')],
  queen: [
    say('maren', 'Another lamplighter. Turn back, child. I do not want to hurt you.', 'Lại một người thắp đèn. Quay về đi, cô bé. Ta không muốn làm hại em.'),
    say('wren', 'The valley is freezing. People are dying of cold!', 'Cả thung lũng đang đóng băng. Mọi người chết cóng mất!'),
    say('maren:angry', 'And when the Hearth burned, they died a little every day and thanked it! At least now they know who they are.', 'Còn khi Lò Lửa cháy, mỗi ngày họ chết đi một chút mà vẫn cảm ơn nó! Ít ra bây giờ họ còn biết mình là ai.'),
    say('cinder:sad', 'Hello, Maren.', 'Chào cháu, Maren.'),
    say('maren:shock', 'You brought her HERE? Of all people, HER?', 'Ông đưa cô bé tới ĐÂY? Bao nhiêu người, sao lại là EM ẤY?'),
    say('maren:angry', 'Then I must be quick. Forgive me.', 'Vậy ta phải nhanh tay thôi. Tha lỗi cho ta.')],
  half: [say('maren:sad', '“You fight like someone I taught.”', '“Em đánh như người từng được ta dạy.”')],
};
export const MEMORIES: Record<string, L> = {
  m1: ['A memory in the ice: a girl with a red scarf teaches a smaller girl to whistle. Four notes. You do not know them, and your chest aches.', 'Một ký ức trong băng: cô gái quàng khăn đỏ dạy một bé gái huýt sáo. Bốn nốt nhạc. Bạn không quen họ, vậy mà lồng ngực nhói đau.'],
  m2: ['A memory: a keeper feeds the Great Hearth. What he throws in is not wood. It has a name written on it.', 'Một ký ức: người canh lửa tiếp lửa cho Lò Lớn. Thứ ông ném vào không phải củi. Trên đó có viết một cái tên.'],
  m3: ['A memory: the girl with the red scarf shouts at Elder Bram. He weeps, but the snow is coming, and he lights the fire again.', 'Một ký ức: cô gái khăn đỏ hét lên với trưởng làng Bram. Ông khóc, nhưng tuyết sắp tới, và ông lại nhóm lửa.'],
  m4: ['A memory: “If I forget you, whistle.” The girl ties her red scarf round the smaller one’s neck and walks up the mountain.', 'Một ký ức: “Nếu chị quên em, hãy huýt sáo nhé.” Cô gái quàng chiếc khăn đỏ vào cổ bé gái rồi đi lên núi.'],
  m5: ['The last memory: the smaller girl stands in the snow and watches her sister go. She is wearing your scarf. She has your face.', 'Ký ức cuối cùng: bé gái đứng trong tuyết nhìn chị mình đi xa. Cô bé quàng chiếc khăn của bạn. Cô bé có gương mặt của bạn.'],
};
export type Ending = 'hearth' | 'crown' | 'lamps';
/** friends: both guardians were warmed, which opens the third way. */
export function finale(friends: boolean, thawed: boolean, choose: (e: Ending) => void): Line[] {
  return [
    thawed ? say('', 'The crown breaks, and the cold goes out of her eyes. She whistles three notes. You whistle the fourth.', 'Vương miện vỡ tan, cái lạnh rời khỏi đôi mắt nàng. Nàng huýt ba nốt nhạc. Bạn huýt nốt thứ tư.') : say('', 'The crown breaks. The Queen falls to her knees in the snow. You whistle four notes before you know why.', 'Vương miện vỡ tan. Nữ hoàng khuỵu xuống nền tuyết. Bạn huýt bốn nốt nhạc trước khi kịp hiểu vì sao.'),
    say('sister:sad', 'Wren. You got so tall. I tried so hard not to forget you.', 'Wren. Em lớn quá rồi. Chị đã cố hết sức để không quên em.'),
    say('wren:sad', 'Maren… You are my sister.', 'Maren… Chị là chị của em.'),
    say('sister', 'The Great Hearth is right behind me. Light it and the valley is warm by morning, and it will start to eat our names again. Leave it dark and somebody must wear the crown.', 'Lò Lửa Lớn ở ngay sau lưng chị. Thắp nó lên thì sáng mai thung lũng sẽ ấm, và nó lại ăn dần những cái tên. Để nó tắt thì phải có người đội vương miện.'),
    ...(friends ? [say('', 'Hooves in the snow. A splash of water. Old Thorn and Mirra have followed you up the mountain, and each carries a little of your fire.', 'Tiếng móng guốc trên tuyết. Tiếng nước vỗ. Gai Già và Mirra đã theo bạn lên núi, mỗi người mang theo một chút lửa của bạn.'), say('cinder:smile', 'Small fires, Wren. Small fires are honest.', 'Lửa nhỏ, Wren à. Lửa nhỏ thì thật thà.')] : [say('cinder:sad', 'If we had more friends to carry the fire… But it is just us.', 'Giá mà có thêm bạn bè cùng mang lửa… Nhưng chỉ có chúng ta thôi.')]),
    ask('wren', 'What will you do?', 'Bạn sẽ làm gì?', [
      { t: ['Light the Great Hearth', 'Thắp Lò Lửa Lớn'], go: () => { choose('hearth'); return ENDINGS.hearth.lines; } },
      { t: ['Take the crown so Maren can go home', 'Đội vương miện để Maren được về nhà'], go: () => { choose('crown'); return ENDINGS.crown.lines; } },
      ...(friends ? [{ t: ['Break the ember into a thousand small lamps', 'Chia đốm lửa thành ngàn ngọn đèn nhỏ'] as const, go: () => { choose('lamps'); return ENDINGS.lamps.lines; } }] : []),
    ]),
  ];
}
export const ENDINGS: Record<Ending, { n: L; lines: Line[] }> = {
  hearth: { n: ['A Warm, Quiet Valley', 'Thung lũng ấm và lặng'], lines: [
    say('sister:smile', 'It is all right. I would have chosen warm too, for you.', 'Không sao đâu. Vì em, chị cũng sẽ chọn hơi ấm.'),
    say('', 'Spring comes in one night. There is dancing in Hollowmere, and everyone is happy.', 'Mùa xuân về chỉ sau một đêm. Cả làng Hollowmere nhảy múa, ai cũng vui.'),
    say('', 'Sometimes you find yourself whistling three notes by the fire. You wait for someone to finish the tune. You cannot think who.', 'Đôi khi bạn chợt thấy mình huýt ba nốt nhạc bên bếp lửa. Bạn chờ ai đó huýt nốt cuối. Bạn không nhớ ra là ai.')] },
  crown: { n: ['The Kind Winter', 'Mùa đông dịu dàng'], lines: [
    say('sister:sad', 'No. Wren, no…', 'Không. Wren, đừng mà…'),
    say('wren:smile', 'You did ten years. It is my turn. Bring soup.', 'Chị gánh mười năm rồi. Tới lượt em. Nhớ mang súp lên nhé.'),
    say('', 'The new Queen lets the summer visit for three months each year. And every week, whatever the weather, a woman with a pot of soup climbs the mountain, whistling.', 'Nữ hoàng mới cho mùa hè ghé thăm ba tháng mỗi năm. Và tuần nào cũng vậy, dù mưa hay tuyết, có một người phụ nữ bưng nồi súp leo lên núi, vừa đi vừa huýt sáo.')] },
  lamps: { n: ['A Thousand Small Lamps', 'Ngàn ngọn đèn nhỏ'], lines: [
    say('cinder:smile', 'I thought you would never ask.', 'Ta cứ tưởng cháu sẽ không bao giờ hỏi.'),
    say('', 'Cinder shakes himself, and a thousand sparks fly out over the valley. One for every window. No fire is big enough to eat a name, and no house is cold.', 'Cinder rũ mình, ngàn tia lửa bay ra khắp thung lũng. Mỗi ô cửa sổ một tia. Không ngọn lửa nào đủ lớn để nuốt một cái tên, và không ngôi nhà nào lạnh.'),
    say('oda:smile', 'Tomas! His name was Tomas!', 'Tomas! Con trai bà tên là Tomas!'),
    say('sister:smile', 'Come on, little bird. Race you home.', 'Đi nào, chim nhỏ. Đua về nhà với chị nhé.'),
    say('', 'Two sisters run down the mountain, whistling. All four notes.', 'Hai chị em chạy xuống núi, vừa chạy vừa huýt sáo. Đủ cả bốn nốt.')] },
};
