import { ask, say, type Cast, type L, type Line } from '../../lib/story';

export type Place = 'lamp' | 'inn' | 'pier' | 'boat';
export type Suspect = 'tilly' | 'vera' | 'brack' | 'finch';
export const CAST: Cast = {
  juno: { name: ['Juno', 'Juno'], color: '#FBBF24', look: { skin: '#E8B48C', hair: '#3B2418', style: 'bob', coat: '#9A6A3A', trim: '#F1E3C8', hat: 'beret', hatColor: '#B4452F', eyes: '#3F6B4F' } },
  tilly: { name: ['Tilly', 'Tilly'], color: '#7DD3FC', look: { skin: '#F2C9A8', hair: '#C2571B', style: 'braids', coat: '#F2B632', trim: '#334155', eyes: '#2563EB', blush: 'rgba(234,88,12,0.32)' } },
  vera: { name: ['Vera', 'Bà Vera'], color: '#F0ABFC', look: { skin: '#D9A07A', hair: '#5B3A5E', style: 'bun', coat: '#7A3558', trim: '#F5E6EE', old: true } },
  brack: { name: ['Captain Brack', 'Thuyền trưởng Brack'], color: '#6EE7B7', look: { skin: '#C98A62', hair: '#8D9AA8', style: 'short', coat: '#274060', trim: '#CBD5E1', hat: 'cap', hatColor: '#1E3A5F', beard: '#A9B4BF', old: true } },
  finch: { name: ['Dr. Finch', 'Tiến sĩ Finch'], color: '#C4B5FD', look: { skin: '#F0D0B4', hair: '#6B7280', style: 'bald', coat: '#3F3A5F', trim: '#8B5CF6', glasses: true, eyes: '#4B5563' } },
  orin: { name: ['Orin', 'Ông Orin'], color: '#FDE68A', look: { skin: '#DDA57E', hair: '#F1F5F9', style: 'short', coat: '#8A5A2B', trim: '#FEF3C7', beard: '#F8FAFC', old: true, eyes: '#2563EB' } },
};

export const CLUES = {
  clock: { n: ['Stopped clock', 'Đồng hồ chết'], d: ['Knocked off the lamp-room wall. The hands stopped at 11:40 pm, minutes before the light went out for the whole island.', 'Bị va rơi khỏi tường phòng đèn. Kim dừng ở 11:40 đêm, đúng lúc cả đảo thấy đèn tắt.'] },
  heart: { n: ['False crystal', 'Pha lê giả'], d: ['The Heart, the crystal in the middle of the great lens, is full of tiny bubbles. Real crystal has none. This one is cheap glass.', '“Trái Tim”, khối pha lê giữa thấu kính lớn, đầy bọt khí li ti. Pha lê thật không có bọt. Đây chỉ là thuỷ tinh rẻ tiền.'] },
  ink: { n: ['Violet ink', 'Vết mực tím'], d: ['A thumbprint in violet ink on the brass of the lens frame.', 'Một dấu ngón tay cái bằng mực tím trên khung đồng của thấu kính.'] },
  valve: { n: ['Closed oil valve', 'Van dầu đã khoá'], d: ['The oil valve was closed three neat turns and the wick was trimmed. The lamp did not fail. Someone who knew it well put it out.', 'Van dầu được khoá gọn ba vòng, bấc đèn cắt phẳng. Đèn không hỏng. Người hiểu rõ nó đã tự tay tắt đèn.'] },
  log: { n: ['Keeper’s log', 'Nhật ký gác đèn'], d: ['Orin’s last entry: “The beam bends wrong. The Heart is false! It would lead ships onto the reef. A dark light is safer than a lying one. My old spare is in the boathouse.” Earlier: “Tuesday: could not find my keys all afternoon.”', 'Dòng cuối của ông Orin: “Tia sáng lệch rồi. Trái Tim là đồ giả! Nó sẽ dẫn tàu vào đá ngầm. Đèn tắt còn an toàn hơn đèn nói dối. Khối dự phòng cũ để ở nhà thuyền.” Trước đó: “Thứ Ba: cả chiều không thấy chùm chìa khoá.”'] },
  boots: { n: ['Dripping boots', 'Ủng ướt sũng'], d: ['Large sea boots by the inn fire, still dripping, with fresh red clay from the pier path. It only began to rain at midnight.', 'Đôi ủng đi biển cỡ lớn cạnh lò sưởi, còn nhỏ nước, dính đất đỏ của lối ra bến. Mà nửa đêm trời mới bắt đầu mưa.'] },
  guest: { n: ['Guest book', 'Sổ khách trọ'], d: ['Three guests this week. Only one signs in violet ink: Dr. Aldous Finch, museum director.', 'Tuần này có ba khách. Chỉ một người ký bằng mực tím: Tiến sĩ Aldous Finch, giám đốc bảo tàng.'] },
  receipt: { n: ['Burnt receipt', 'Hoá đơn cháy dở'], d: ['Saved from the inn fireplace: “…one GLASS COPY of a lighthouse crystal, 30 cm. Paid in full, A. Fin…”', 'Nhặt được trong lò sưởi quán trọ: “…một BẢN SAO THUỶ TINH của pha lê hải đăng, 30 cm. Đã trả đủ, A. Fin…”'] },
  tide: { n: ['Tide table', 'Bảng thuỷ triều'], d: ['Last night: low water from 11 pm to 2 am. The harbour is dry mud. No boat can leave or land.', 'Đêm qua: nước ròng từ 11 giờ đêm đến 2 giờ sáng. Bến chỉ còn bùn, không thuyền nào ra vào được.'] },
  crate: { n: ['The sealed crate', 'Thùng hàng niêm phong'], d: ['Labelled “Books”, sealed with violet ink. Inside, wrapped in straw: the real Heart of the lens.', 'Ngoài ghi “Sách”, niêm phong bằng mực tím. Bên trong lớp rơm là Trái Tim thật của thấu kính.'] },
  keys: { n: ['Tilly’s confession', 'Lời thú nhận của Tilly'], d: ['On Tuesday Tilly lent her grandfather’s keys to Dr. Finch for an hour, “to sketch the lens”.', 'Hôm thứ Ba, Tilly đưa chùm chìa khoá của ông cho Tiến sĩ Finch mượn một tiếng “để vẽ thấu kính”.'] },
} satisfies Record<string, { n: L; d: L }>;
export type Clue = keyof typeof CLUES;

