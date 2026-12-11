/** UI-chrome translations. Game content is authored in English; translated content is Phase 8 (see ROADMAP). */
export const LOCALES = ['en', 'vi'] as const;
export type Locale = (typeof LOCALES)[number];
export const LOCALE_COOKIE = 'mg_locale';

const en = {
  'nav.home': 'Home', 'nav.trending': 'Trending', 'nav.popular': 'Popular Games', 'nav.new': 'New Games', 'nav.featured': 'Featured Games',
  'nav.categories': 'Categories', 'nav.recent': 'Recently Played', 'nav.favorites': 'Favorites', 'nav.originals': 'Magic Games Originals',
  'nav.random': 'Random game', 'nav.menu': 'Menu', 'nav.skip': 'Skip to content',
  'search.placeholder': 'Search games…', 'search.label': 'Search games', 'search.results': 'Results for “{q}”', 'search.none': 'No games match “{q}”.',
  'search.tryOther': 'Try a different spelling or browse categories.', 'search.title': 'Search',
  'theme.label': 'Theme', 'theme.light': 'Light', 'theme.dark': 'Dark', 'theme.system': 'System', 'lang.label': 'Language',
  'auth.signIn': 'Sign in', 'auth.signUp': 'Create account', 'auth.signOut': 'Sign out', 'auth.account': 'Account', 'auth.email': 'Email',
  'auth.password': 'Password', 'auth.displayName': 'Display name', 'auth.noAccount': 'New here?', 'auth.haveAccount': 'Already have an account?',
  'auth.passwordHint': 'At least 10 characters.', 'auth.guestNote': 'No account needed to play. Sign in to sync favorites and history across devices.',
  'home.gotd': 'Game of the Day', 'home.featured': 'Featured Games', 'home.trending': 'Trending Now', 'home.mostPlayed': 'Most Played',
  'home.new': 'New Releases', 'home.continue': 'Continue Playing', 'home.originals': 'Magic Games Originals', 'home.mobile': 'Top Mobile Games',
  'home.categories': 'Popular Categories', 'home.recommended': 'Recommended For You', 'home.seeAll': 'See all', 'home.hero': 'Play Beyond Imagination',
  'home.heroSub': 'Free browser games, instantly. No downloads, no account required.', 'home.playNow': 'Play now',
  'game.play': 'Play now', 'game.loading': 'Loading game…', 'game.fullscreen': 'Fullscreen', 'game.theater': 'Theater mode', 'game.exitTheater': 'Exit theater',
  'game.pause': 'Pause', 'game.resume': 'Resume', 'game.restart': 'Restart', 'game.mute': 'Mute', 'game.unmute': 'Unmute', 'game.volume': 'Volume',
  'game.favorite': 'Add to favorites', 'game.unfavorite': 'Remove from favorites', 'game.share': 'Share', 'game.copied': 'Link copied',
  'game.report': 'Report a problem', 'game.howToPlay': 'How to play', 'game.controls': 'Controls', 'game.tips': 'Tips & strategies',
  'game.features': 'Features', 'game.about': 'About this game', 'game.related': 'More games like this', 'game.details': 'Details',
  'game.devices': 'Supported devices', 'game.developer': 'Developer', 'game.released': 'Released', 'game.plays': 'plays', 'game.play1': 'play', 'game.rating': 'Rating',
  'game.noRatings': 'No ratings yet', 'game.rate': 'Rate this game', 'game.signInToRate': 'Sign in to rate', 'game.thanks': 'Thanks for rating!',
  'game.error': 'The game failed to load.', 'game.retry': 'Try again', 'game.rotate': 'Rotate your device for the best experience.',
  'game.over': 'Score: {score}', 'game.desktop': 'Desktop', 'game.mobile': 'Mobile & tablet', 'game.new': 'New', 'game.trending': 'Trending',
  'game.original': 'Original', 'game.multiplayer': 'Multiplayer', 'game.mobileBadge': 'Mobile', 'game.categories': 'Categories', 'game.tags': 'Tags',
  'report.title': 'Report a problem', 'report.reason': 'What went wrong?', 'report.details': 'Details (optional)', 'report.send': 'Send report',
  'report.sent': 'Thanks! Our team will review it.', 'report.cancel': 'Cancel',
  'report.NOT_LOADING': 'Game does not load', 'report.CRASHES': 'Game crashes or freezes', 'report.CONTROLS_BROKEN': 'Controls do not work',
  'report.INAPPROPRIATE': 'Inappropriate content', 'report.COPYRIGHT': 'Copyright concern', 'report.OTHER': 'Something else',
  'fav.title': 'Favorites', 'fav.empty': 'No favorites yet. Tap the heart on any game to save it here.',
  'recent.title': 'Recently Played', 'recent.empty': 'Games you play will show up here.', 'recent.clear': 'Clear history',
  'list.loadMore': 'Load more', 'list.empty': 'No games here yet.', 'list.sort': 'Sort', 'sort.newest': 'Newest', 'sort.popular': 'Most played',
  'sort.rating': 'Top rated', 'sort.title': 'A–Z', 'cat.games': '{n} games', 'cat.title': 'All categories', 'cat.empty': 'Categories without games are hidden.',
  'account.title': 'Your account', 'account.export': 'Download my data', 'account.delete': 'Delete my account',
  'account.deleteConfirm': 'Type DELETE to permanently remove your account and data.', 'account.privacy': 'Privacy',
  'footer.about': 'About', 'footer.privacy': 'Privacy Policy', 'footer.terms': 'Terms of Service', 'footer.cookies': 'Cookie Policy',
  'footer.copyright': 'Copyright & Takedown', 'footer.rights': 'All rights reserved.',
  'error.title': 'Something went wrong', 'error.retry': 'Try again', 'notFound.title': 'Page not found', 'notFound.body': 'The page you are looking for does not exist or was moved.',
  'notFound.home': 'Back to home',
} as const;

