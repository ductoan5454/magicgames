import type { Locale } from './i18n';

/**
 * Introductions for the categories that have enough games to be worth finding in search.
 * They describe what is really in the catalogue; a description typed by the admin always wins.
 * Written for the two languages that have their own URLs (en, vi); other interface languages show English.
 */
const COPY: Record<string, { en: string; vi: string }> = {
  action: {
    en: 'Fast games where timing decides everything: dodge, aim and survive as the pace climbs. Fight through a long night of creatures, duel rival archers or outgrow the other worms in the arena. Rounds are short, controls take seconds to learn, and most games work with one finger on a phone.',
    vi: 'Game hành động nhịp nhanh, thắng thua nằm ở phản xạ: né đòn, ngắm bắn và trụ lại khi tốc độ tăng dần. Bạn có thể sinh tồn qua một đêm đầy quái vật, đấu cung với đối thủ hoặc tranh tài trong đấu trường. Mỗi ván ngắn, dễ làm quen và phần lớn chơi được bằng một ngón tay trên điện thoại.',
  },
  arcade: {
    en: 'Simple rules, quick rounds and a high score to beat. Our arcade games range from snake, brick breaking and falling blocks to neon racing, air hockey and space shooting. Each one starts in seconds in your browser and gets harder the longer you last.',
    vi: 'Luật đơn giản, ván chơi nhanh và luôn có kỷ lục để vượt qua. Nhóm game arcade có rắn săn mồi, phá gạch, xếp khối, đua xe neon, khúc côn cầu bàn và bắn phi thuyền. Game mở trong vài giây ngay trên trình duyệt và càng chơi lâu càng khó.',
  },
  'board-games': {
    en: 'Classic board games without the box: chess, checkers, reversi, four in a row, five in a row, dominoes, Ludo, Xiangqi and the Vietnamese game Ô Ăn Quan. Play against the computer, and in many of them challenge a friend on the same device.',
    vi: 'Các trò chơi cờ quen thuộc ngay trên trình duyệt: cờ vua, cờ tướng, cờ caro, cờ đam, cờ lật, cờ cá ngựa, domino và ô ăn quan. Bạn đấu với máy, và ở nhiều game có thể rủ bạn bè chơi hai người trên cùng một thiết bị.',
  },
  'brain-games': {
    en: 'Give your memory, logic and vocabulary a workout. Choose from sudoku, picture logic, minesweeping, word search, tile matching, water sorting and sliding puzzles. There is no rush in most of them, so they fit a short break as well as a quiet evening.',
    vi: 'Rèn trí nhớ, tư duy logic và vốn từ với sudoku, đố hình pixel, dò mìn, tìm từ, ghép cặp, xếp màu nước và xếp số trượt. Phần lớn game không ép thời gian, hợp để chơi vài phút giải lao hoặc thư giãn buổi tối.',
  },
  'card-games': {
    en: 'Card games to play alone or against the computer: Klondike, spider, pyramid and free-cell solitaire, plus Tiến Lên, the climbing game loved across Vietnam. Everything is free and just for fun, with no betting and no money involved.',
    vi: 'Game bài chơi một mình hoặc đấu với máy: Solitaire cổ điển, Spider, FreeCell, xếp bài kim tự tháp và Tiến Lên miền Nam. Tất cả đều miễn phí và chỉ để giải trí, không cá cược, không dùng tiền.',
  },
  casual: {
    en: 'Easy to pick up, easy to put down. These casual games need no tutorial: pop bubbles, merge planets, stack slices, sort passengers, bowl a frame or bake a cake. They load fast, play well on phones and never ask you to install anything.',
    vi: 'Game nhẹ nhàng, mở ra là chơi được ngay: bắn bong bóng, gộp hành tinh, xếp tháp, đưa khách lên xe, ném bowling hay mở tiệm bánh. Game tải nhanh, chơi tốt trên điện thoại và không bắt bạn cài đặt gì.',
  },
  'classic-games': {
    en: 'The games everybody knows, rebuilt for the browser with clean graphics and touch controls: snake, minesweeper, falling blocks, brick breaker, solitaire, chess, dominoes, sea battle and darts. The rules are the ones you remember.',
    vi: 'Những trò chơi ai cũng từng biết, làm mới với hình ảnh gọn đẹp và điều khiển cảm ứng: rắn săn mồi, dò mìn, xếp gạch, phá gạch, Solitaire, cờ vua, cờ tướng, bắn tàu, ô ăn quan. Luật chơi vẫn đúng như bạn nhớ.',
  },
  educational: {
    en: 'Learning that feels like play: count fruit with a rabbit, trace letters, spell words for a train, fly a rocket with mental maths, read a clock, pay at the market, plan a robot’s path and sort waste. Lessons are short, wrong answers can be tried again and there is no timer.',
    vi: 'Vừa chơi vừa học: đếm quả cùng thỏ, tập viết chữ, ghép vần cho tàu chạy, tính nhẩm cho tên lửa bay, xem đồng hồ, đi chợ tính tiền, xếp lệnh cho robot và phân loại rác. Bài ngắn, sai thì được thử lại và không tính giờ.',
  },
  'endless-runner': {
    en: 'How far can you go before you crash? Race a comet down a space track, steer a wisp through a winding cave or bounce ever higher into the sky. There is no finish line, only rising speed and your own best score.',
    vi: 'Bạn đi được bao xa trước khi va chạm? Lái sao chổi trên đường đua vũ trụ, đưa đốm sáng xuyên hang động hoặc nhảy cao mãi lên bầu trời. Không có vạch đích, chỉ có tốc độ tăng dần và kỷ lục của chính bạn.',
  },
  family: {
    en: 'Games that children, parents and grandparents can enjoy together: Ludo, snakes-and-ladders style dice races, jigsaws, memory cards, dominoes, picture words and colouring by number. The rules are simple and the pace is gentle.',
    vi: 'Game cho cả nhà cùng chơi: cờ cá ngựa, leo thang, ghép hình, lật thẻ trí nhớ, domino, đuổi hình bắt chữ và tô màu theo số. Luật đơn giản, nhịp chơi nhẹ nhàng, hợp với cả trẻ em lẫn người lớn tuổi.',
  },
  'hyper-casual': {
    en: 'One tap, one goal, one more try. Hyper casual games take a single idea, such as swinging, stacking, colour matching or slicing, and make it surprisingly hard to stop. Perfect for a minute in a queue or on the bus.',
    vi: 'Một chạm, một mục tiêu, rồi lại muốn chơi thêm lượt nữa. Game hyper casual chỉ xoay quanh một ý tưởng như đu dây, xếp tháp, nhảy theo màu hay chém khối nhưng rất cuốn. Hợp để chơi một phút khi xếp hàng hoặc đi xe buýt.',
  },
  'io-games': {
    en: 'Grow, claim territory and top the leaderboard in games inspired by the .io style. Be the biggest worm in the arena, paint the map with your ink or swallow a whole city. You play against computer rivals, so there is no waiting for a match.',
    vi: 'Lớn dần, chiếm lãnh thổ và leo lên đầu bảng xếp hạng theo phong cách game .io. Làm chú sâu to nhất đấu trường, tô mực khắp bản đồ hoặc nuốt cả thành phố. Đối thủ do máy điều khiển nên bạn vào chơi ngay, không phải chờ ghép trận.',
  },
  kids: {
    en: 'Bright, simple games for younger players: first numbers and letters, telling the time, spotting differences, sorting shelves and gentle arcade fun. They need no reading to get started, work with one finger, and a grown-up can join in at any time.',
    vi: 'Game tươi vui, dễ hiểu cho các bé: làm quen con số và chữ cái, xem đồng hồ, tìm điểm khác nhau, xếp đồ lên kệ và vài trò phản xạ nhẹ nhàng. Bé chơi bằng một ngón tay, chưa cần đọc nhiều, ba mẹ có thể chơi cùng bất cứ lúc nào.',
  },
  mahjong: {
    en: 'Relaxing tile matching in the mahjong tradition. Clear layered layouts by pairing free tiles, link matching tiles along a short path or collect sets of three in a tray. Hints and undo are there whenever you get stuck.',
    vi: 'Game ghép quân thư giãn theo kiểu mạt chược. Dọn các chồng quân bằng cách ghép cặp quân tự do, nối hai hình giống nhau bằng đường đi ngắn hoặc gom đủ bộ ba vào khay. Khi bí, bạn có thể dùng gợi ý và hoàn tác.',
  },
  'math-games': {
    en: 'Practise maths by using it: add fruit, work through the times tables on the way to Saturn, set a clock, give change at a market stall or choose the best gate for a running crowd. Start with counting to five and go as far as division.',
    vi: 'Luyện toán bằng cách dùng toán: cộng trái cây, thuộc bảng nhân trên đường tới Sao Thổ, vặn kim đồng hồ, trả lại tiền thừa ở sạp hàng hoặc chọn cổng phép tính có lợi nhất. Bắt đầu từ đếm đến năm và đi tới phép chia.',
  },
  'number-games': {
    en: 'For people who enjoy numbers without the homework: sudoku in three difficulties, merging tiles, sliding number puzzles and picture logic. Thinking a few steps ahead pays off far more than guessing.',
    vi: 'Dành cho người thích con số mà không phải làm bài tập: sudoku ba mức độ, gộp ô số, xếp số trượt và đố hình theo số. Tính trước vài bước luôn hiệu quả hơn đoán mò.',
  },
  physics: {
    en: 'Things roll, bounce, swing and topple just as you would expect, and that is the challenge. Balance a wobbly car over hills, drop planets into a jar, build a tower or time a perfect swing between lanterns.',
    vi: 'Mọi thứ lăn, nảy, đu và đổ đúng theo vật lý, và đó chính là thử thách. Giữ thăng bằng chiếc xe qua đồi, thả hành tinh vào lọ, xây tháp hoặc canh đúng lúc để đu giữa các lồng đèn.',
  },
  puzzle: {
    en: 'Our biggest collection for problem solvers: 2048-style merging, sudoku, water sorting, block fitting, pipe turning, jigsaws, parking jams, word puzzles and more. Many include hints or undo, so a hard level never has to end your session.',
    vi: 'Nhóm game giải đố lớn nhất trên Magic Games: gộp số kiểu 2048, sudoku, xếp màu nước, xếp khối, xoay ống nước, ghép hình, giải cứu bãi đỗ xe, đố chữ và nhiều game khác. Nhiều game có gợi ý hoặc hoàn tác để bạn không bị kẹt lâu ở một màn.',
  },
  racing: {
    en: 'Take the wheel in the browser: drift 3D karts for nitro, throw snacks at rivals in an item race, slide through neon circuits, push a futuristic ship to its limits or keep a bouncy car upright over endless hills. Play with the keyboard on a computer or with touch on a phone where supported.',
    vi: 'Cầm lái ngay trên trình duyệt: drift xe kart 3D để tích nitro, đua đạo cụ với đối thủ, ôm cua trên đường đua neon, điều khiển phi thuyền tốc độ cao hoặc giữ chiếc xe nhún nhảy không lật trên những ngọn đồi vô tận. Chơi bằng bàn phím trên máy tính, hoặc cảm ứng ở những game có hỗ trợ.',
  },
  shooting: {
    en: 'Aim carefully or react quickly. Defend your starfighter against waves of raiders, read the wind in an archery duel or hold your breath for a perfect bullseye. No blood and no complicated controls, just good aim.',
    vi: 'Ngắm thật chuẩn hoặc phản xạ thật nhanh. Lái phi thuyền chống các đợt tấn công, tính hướng gió khi đấu cung hoặc giữ tay thật vững để bắn trúng hồng tâm. Điều khiển đơn giản, quan trọng nhất là ngắm đúng.',
  },
  solitaire: {
    en: 'Four patience games in one place: classic Klondike with draw one or draw three, spider with up to four suits, free cell with every card face up, and pyramid, where pairs add up to 13. Undo as often as you like.',
    vi: 'Bốn kiểu xếp bài một người ở cùng một nơi: Klondike cổ điển rút 1 hoặc 3 lá, Spider tối đa bốn chất, FreeCell với mọi lá bài đều ngửa và kim tự tháp ghép cặp tổng 13. Bạn có thể hoàn tác khi đi nhầm.',
  },
  space: {
    en: 'Leave Earth for a few minutes: defend a starfighter, race a comet between obstacles or push a hovering racer to top speed. Different kinds of game with one thing in common: speed and a sky full of stars.',
    vi: 'Rời Trái Đất vài phút: lái phi thuyền chiến đấu, đua sao chổi giữa chướng ngại vật hoặc tăng tốc cùng phi thuyền đua. Mỗi game một kiểu chơi, điểm chung là tốc độ và bầu trời đầy sao.',
  },
  sports: {
    en: 'Quick sports you can play sitting down: penalty shoot-outs, basketball flicks, ten-pin bowling, 8-ball pool, mini golf, archery, darts and air hockey. Swipe or aim with the mouse and finish a match in minutes.',
    vi: 'Chơi thể thao mà không cần rời ghế: sút luân lưu, ném bóng rổ, bowling, bi-a 8 bóng, golf mini, bắn cung, phi tiêu và khúc côn cầu bàn. Vuốt hoặc ngắm bằng chuột, mỗi trận chỉ mất vài phút.',
  },
  strategy: {
    en: 'Think before you move. Outplay the computer in chess, Xiangqi, checkers and reversi, hold a line of towers, claim territory or make the choices that keep a kingdom together. Several games offer three difficulty levels.',
    vi: 'Nghĩ kỹ trước khi đi. Đấu trí với máy ở cờ vua, cờ tướng, cờ đam, cờ lật; dựng tháp phòng thủ, chiếm lãnh thổ hoặc đưa ra quyết định để giữ vững vương quốc. Nhiều game có ba mức độ khó.',
  },
  'two-player': {
    en: 'One screen, two players. Challenge a friend or relative on the same phone or computer at chess, Xiangqi, checkers, reversi, four in a row, pool and dice races. Nobody around? The computer is ready to play too.',
    vi: 'Một màn hình, hai người chơi. Thách đấu bạn bè hoặc người thân trên cùng điện thoại hay máy tính với cờ vua, cờ tướng, ô ăn quan, cờ đam, cờ lật, bi-a và leo thang. Không có ai chơi cùng thì đấu với máy.',
  },
  'word-games': {
    en: 'Guess the hidden five-letter word, search a letter grid or work out a phrase from pictures. Our word games come with both English and Vietnamese word sets, which makes them a pleasant way to practise a language.',
    vi: 'Đoán từ bí ẩn trong sáu lượt, tìm từ trong bảng chữ hoặc đuổi hình bắt chữ. Các game chữ có cả bộ từ tiếng Việt và tiếng Anh, vừa chơi vừa ôn vốn từ.',
  },
};

export function categoryCopy(locale: Locale, slug: string): string | null {
  const c = COPY[slug];
  return c ? (locale === 'vi' ? c.vi : c.en) : null;
}
export const CATEGORY_COPY_FOR_TESTS = COPY;