export interface Statement { t: L; more: Line[] }
export interface Stage { lines: Statement[]; at: number; with: Clue[]; win: Line[]; near?: { clue: Clue; say: Line[] } }

export const TESTIMONY: Record<Suspect, Stage[]> = {
  vera: [{
    lines: [
      { t: ['I closed the bar at ten and went straight up to bed.', 'Mười giờ tôi đóng quầy rồi lên phòng ngủ ngay.'], more: [say('vera', 'Ask anyone. Ten sharp, every night, for thirty years.', 'Cô cứ hỏi ai cũng được. Đúng mười giờ, ba mươi năm nay vẫn vậy.')] },
      { t: ['Dr. Finch was already in his room, writing as usual.', 'Tiến sĩ Finch lúc đó đã ở trong phòng, viết lách như mọi khi.'], more: [say('vera', 'Always writing. I scrub that violet ink off my tablecloths every morning.', 'Viết suốt ngày. Sáng nào tôi cũng phải giặt vết mực tím trên khăn trải bàn.')] },
      { t: ['Nobody came through that door until you knocked, detective.', 'Không ai bước qua cánh cửa đó cho tới khi cô gõ cửa, thám tử ạ.'], more: [say('vera:sad', 'N-not a soul. The rain kept everyone at home.', 'Kh-không một ai. Mưa thế thì ai cũng ở nhà.')] },
    ], at: 2, with: ['boots'],
    win: [
      say('juno', 'Then whose boots are these? They are still dripping, and the rain only started at midnight.', 'Vậy đôi ủng này của ai? Nó còn nhỏ nước, mà nửa đêm trời mới mưa.'),
      say('vera:shock', 'Oh! I told that fool to hide them…', 'Ôi! Tôi đã bảo lão ngốc ấy giấu đi rồi mà…'),
      say('vera:sad', 'They are Captain Brack’s. He came in soaked, just after midnight, and asked for Dr. Finch. He begged me not to tell. He has debts, detective, but he is not a bad man.', 'Ủng của Thuyền trưởng Brack. Quá nửa đêm ông ấy ướt sũng bước vào, hỏi gặp Tiến sĩ Finch, rồi xin tôi đừng kể với ai. Ông ấy mắc nợ, thám tử ạ, nhưng không phải người xấu.'),
      say('vera', 'He sleeps on his boat. Take the path down to the pier.', 'Ông ấy ngủ trên thuyền. Cô cứ theo lối mòn xuống bến.'),
    ],
  }],
  brack: [{
    lines: [
      { t: ['I am a fisherman. I answer to the sea and nobody else.', 'Tôi là dân chài. Tôi chỉ nghe lời biển cả, không nghe ai khác.'], more: [say('brack:smile', 'And to Vera, when the bill comes.', 'À, nghe cả bà Vera nữa, mỗi khi tới ngày trả tiền.')] },
      { t: ['When the light went out I was a mile off shore, hauling nets.', 'Lúc đèn tắt tôi đang ở ngoài khơi cả dặm, kéo lưới.'], more: [say('brack:angry', 'Eleven forty, black as tar, and me alone out there. A terrible thing.', 'Mười một giờ bốn mươi, trời đen như mực, mình tôi ngoài đó. Sợ lắm chứ.')] },
      { t: ['Orin? Best friend I ever had. I have not seen him since Sunday.', 'Orin à? Bạn thân nhất đời tôi. Từ Chủ nhật tới giờ tôi chưa gặp lão.'], more: [say('brack:sad', 'We learned to sail in the same leaky tub. If harm came to him…', 'Hai đứa học lái trên cùng một con thuyền thủng. Nếu lão có mệnh hệ gì…')] },
    ], at: 1, with: ['tide'],
    win: [
      say('juno', 'At eleven forty the harbour was dry mud, Captain. Your boat could not have moved an inch.', 'Mười một giờ bốn mươi bến chỉ toàn bùn, thưa Thuyền trưởng. Thuyền của ông không nhúc nhích nổi một tấc.'),
      say('brack:shock', 'Blast that tide table!', 'Trời đánh cái bảng thuỷ triều!'),
      say('brack:sad', 'All right. Dr. Finch pays me to carry a crate to the mainland at dawn. Books, he says. I rolled it down the pier at a quarter to twelve, saw the boathouse standing open, snapped the padlock shut like a good neighbour and went up to the inn for my money.', 'Thôi được. Tiến sĩ Finch thuê tôi chở một cái thùng vào đất liền lúc rạng sáng. Ông ta bảo là sách. Mười hai giờ kém mười lăm tôi lăn thùng ra bến, thấy nhà thuyền mở toang nên tiện tay bấm ổ khoá lại, rồi lên quán lấy tiền.'),
      say('brack', 'Open the crate if you like. I have had enough of secrets.', 'Cô muốn thì cứ mở thùng ra. Tôi chán giấu giếm lắm rồi.'),
    ],
  }],
  tilly: [{
    lines: [
      { t: ['Grandpa lit the lamp at sunset, like always. I went to bed at nine.', 'Ông thắp đèn lúc hoàng hôn như mọi ngày. Chín giờ cháu đi ngủ.'], more: [say('tilly', 'He hums while he does it. It is always the same song, about a whale.', 'Vừa thắp ông vừa ngân nga. Lúc nào cũng bài hát về con cá voi.')] },
      { t: ['The keys never leave his belt. Not ever.', 'Chùm chìa khoá không bao giờ rời thắt lưng ông. Không bao giờ ạ.'], more: [say('tilly:sad', 'N-never. Why do you ask?', 'Kh-không bao giờ. Sao cô hỏi vậy ạ?')] },
      { t: ['He would never let the light go out. Something awful has happened!', 'Ông không đời nào để đèn tắt. Chắc có chuyện gì khủng khiếp rồi!'], more: [say('tilly:sad', 'The mail steamer passes at six, with sixty people on board. Please hurry!', 'Sáu giờ sáng tàu thư sẽ đi ngang, trên tàu có sáu mươi người. Cô nhanh lên với ạ!')] },
    ], at: 1, with: ['log'],
    win: [
      say('juno', 'Your grandfather wrote that his keys were missing all Tuesday afternoon.', 'Ông cháu ghi rằng cả chiều thứ Ba không thấy chùm chìa khoá đâu.'),
      say('tilly:shock', '…', '…'),
      say('tilly:sad', 'It was me. Dr. Finch wanted to sketch the lens. He said he would write me a letter for the sailing school. I lent him the keys for one hour. Only one hour!', 'Là cháu ạ. Tiến sĩ Finch muốn vẽ thấu kính. Ông ấy hứa viết thư giới thiệu cháu vào trường hàng hải. Cháu cho mượn chìa khoá đúng một tiếng. Chỉ một tiếng thôi!'),
      say('juno:smile', 'Telling me took courage. That hour may be the most important one of the week.', 'Cháu dám nói ra là dũng cảm lắm. Một tiếng đó có khi lại là chìa khoá của cả vụ này.'),
    ],
  }],
  finch: [{
    lines: [
      { t: ['I came to Fogbell for the seabirds. Marvellous puffins.', 'Tôi đến đảo Fogbell để ngắm chim biển. Chim hải âu rụt cổ ở đây tuyệt lắm.'], more: [say('finch', 'A museum director needs his holidays too.', 'Giám đốc bảo tàng cũng cần nghỉ phép chứ.')] },
      { t: ['I have never set foot in the lamp room.', 'Tôi chưa từng đặt chân vào phòng đèn.'], more: [say('finch:angry', 'All those stairs? With my knees? Never.', 'Leo ngần ấy bậc thang với đôi đầu gối này ư? Không bao giờ.')] },
      { t: ['Last night I was in my room, writing letters until one.', 'Đêm qua tôi ở trong phòng viết thư đến một giờ sáng.'], more: [say('finch', 'Mrs. Vera will tell you. She complains about my ink.', 'Bà Vera làm chứng được. Bà ấy cứ phàn nàn về lọ mực của tôi.')] },
    ], at: 1, with: ['ink', 'keys'],
    win: [
      say('juno', 'Tilly lent you the keys on Tuesday, and there is a violet thumbprint on the lens frame.', 'Hôm thứ Ba ông đã mượn chìa khoá của Tilly, và trên khung thấu kính có dấu tay mực tím.'),
      say('finch:shock', 'Ah. Well. Perhaps I did go up. Once. To sketch.', 'À… ờ… Có lẽ tôi có lên đó. Một lần. Để vẽ thôi.'),
    ],
  }, {
    lines: [
      { t: ['I admired the lens on Tuesday, for an hour. What of it?', 'Hôm thứ Ba tôi ngắm thấu kính một tiếng. Thì đã sao?'], more: [say('finch', 'It is the finest crystal in the northern seas. Anyone would look.', 'Đó là khối pha lê đẹp nhất vùng biển phía bắc. Ai mà chẳng muốn ngắm.')] },
      { t: ['The Heart was perfect when I left, and nobody has touched it since.', 'Lúc tôi về, Trái Tim vẫn hoàn hảo, và từ đó chẳng ai đụng vào.'], more: [say('finch:smile', 'Perfect! Clear as spring water.', 'Hoàn hảo! Trong như nước suối.')] },
      { t: ['As for copies or crates, I have ordered nothing and shipped nothing.', 'Còn bản sao hay thùng hàng gì đó, tôi chẳng đặt và cũng chẳng gửi gì hết.'], more: [say('finch:angry', 'Show me one piece of paper that says otherwise!', 'Cô có tờ giấy nào chứng minh ngược lại thì đưa ra đây!')] },
    ], at: 2, with: ['receipt', 'crate'],
    near: { clue: 'heart', say: [say('juno', 'The Heart up there is glass, full of bubbles.', 'Trái Tim trên kia là thuỷ tinh, đầy bọt khí.'), say('finch', 'Shocking! But that only proves it was swapped, not who did it.', 'Kinh khủng thật! Nhưng thế chỉ chứng tỏ nó bị tráo, chứ đâu cho biết ai tráo.'), say('juno', '(He has a point. I need something that ties the copy to him.)', '(Ông ta nói đúng. Mình cần thứ gì gắn bản sao đó với ông ta.)')] },
    win: [
      say('juno', 'You burned the receipt, Doctor, but not well enough. “One glass copy. Paid in full, A. Fin…”', 'Ông đã đốt hoá đơn, thưa Tiến sĩ, nhưng đốt chưa kỹ. “Một bản sao thuỷ tinh. Đã trả đủ, A. Fin…”'),
      say('finch:sad', '…My museum closes at the end of the month. Forty years of work. One crystal in a glass case, and the crowds would have come back.', '…Cuối tháng này bảo tàng của tôi đóng cửa. Bốn mươi năm gầy dựng. Chỉ cần một khối pha lê trong tủ kính là khách sẽ quay lại.'),
      say('finch:shock', 'But I never hurt the keeper! I heard the light was out and I was as frightened as anyone. I do not know where he is!', 'Nhưng tôi không hề hại ông gác đèn! Nghe tin đèn tắt tôi cũng hoảng như mọi người. Tôi thật sự không biết ông ấy ở đâu!'),
      say('juno', '(He is telling the truth. So who put out the light, and where is Orin?)', '(Ông ta nói thật. Vậy ai đã tắt đèn, và ông Orin đang ở đâu?)'),
    ],
  }],
};