export type MessageKey = keyof typeof en;
type Dict = Record<MessageKey, string>;

const vi: Dict = {
  ...en,
  'nav.home': 'Trang chủ', 'nav.trending': 'Thịnh hành', 'nav.popular': 'Game phổ biến', 'nav.new': 'Game mới', 'nav.featured': 'Game nổi bật',
  'nav.categories': 'Danh mục', 'nav.recent': 'Chơi gần đây', 'nav.favorites': 'Yêu thích', 'nav.originals': 'Game độc quyền Magic Games',
  'nav.random': 'Game ngẫu nhiên', 'nav.menu': 'Menu', 'nav.skip': 'Chuyển đến nội dung',
  'search.placeholder': 'Tìm game…', 'search.label': 'Tìm game', 'search.results': 'Kết quả cho “{q}”', 'search.none': 'Không có game nào khớp “{q}”.',
  'search.tryOther': 'Thử cách viết khác hoặc xem danh mục.', 'search.title': 'Tìm kiếm',
  'theme.label': 'Giao diện', 'theme.light': 'Sáng', 'theme.dark': 'Tối', 'theme.system': 'Theo hệ thống', 'lang.label': 'Ngôn ngữ',
  'auth.signIn': 'Đăng nhập', 'auth.signUp': 'Tạo tài khoản', 'auth.signOut': 'Đăng xuất', 'auth.account': 'Tài khoản', 'auth.email': 'Email',
  'auth.password': 'Mật khẩu', 'auth.displayName': 'Tên hiển thị', 'auth.noAccount': 'Chưa có tài khoản?', 'auth.haveAccount': 'Đã có tài khoản?',
  'auth.passwordHint': 'Ít nhất 10 ký tự.', 'auth.guestNote': 'Không cần tài khoản để chơi. Đăng nhập để đồng bộ yêu thích và lịch sử giữa các thiết bị.',
  'home.gotd': 'Game của ngày', 'home.featured': 'Game nổi bật', 'home.trending': 'Đang thịnh hành', 'home.mostPlayed': 'Chơi nhiều nhất',
  'home.new': 'Mới phát hành', 'home.continue': 'Tiếp tục chơi', 'home.originals': 'Game độc quyền Magic Games', 'home.mobile': 'Game di động hàng đầu',
  'home.categories': 'Danh mục phổ biến', 'home.recommended': 'Gợi ý cho bạn', 'home.seeAll': 'Xem tất cả', 'home.hero': 'Play Beyond Imagination',
  'home.heroSub': 'Game trình duyệt miễn phí, chơi ngay. Không cần tải, không cần tài khoản.', 'home.playNow': 'Chơi ngay',
  'game.play': 'Chơi ngay', 'game.loading': 'Đang tải game…', 'game.fullscreen': 'Toàn màn hình', 'game.theater': 'Chế độ rạp', 'game.exitTheater': 'Thoát chế độ rạp',
  'game.pause': 'Tạm dừng', 'game.resume': 'Tiếp tục', 'game.restart': 'Chơi lại', 'game.mute': 'Tắt tiếng', 'game.unmute': 'Bật tiếng', 'game.volume': 'Âm lượng',
  'game.favorite': 'Thêm vào yêu thích', 'game.unfavorite': 'Bỏ yêu thích', 'game.share': 'Chia sẻ', 'game.copied': 'Đã sao chép liên kết',
  'game.report': 'Báo lỗi', 'game.howToPlay': 'Cách chơi', 'game.controls': 'Điều khiển', 'game.tips': 'Mẹo & chiến thuật',
  'game.features': 'Tính năng', 'game.about': 'Giới thiệu game', 'game.related': 'Game tương tự', 'game.details': 'Thông tin',
  'game.devices': 'Thiết bị hỗ trợ', 'game.developer': 'Nhà phát triển', 'game.released': 'Phát hành', 'game.plays': 'lượt chơi', 'game.play1': 'lượt chơi', 'game.rating': 'Đánh giá',
  'game.noRatings': 'Chưa có đánh giá', 'game.rate': 'Đánh giá game này', 'game.signInToRate': 'Đăng nhập để đánh giá', 'game.thanks': 'Cảm ơn bạn đã đánh giá!',
  'game.error': 'Không tải được game.', 'game.retry': 'Thử lại', 'game.rotate': 'Hãy xoay thiết bị để có trải nghiệm tốt nhất.',
  'game.over': 'Điểm: {score}', 'game.desktop': 'Máy tính', 'game.mobile': 'Điện thoại & máy tính bảng', 'game.new': 'Mới', 'game.trending': 'Thịnh hành',
  'game.original': 'Độc quyền', 'game.multiplayer': 'Nhiều người chơi', 'game.mobileBadge': 'Di động', 'game.categories': 'Danh mục', 'game.tags': 'Thẻ',
  'report.title': 'Báo lỗi', 'report.reason': 'Vấn đề là gì?', 'report.details': 'Chi tiết (không bắt buộc)', 'report.send': 'Gửi báo cáo',
  'report.sent': 'Cảm ơn! Đội ngũ sẽ xem xét.', 'report.cancel': 'Hủy',
  'report.NOT_LOADING': 'Game không tải được', 'report.CRASHES': 'Game bị treo hoặc lỗi', 'report.CONTROLS_BROKEN': 'Điều khiển không hoạt động',
  'report.INAPPROPRIATE': 'Nội dung không phù hợp', 'report.COPYRIGHT': 'Vấn đề bản quyền', 'report.OTHER': 'Vấn đề khác',
  'fav.title': 'Yêu thích', 'fav.empty': 'Chưa có game yêu thích. Nhấn biểu tượng trái tim trên game để lưu tại đây.',
  'recent.title': 'Chơi gần đây', 'recent.empty': 'Các game bạn chơi sẽ hiển thị ở đây.', 'recent.clear': 'Xóa lịch sử',
  'list.loadMore': 'Xem thêm', 'list.empty': 'Chưa có game nào.', 'list.sort': 'Sắp xếp', 'sort.newest': 'Mới nhất', 'sort.popular': 'Chơi nhiều',
  'sort.rating': 'Đánh giá cao', 'sort.title': 'A–Z', 'cat.games': '{n} game', 'cat.title': 'Tất cả danh mục', 'cat.empty': 'Danh mục chưa có game được ẩn.',
  'account.title': 'Tài khoản của bạn', 'account.export': 'Tải xuống dữ liệu của tôi', 'account.delete': 'Xóa tài khoản',
  'account.deleteConfirm': 'Nhập DELETE để xóa vĩnh viễn tài khoản và dữ liệu.', 'account.privacy': 'Quyền riêng tư',
  'footer.about': 'Giới thiệu', 'footer.privacy': 'Chính sách bảo mật', 'footer.terms': 'Điều khoản sử dụng', 'footer.cookies': 'Chính sách cookie',
  'footer.copyright': 'Bản quyền & gỡ bỏ', 'footer.rights': 'Bảo lưu mọi quyền.',
  'error.title': 'Đã xảy ra lỗi', 'error.retry': 'Thử lại', 'notFound.title': 'Không tìm thấy trang', 'notFound.body': 'Trang bạn tìm không tồn tại hoặc đã được chuyển.',
  'notFound.home': 'Về trang chủ',
};

export const DICTS: Record<Locale, Dict> = { en, vi };
export function isLocale(x: unknown): x is Locale { return typeof x === 'string' && (LOCALES as readonly string[]).includes(x); }
export function translate(locale: Locale, key: MessageKey, vars?: Record<string, string | number>): string {
  let s: string = DICTS[locale][key] ?? en[key];
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
  return s;
}
