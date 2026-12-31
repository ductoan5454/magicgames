import type { Locale } from './i18n';

export type Hub = 'popular' | 'new' | 'originals' | 'featured' | 'categories';
export interface HubCopy { title: string; description: string; intro: string }

/**
 * Search title, snippet and introduction of the list pages, for the two languages with their own URLs.
 * Only claims that stay true as the catalogue grows: no counts, no update frequency.
 */
const COPY: Record<Hub, { en: HubCopy; vi: HubCopy }> = {
  popular: {
    en: {
      title: 'Most Played Free Online Games',
      description: 'The browser games people play most on Magic Games, ranked by real plays. Free, no download and no account: pick one and start.',
      intro: 'The order comes from real plays on this site, so the games at the top are the ones people actually open. Everything runs in the browser on a phone or a computer, free and without an account.',
    },
    vi: {
      title: 'Game hay được chơi nhiều nhất, miễn phí',
      description: 'Những game online được chơi nhiều nhất tại Magic Games, xếp theo lượt chơi thật. Miễn phí, không cần tải, không cần tài khoản.',
      intro: 'Chưa biết chơi gì thì bắt đầu từ đây: danh sách xếp theo lượt chơi thật trên trang, game càng nhiều người mở càng đứng trên. Tất cả chạy ngay trên trình duyệt điện thoại hoặc máy tính, miễn phí và không cần tài khoản.',
    },
  },
  new: {
    en: {
      title: 'New Free Online Games to Play Now',
      description: 'The latest free browser games on Magic Games, newest first. Play on your phone or computer with no download and no account.',
      intro: 'The latest arrivals come first. Each game is checked before it goes live, has its rules and controls written out on its page, and starts in the browser with nothing to install.',
    },
    vi: {
      title: 'Game mới nhất – Chơi miễn phí, không cần tải',
      description: 'Game online mới nhất tại Magic Games, xếp từ mới đến cũ. Chơi miễn phí trên điện thoại hoặc máy tính, không cần tải hay đăng ký.',
      intro: 'Game mới đăng nằm ở đầu danh sách. Mỗi game đều được kiểm tra trước khi đăng, có sẵn luật chơi và cách điều khiển bằng tiếng Việt, mở trên trình duyệt là chơi được ngay.',
    },
  },
  originals: {
    en: {
      title: 'Original Games Made by Magic Games',
      description: 'Free browser games made by Magic Games: board games, puzzles, arcade and learning games. No download, no account.',
      intro: 'These games are our own work, written for this site: board games such as Ô Ăn Quan and five in a row, puzzles, arcade games and learning games for children. They start quickly and work with touch, mouse or keyboard.',
    },
    vi: {
      title: 'Game do Magic Games tự làm, chơi miễn phí',
      description: 'Game do chính Magic Games làm: ô ăn quan, cờ caro, nối hình, giải đố và game cho bé học. Miễn phí, không cần tải, có tiếng Việt.',
      intro: 'Đây là những game do Magic Games tự làm: từ ô ăn quan, cờ caro, nối hình đến game giải đố, arcade và game cho bé vừa học vừa chơi. Game mở nhanh, chơi được bằng cảm ứng, chuột hoặc bàn phím.',
    },
  },
  featured: {
    en: {
      title: 'Featured Free Online Games',
      description: 'Free browser games picked by the Magic Games team. No download and no account: open one and play.',
      intro: 'Games picked by the Magic Games team as a good place to start. All of them are free and run in the browser.',
    },
    vi: {
      title: 'Game nổi bật nên chơi thử, miễn phí',
      description: 'Những game do đội ngũ Magic Games chọn để bạn chơi thử trước. Miễn phí, không cần tải, không cần tài khoản.',
      intro: 'Những game do đội ngũ Magic Games chọn, hợp để chơi thử đầu tiên. Tất cả đều miễn phí và chạy ngay trên trình duyệt.',
    },
  },
  categories: {
    en: {
      title: 'Free Online Games by Category',
      description: 'Find free browser games by category: puzzle, board, two-player, mahjong, arcade, racing, kids and more. No download needed.',
      intro: 'Choose by what you feel like playing: a quiet puzzle, a board game for two on one device, a fast arcade round or something for children.',
    },
    vi: {
      title: 'Thể loại game online: giải đố, cờ, 2 người, cho bé',
      description: 'Tìm game online miễn phí theo thể loại: giải đố, cờ, 2 người chơi, nối hình, arcade, đua xe, cho bé. Không cần tải về máy.',
      intro: 'Chọn theo điều bạn đang muốn: giải đố thong thả, chơi cờ hai người trên cùng một máy, một ván arcade thật nhanh hay game cho bé.',
    },
  },
};

/** Undefined for interface languages without their own URLs: those pages keep the plain translated name. */
export function hubCopy(locale: Locale, hub: Hub): HubCopy | undefined {
  return locale === 'vi' || locale === 'en' ? COPY[hub][locale] : undefined;
}
export const HUB_COPY_FOR_TESTS = COPY;