export const INTRO: Line[] = [
  say('', 'Fogbell Island. One in the morning. For the first time in ninety years, the lighthouse is dark.', 'Đảo Fogbell, một giờ sáng. Lần đầu tiên sau chín mươi năm, ngọn hải đăng tắt lịm.'),
  say('tilly:sad', 'Detective Juno! Thank goodness you were staying in the village. My grandpa Orin is the keeper, and he has vanished!', 'Thám tử Juno! May mà cô đang nghỉ ở trong làng. Ông Orin của cháu là người gác đèn, ông biến mất rồi ạ!'),
  say('juno', 'Slowly, Tilly. When did the light go out?', 'Từ từ nào Tilly. Đèn tắt lúc nào?'),
  say('tilly', 'Before midnight. And the mail steamer Aurora passes the reef at six, with sixty people on board. Without the light…', 'Trước nửa đêm ạ. Sáu giờ sáng tàu thư Aurora sẽ đi ngang bãi đá ngầm, trên tàu có sáu mươi người. Nếu không có đèn…'),
  say('juno', 'Then we have five hours to find your grandfather and light that lamp.', 'Vậy ta có năm tiếng để tìm ông cháu và thắp lại ngọn đèn đó.'),
  say('juno:smile', '(Everyone on this island is hiding something. I will search each room, then compare what people say with what I find.)', '(Ai trên đảo này cũng đang giấu điều gì đó. Mình sẽ lục soát từng nơi, rồi đối chiếu lời họ nói với những gì tìm được.)'),
];

export interface Spot { id: string; x: number; y: number; r: number; n: L }
export const PLACES: Record<Place, { n: L; spots: Spot[]; people: { id: Suspect | 'orin'; x: number; y: number; s: number }[] }> = {
  lamp: { n: ['Lamp room', 'Phòng đèn'], people: [{ id: 'tilly', x: 660, y: 468, s: 1.05 }], spots: [
    { id: 'heart', x: 400, y: 215, r: 62, n: ['Great lens', 'Thấu kính lớn'] }, { id: 'ink', x: 306, y: 318, r: 30, n: ['Brass frame', 'Khung đồng'] }, { id: 'valve', x: 445, y: 405, r: 34, n: ['Oil valve', 'Van dầu'] },
    { id: 'clock', x: 238, y: 448, r: 32, n: ['Fallen clock', 'Đồng hồ rơi'] }, { id: 'desk', x: 100, y: 370, r: 50, n: ['Desk drawer', 'Ngăn kéo bàn'] }, { id: 'plaque', x: 108, y: 175, r: 40, n: ['Brass plaque', 'Tấm biển đồng'] }] },
  inn: { n: ['Gull Inn', 'Quán Hải Âu'], people: [{ id: 'vera', x: 220, y: 360, s: 1 }, { id: 'finch', x: 700, y: 466, s: 1.08 }], spots: [
    { id: 'guest', x: 335, y: 338, r: 32, n: ['Guest book', 'Sổ khách'] }, { id: 'receipt', x: 517, y: 322, r: 38, n: ['Fireplace', 'Lò sưởi'] }, { id: 'boots', x: 432, y: 425, r: 32, n: ['Sea boots', 'Đôi ủng'] }, { id: 'photo', x: 517, y: 130, r: 38, n: ['Old photograph', 'Bức ảnh cũ'] }] },
  pier: { n: ['The pier', 'Bến thuyền'], people: [{ id: 'brack', x: 430, y: 470, s: 1.05 }], spots: [
    { id: 'tide', x: 300, y: 270, r: 36, n: ['Tide table', 'Bảng thuỷ triều'] }, { id: 'crate', x: 575, y: 415, r: 46, n: ['Crate', 'Thùng hàng'] }, { id: 'flags', x: 190, y: 160, r: 40, n: ['Flag chart', 'Bảng cờ hiệu'] }, { id: 'door', x: 105, y: 345, r: 52, n: ['Boathouse door', 'Cửa nhà thuyền'] }] },
  boat: { n: ['Boathouse', 'Nhà thuyền'], people: [{ id: 'orin', x: 400, y: 440, s: 1.1 }], spots: [] },
};

export const DRAWER = [1, 8, 7, 4];
export const FLAGS = ['A', 'B', 'E', 'G', 'L', 'O'] as const;
export const PADLOCK = ['B', 'E', 'L', 'L'];

export interface Question { t: L; options: L[]; right: number; wrong: Line[]; yes: Line[] }
export const DEDUCTION: Question[] = [
  { t: ['Who swapped the Heart of the lens for a copy?', 'Ai đã tráo Trái Tim của thấu kính?'], options: [['Captain Brack', 'Thuyền trưởng Brack'], ['Dr. Finch', 'Tiến sĩ Finch'], ['Tilly', 'Tilly'], ['Vera', 'Bà Vera']], right: 1,
    wrong: [say('juno:sad', '(No. Whose name is on the receipt for the copy?)', '(Không phải. Hoá đơn mua bản sao mang tên ai nhỉ?)')], yes: [say('juno', 'Dr. Finch. On Tuesday, with borrowed keys and a copy made of glass.', 'Tiến sĩ Finch. Hôm thứ Ba, bằng chìa khoá mượn và một bản sao thuỷ tinh.')] },
  { t: ['Who put out the light at 11:40?', 'Ai đã tắt đèn lúc 11:40?'], options: [['Dr. Finch, to hide the theft', 'Tiến sĩ Finch, để che giấu vụ trộm'], ['The storm', 'Cơn bão'], ['Orin, the keeper himself', 'Chính ông Orin gác đèn']], right: 2,
    wrong: [say('juno:sad', '(That does not fit. The valve was closed carefully, by someone who knew the lamp…)', '(Không khớp. Van được khoá cẩn thận, bởi người hiểu rõ ngọn đèn…)')], yes: [say('juno', 'Orin himself. The false crystal bent the beam towards the reef. “A dark light is safer than a lying one.”', 'Chính ông Orin. Khối pha lê giả làm tia sáng chiếu lệch vào đá ngầm. “Đèn tắt còn an toàn hơn đèn nói dối.”')] },
  { t: ['Where is Orin now?', 'Bây giờ ông Orin ở đâu?'], options: [['On the mainland', 'Trong đất liền'], ['Hiding at the inn', 'Trốn ở quán trọ'], ['Locked in the boathouse', 'Bị khoá trong nhà thuyền'], ['Out at sea', 'Ngoài biển']], right: 2,
    wrong: [say('juno:sad', '(No boat could leave before two. And the log says where he went to look…)', '(Trước hai giờ không thuyền nào ra được. Mà nhật ký có ghi ông ấy định đi đâu…)')], yes: [
      say('juno:shock', 'The boathouse! He ran down for the old spare crystal, and Captain Brack snapped the padlock shut behind him. Nobody meant any harm. Nobody even knew!', 'Nhà thuyền! Ông ấy chạy xuống lấy khối dự phòng cũ, và Thuyền trưởng Brack bấm khoá ngay sau lưng. Chẳng ai cố ý. Thậm chí chẳng ai biết!'),
      say('brack:shock', 'I locked in my best friend?! The padlock is set with signal flags. The word is the thing you hear in the fog, four letters. My hands are shaking, you do it!', 'Tôi nhốt bạn thân của mình ư?! Ổ khoá dùng cờ hiệu. Mật mã là thứ ta nghe thấy trong sương mù, tiếng Anh, bốn chữ cái. Tay tôi run quá, cô mở giùm tôi!'),
    ] },
];

export const RESCUE: Line[] = [
  say('orin:smile', 'Took you long enough! I have been shouting at crabs for four hours.', 'Lâu quá đấy! Tôi hét với lũ cua suốt bốn tiếng rồi.'),
  say('tilly:sad', 'Grandpa!', 'Ông ơi!'),
  say('orin', 'Hush now, little gull. What time is it?', 'Nín đi, chim hải âu nhỏ của ông. Mấy giờ rồi?'),
  say('juno', 'Half past five. We have the real Heart, and the Aurora is half an hour away.', 'Năm rưỡi. Chúng tôi có Trái Tim thật rồi, còn tàu Aurora nửa tiếng nữa sẽ tới.'),
  say('orin:shock', 'Then up the stairs, all of you! The mirrors were knocked about when I ran. Turn them until the beam reaches the ship.', 'Vậy lên cầu thang mau, tất cả! Lúc chạy tôi va lệch hết gương rồi. Xoay chúng cho tới khi tia sáng chiếu tới con tàu.'),
];
export type Ending = 'told' | 'trust' | 'secret';
export function finale(choose: (e: Ending) => void): Line[] {
  return [
    say('', 'White light sweeps over the reef. Far out in the dark, a ship’s horn answers. Once. Twice. The Aurora turns, and sails safely by.', 'Ánh sáng trắng quét qua bãi đá ngầm. Ngoài khơi tối thẳm, tiếng còi tàu đáp lại. Một hồi. Hai hồi. Tàu Aurora đổi hướng và bình yên đi qua.'),
    say('brack:smile', 'Sixty souls. Ha! Look at her go!', 'Sáu mươi mạng người. Ha! Nhìn con tàu kìa!'),
    say('finch:sad', 'I wanted people to look at something beautiful. I almost… I will tell the constable everything myself.', 'Tôi chỉ muốn mọi người được ngắm một thứ đẹp đẽ. Vậy mà suýt nữa… Tôi sẽ tự khai hết với cảnh sát.'),
    say('orin', 'One thing still puzzles me, detective. My lamp room is always locked. How did the doctor get in?', 'Còn một điều tôi chưa hiểu, thám tử. Phòng đèn lúc nào cũng khoá. Làm sao ông tiến sĩ vào được?'),
    ask('tilly:sad', '(Tilly looks at you. She has gone very pale.)', '(Tilly nhìn bạn. Mặt cô bé tái nhợt.)', [
      { t: ['“Tilly lent him your keys.”', '“Tilly đã cho ông ta mượn chìa khoá.”'], go: () => { choose('told'); return ENDINGS.told.lines; } },
      { t: ['“I think Tilly wants to tell you something.”', '“Tôi nghĩ Tilly có điều muốn nói với ông.”'], go: () => { choose('trust'); return ENDINGS.trust.lines; } },
      { t: ['“Some locks are just old, Orin.”', '“Ổ khoá cũ rồi mà, ông Orin.”'], go: () => { choose('secret'); return ENDINGS.secret.lines; } },
    ]),
  ];
}
export const ENDINGS: Record<Ending, { n: L; lines: Line[] }> = {
  told: { n: ['The Plain Truth', 'Sự thật trần trụi'], lines: [
    say('orin:sad', 'My own granddaughter…', 'Cháu gái của chính tôi…'),
    say('tilly:sad', 'I am sorry, Grandpa. I was going to tell you.', 'Cháu xin lỗi ông. Cháu định sẽ kể với ông mà.'),
    say('', 'They made peace before the week was over. But all her life Tilly wished that she had been the one to say it.', 'Chưa hết tuần hai ông cháu đã làm lành. Nhưng cả đời Tilly vẫn ước giá như chính mình nói ra điều đó.')] },
  trust: { n: ['The Brave Light', 'Ngọn đèn dũng cảm'], lines: [
    say('tilly:sad', 'It was me, Grandpa. I lent him your keys. I wanted to go to the sailing school so badly.', 'Là cháu, ông ơi. Cháu cho ông ấy mượn chìa khoá. Cháu muốn vào trường hàng hải quá.'),
    say('orin', '…', '…'),
    say('orin:smile', 'A dark light is safer than a lying one. You chose to shine, little gull. I will write that letter for you myself.', 'Đèn tắt còn an toàn hơn đèn nói dối. Còn cháu đã chọn toả sáng, chim hải âu nhỏ. Lá thư giới thiệu đó, ông sẽ tự tay viết.'),
    say('', 'Six years later the Aurora had a new captain. She hums while she steers. It is always the same song, about a whale.', 'Sáu năm sau, tàu Aurora có thuyền trưởng mới. Cô vừa lái vừa ngân nga. Lúc nào cũng bài hát về con cá voi.')] },
  secret: { n: ['A Small Secret', 'Bí mật nhỏ'], lines: [
    say('orin', 'Hm. Old locks. I suppose so.', 'Hừm. Khoá cũ. Chắc là vậy.'),
    say('tilly', 'Thank you, detective…', 'Cháu cảm ơn cô…'),
    say('', 'Orin changed the lock the next morning. He left the new key on Tilly’s pillow, and never said why.', 'Sáng hôm sau ông Orin thay ổ khoá. Ông đặt chiếc chìa mới lên gối Tilly và không bao giờ nói lý do.')] },
};
