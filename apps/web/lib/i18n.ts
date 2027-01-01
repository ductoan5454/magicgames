/**
 * UI-chrome translations. English and Vietnamese are complete (admin included); the other locales cover every
 * public screen and fall back to English for admin, MFA and import screens. Game content is authored in English.
 */
import zh from './locales/zh';
import ja from './locales/ja';
import ko from './locales/ko';
import th from './locales/th';
import id from './locales/id';
import es from './locales/es';
import pt from './locales/pt';
import fr from './locales/fr';
import de from './locales/de';
import ru from './locales/ru';

export const LOCALES = ['en', 'vi', 'zh', 'ja', 'ko', 'th', 'id', 'es', 'pt', 'fr', 'de', 'ru'] as const;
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
  'oauth.continue': 'Continue with {p}', 'oauth.or': 'or', 'oauth.failed': 'Sign-in with that account did not work. Please try again.', 'oauth.emailInUse': 'This email already has an account. Sign in with your password, then you can use this button next time.', 'oauth.cancelled': 'Sign-in was cancelled.',
  'rpg.badge': 'Online RPG, closed test', 'rpg.about': 'Fight through a land of ash with other players: three classes, eight areas and two bosses.', 'rpg.enter': 'Enter Tro Bạc',
  'rpg.invite': 'You need an invitation code to create a character. The game is in Vietnamese.', 'rpg.alt': 'Three heroes with a sword, a bow and a lantern stand before the Ash King',
  'home.gotd': 'Game of the Day', 'home.featured': 'Featured Games', 'home.trending': 'Trending Now', 'home.mostPlayed': 'Most Played',
  'home.new': 'New Releases', 'home.continue': 'Continue Playing', 'home.originals': 'Magic Games Originals', 'home.mobile': 'Top Mobile Games',
  'home.categories': 'Popular Categories', 'home.recommended': 'Recommended For You', 'home.seeAll': 'See all', 'home.hero': 'Play Beyond Imagination',
  'home.heroSub': 'Free browser games, instantly. No downloads, no account required.', 'home.playNow': 'Play now',
  'game.play': 'Play now', 'game.loading': 'Loading game…', 'game.fullscreen': 'Fullscreen', 'game.exitFullscreen': 'Exit fullscreen', 'game.theater': 'Theater mode', 'game.exitTheater': 'Exit theater',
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
  'admin.import': 'Import', 'imp.intro': 'Import a free game whose license allows commercial use with ads (for example MIT, BSD, Apache-2.0, CC0, CC BY). Games arrive as IMPORTED and stay hidden until you verify the license and publish.',
  'imp.step1': '1. Upload the game ZIP', 'imp.file': 'Game package (.zip)', 'imp.entry': 'Start page inside the ZIP', 'imp.check': 'Check package',
  'imp.checking': 'Checking…', 'imp.ok': 'Package passed the safety checks ({files} files, {size}).', 'imp.failed': 'Package rejected. Fix these problems and upload again:',
  'imp.warnings': 'Warnings (the game may not work in the sandbox until fixed):', 'imp.licenseFiles': 'License files found: {files}', 'imp.noLicenseFile': 'No LICENSE file found in the package.',
  'imp.step2': '2. Game details and license', 'imp.slug': 'URL slug', 'imp.title': 'Title', 'imp.version': 'Version', 'imp.thumbnail': 'Thumbnail image in the ZIP (optional)',
  'imp.short': 'Short description (50–300 characters)', 'imp.description': 'Description (at least 200 characters, your own words)', 'imp.howTo': 'How to play (one step per line)',
  'imp.controlsMouse': 'Mouse controls', 'imp.controlsTouch': 'Touch controls', 'imp.controlsKeyboard': 'Keyboard controls', 'imp.tags': 'Tags (comma separated)',
  'imp.categories': 'Categories (first one is primary, up to 5)', 'imp.orientation': 'Orientation', 'imp.mobile': 'Works on mobile', 'imp.developer': 'Author / developer name',
  'imp.developerSite': 'Author website (https, optional)', 'imp.source': 'Source page (https) where the license is published', 'imp.codeLicense': 'Code license',
  'imp.assetLicense': 'Art, audio and font license', 'imp.owner': 'Copyright holder', 'imp.attribution': 'Credit text shown on the game page',
  'imp.confirm': 'I checked the source page: this exact package is published under the licenses selected above, and nothing in it is copied from another game.',
  'imp.submit': 'Import game', 'imp.done': '“{title}” was imported as IMPORTED. Next: review it, verify the license in Games, then publish.', 'imp.toGames': 'Open Games',
  'imp.rejected': 'Import refused: {failures}',
  'imp.autofilled': 'Filled in from the package ({files}). Fields outlined in amber were filled automatically: check each one before importing, and write the description in your own words.',
  'imp.licenseMixed': 'The package lists more than one license. Check which license covers the code and which covers art, audio and fonts, then choose them yourself.',
  'imp.key.arrows': 'Arrow keys', 'imp.key.wasd': 'W A S D', 'imp.key.space': 'Space', 'imp.key.enter': 'Enter',
  'imp.input.mouse': 'Click or drag with the mouse', 'imp.input.touch': 'Tap or swipe on the screen',
  'credits.title': 'Credits & license', 'credits.source': 'Source', 'credits.code': 'Code license', 'credits.assets': 'Art & audio license',
  'admin.stats': 'Statistics', 'admin.st.now': 'Right now', 'admin.st.online': 'On the site', 'admin.st.signedIn': 'Signed in', 'admin.st.playing': 'Playing a game',
  'admin.st.playingTwo': 'Playing a two-player game', 'admin.st.nowNote': 'Counts open pages, your own included. Updates every 30 seconds; a page that closes without saying so drops out after about 2 minutes.',
  'admin.st.range': 'Over time', 'admin.st.days': '{n} days', 'admin.st.accounts': 'Registered accounts', 'admin.st.accountsNew': '{n} new in this period',
  'admin.st.plays': 'Plays', 'admin.st.devices': 'Devices that played', 'admin.st.devicesAcc': '{n} signed-in accounts', 'admin.st.peak': 'Most playing at once', 'admin.st.peakSite': 'Most on the site at once: {n}',
  'admin.st.two': 'Two-player games', 'admin.st.twoNote': 'Games in the Two Player category. Today both players share one device, so one device can be two people.',
  'admin.st.perDay': 'Per day', 'admin.st.newAccounts': 'New accounts', 'admin.st.dayTable': 'Numbers for each day', 'admin.st.day': 'Day', 'admin.st.byGame': 'By game',
  'admin.st.onlyTwo': 'Two-player games only', 'admin.st.twoBadge': '2 players', 'admin.st.note': 'A play counts once per device and game every 30 minutes. “Most playing at once” is measured once a minute, from the day this page went live; earlier days show 0 or —.',
  'admin.title': 'Admin', 'admin.overview': 'Overview', 'admin.games': 'Games', 'admin.reports': 'Reports', 'admin.scores': 'Scores',
  'admin.users': 'Users', 'admin.audit': 'Audit log', 'admin.denied': 'You do not have access to the admin area.', 'admin.loading': 'Loading…',
  'admin.empty': 'Nothing here yet.', 'admin.error': 'Could not load data: {error}', 'admin.search': 'Search', 'admin.status': 'Status',
  'admin.all': 'All', 'admin.title_col': 'Title', 'admin.plays': 'Plays', 'admin.license': 'License', 'admin.version': 'Active version',
  'admin.openReports': 'Open reports', 'admin.actions': 'Actions', 'admin.changeStatus': 'Change status', 'admin.apply': 'Apply',
  'admin.reason': 'Reason (optional)', 'admin.verify': 'Verify license', 'admin.verified': 'Verified', 'admin.unverified': 'Not verified',
  'admin.activate': 'Activate', 'admin.saved': 'Saved.', 'admin.gateFailed': 'Publish blocked: {failures}', 'admin.users_count': 'Users',
  'admin.plays7d': 'Plays (7 days)', 'admin.gamesByStatus': 'Games by status', 'admin.game': 'Game', 'admin.details': 'Details',
  'admin.created': 'Created', 'admin.player': 'Player', 'admin.score': 'Score', 'admin.remove': 'Remove', 'admin.confirmRemove': 'Remove this score?',
  'admin.email': 'Email', 'admin.roles': 'Roles', 'admin.lastLogin': 'Last login', 'admin.locked': 'Locked', 'admin.when': 'When',
  'admin.actor': 'Actor', 'admin.action': 'Action', 'admin.resource': 'Resource', 'admin.change': 'Change', 'admin.never': 'Never',
  'admin.filterGame': 'Filter by game slug', 'admin.scoresNote': 'Scores are reported by the game in the browser and are not verified. Remove implausible entries.',
  'board.title': 'Leaderboard', 'board.all': 'All time', 'board.week': 'This week', 'board.empty': 'No scores yet. Sign in and finish a run to be the first.',
  'board.you': 'you', 'board.best': 'Your best: {score}', 'board.signIn': 'Sign in to save your scores to the leaderboard.', 'board.unverified': 'Scores are reported by the game and not verified.',
  'board.saved': 'Score saved to the leaderboard.', 'board.newBest': 'New personal best: {score}!',
  'mfa.title': 'Two-step sign-in', 'mfa.off': 'Off. Add an authenticator app for extra protection.', 'mfa.on': 'On since {date}.',
  'mfa.setup': 'Set up two-step sign-in', 'mfa.scan': 'Scan this QR code with an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password…), or enter the key manually:',
  'mfa.code': '6-digit code', 'mfa.confirm': 'Turn on', 'mfa.recoveryTitle': 'Save your recovery codes',
  'mfa.recoveryNote': 'Each code works once if you lose your phone. They are shown only now.', 'mfa.download': 'Download codes', 'mfa.done': 'I saved them',
  'mfa.remaining': 'Recovery codes left: {n}', 'mfa.disable': 'Turn off', 'mfa.disableNote': 'Enter your password and a current code to turn it off.',
  'mfa.step2': 'Enter the 6-digit code from your authenticator app.', 'mfa.verify': 'Verify', 'mfa.useRecovery': 'Use a recovery code instead',
  'mfa.useCode': 'Use the authenticator code', 'mfa.recoveryCode': 'Recovery code', 'mfa.invalid': 'That code is not valid. Try the newest code.',
  'mfa.adminRequired': 'Turn on two-step sign-in in your account to use the admin area.', 'mfa.goAccount': 'Go to account',
  'fav.title': 'Favorites', 'fav.empty': 'No favorites yet. Tap the heart on any game to save it here.',
  'recent.title': 'Recently Played', 'recent.empty': 'Games you play will show up here.', 'recent.clear': 'Clear history',
  'list.loadMore': 'Load more', 'list.empty': 'No games here yet.', 'list.sort': 'Sort', 'sort.newest': 'Newest', 'sort.popular': 'Most played',
  'sort.rating': 'Top rated', 'sort.title': 'A–Z', 'cat.games': '{n} games', 'cat.title': 'All categories', 'cat.empty': 'Categories without games are hidden.', 'cat.heading': '{name} Games',
  'account.title': 'Your account', 'account.export': 'Download my data', 'account.delete': 'Delete my account',
  'account.deleteConfirm': 'Type DELETE to permanently remove your account and data.', 'account.privacy': 'Privacy',
  'footer.about': 'About', 'footer.privacy': 'Privacy Policy', 'footer.terms': 'Terms of Service', 'footer.cookies': 'Cookie Policy',
  'footer.copyright': 'Copyright & Takedown', 'footer.rights': 'All rights reserved.',
  'error.title': 'Something went wrong', 'error.retry': 'Try again', 'notFound.title': 'Page not found', 'notFound.body': 'The page you are looking for does not exist or was moved.',
  'notFound.home': 'Back to home',
  'seo.siteTitle': 'Magic Games – Free Online Games, Play Instantly', 'seo.siteDescription': 'Play free online browser games instantly on Magic Games: puzzle, arcade, board and brain games. No downloads, no account required.',
  'seo.gameTitle': '{title} – Play Free Online', 'seo.categoryTitle': '{name} – Play Free Online', 'seo.categoryDescription': 'Play {n} free {name} online on Magic Games. No downloads, no account required.',
  'seo.listDescription': '{name} on Magic Games – free online browser games, no download.', 'seo.categoriesTitle': 'All Game Categories', 'seo.categoriesDescription': 'Browse free online games by category on Magic Games.',
  'seo.trendingDescription': 'Games with the most plays on Magic Games over the last 7 days.',
  'seo.gameAbout': 'About {title}', 'seo.gameHowTo': 'How to play {title}', 'seo.gameTips': '{title} tips and strategies', 'seo.guideMore': 'You may also like', 'seo.guidesTitle': 'Games with a full guide',
  'seo.gameSuffix': 'Play free in your browser, no download.', 'seo.shareTagline': 'Play free in your browser',
  'seo.homeTitle': 'Free online games, no download', 'seo.homeIntro': 'Magic Games is a free game site that works in any modern browser, on a computer, tablet or phone. Pick a game, press Play and it starts: nothing to install and no account needed. The catalogue mixes games made by our own studio with open-source games whose licences we have checked.',
  'seo.homePick': 'Not sure where to start? Try the puzzle and brain games for a quiet break, arcade and action games for quick rounds, or board and two-player games to challenge someone on the same screen.',
  'seo.faqTitle': 'Frequently asked questions',
  'seo.faq1q': 'Are the games really free?', 'seo.faq1a': 'Yes. Every game on Magic Games can be played free of charge.',
  'seo.faq2q': 'Do I need to download or sign up?', 'seo.faq2a': 'No. Games run directly in the browser. A free account is only needed to rate games and save scores to the leaderboards.',
  'seo.faq3q': 'Can I play on my phone?', 'seo.faq3a': 'Yes, most games support touch. Look for the mobile badge on the game card.',
} as const;

export type MessageKey = keyof typeof en;
type Dict = Record<MessageKey, string>;
/** Keys every public locale must translate (admin, import and MFA screens may fall back to English). */
/** `rpg.*` keys belong to a banner shown only in English and Vietnamese (the game is in Vietnamese). */
/** `seo.*` keys are only needed by locales that have their own indexable URLs (see PATH_LOCALES). */
export type PublicKey = Exclude<MessageKey, `admin.${string}` | `imp.${string}` | `mfa.${string}` | `seo.${string}` | `rpg.${string}`>;
export type LocaleDict = Record<PublicKey, string> & Partial<Record<MessageKey, string>>;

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
  'oauth.continue': 'Tiếp tục với {p}', 'oauth.or': 'hoặc', 'oauth.failed': 'Không đăng nhập được bằng tài khoản này. Vui lòng thử lại.', 'oauth.emailInUse': 'Email này đã có tài khoản. Hãy đăng nhập bằng mật khẩu trước.', 'oauth.cancelled': 'Bạn đã hủy đăng nhập.',
  'rpg.badge': 'Game nhập vai online, thử nghiệm kín', 'rpg.about': 'Cùng người chơi khác băng qua vùng đất tro: ba lớp nhân vật, tám khu vực và hai trùm.', 'rpg.enter': 'Vào Tro Bạc',
  'rpg.invite': 'Cần mã mời để tạo nhân vật.', 'rpg.alt': 'Ba nhân vật cầm kiếm, cung và đèn lồng đứng trước Vua Tro',
  'home.gotd': 'Game của ngày', 'home.featured': 'Game nổi bật', 'home.trending': 'Đang thịnh hành', 'home.mostPlayed': 'Chơi nhiều nhất',
  'home.new': 'Mới phát hành', 'home.continue': 'Tiếp tục chơi', 'home.originals': 'Game độc quyền Magic Games', 'home.mobile': 'Game di động hàng đầu',
  'home.categories': 'Danh mục phổ biến', 'home.recommended': 'Gợi ý cho bạn', 'home.seeAll': 'Xem tất cả', 'home.hero': 'Play Beyond Imagination',
  'home.heroSub': 'Game trình duyệt miễn phí, chơi ngay. Không cần tải, không cần tài khoản.', 'home.playNow': 'Chơi ngay',
  'game.play': 'Chơi ngay', 'game.loading': 'Đang tải game…', 'game.fullscreen': 'Toàn màn hình', 'game.exitFullscreen': 'Thoát toàn màn hình', 'game.theater': 'Chế độ rạp', 'game.exitTheater': 'Thoát chế độ rạp',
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
  'admin.import': 'Nhập game', 'imp.intro': 'Nhập game miễn phí có giấy phép cho phép dùng thương mại kèm quảng cáo (ví dụ MIT, BSD, Apache-2.0, CC0, CC BY). Game vào hệ thống ở trạng thái IMPORTED và bị ẩn cho tới khi bạn xác minh giấy phép và xuất bản.',
  'imp.step1': '1. Tải lên file ZIP của game', 'imp.file': 'Gói game (.zip)', 'imp.entry': 'Trang khởi động trong ZIP', 'imp.check': 'Kiểm tra gói',
  'imp.checking': 'Đang kiểm tra…', 'imp.ok': 'Gói đã qua kiểm tra an toàn ({files} file, {size}).', 'imp.failed': 'Gói bị từ chối. Hãy sửa các lỗi sau rồi tải lại:',
  'imp.warnings': 'Cảnh báo (game có thể không chạy trong sandbox nếu chưa sửa):', 'imp.licenseFiles': 'Đã thấy file giấy phép: {files}', 'imp.noLicenseFile': 'Không thấy file LICENSE trong gói.',
  'imp.step2': '2. Thông tin game và giấy phép', 'imp.slug': 'Đường dẫn (slug)', 'imp.title': 'Tên game', 'imp.version': 'Phiên bản', 'imp.thumbnail': 'Ảnh đại diện trong ZIP (không bắt buộc)',
  'imp.short': 'Mô tả ngắn (50–300 ký tự)', 'imp.description': 'Mô tả (ít nhất 200 ký tự, viết bằng lời của bạn)', 'imp.howTo': 'Cách chơi (mỗi dòng một bước)',
  'imp.controlsMouse': 'Điều khiển chuột', 'imp.controlsTouch': 'Điều khiển cảm ứng', 'imp.controlsKeyboard': 'Điều khiển bàn phím', 'imp.tags': 'Thẻ (cách nhau bằng dấu phẩy)',
  'imp.categories': 'Danh mục (mục đầu tiên là chính, tối đa 5)', 'imp.orientation': 'Hướng màn hình', 'imp.mobile': 'Chơi được trên điện thoại', 'imp.developer': 'Tên tác giả / nhà phát triển',
  'imp.developerSite': 'Website tác giả (https, không bắt buộc)', 'imp.source': 'Trang nguồn (https) công bố giấy phép', 'imp.codeLicense': 'Giấy phép mã nguồn',
  'imp.assetLicense': 'Giấy phép hình ảnh, âm thanh, phông chữ', 'imp.owner': 'Chủ sở hữu bản quyền', 'imp.attribution': 'Dòng ghi công hiển thị trên trang game',
  'imp.confirm': 'Tôi đã kiểm tra trang nguồn: đúng gói này được phát hành theo các giấy phép đã chọn ở trên, và không có nội dung sao chép từ game khác.',
  'imp.submit': 'Nhập game', 'imp.done': 'Đã nhập “{title}” ở trạng thái IMPORTED. Tiếp theo: xem thử, xác minh giấy phép trong mục Game, rồi xuất bản.', 'imp.toGames': 'Mở mục Game',
  'imp.rejected': 'Từ chối nhập: {failures}',
  'imp.autofilled': 'Đã tự điền từ gói ({files}). Các ô viền vàng được điền tự động: hãy kiểm tra từng ô trước khi nhập, và viết lại mô tả bằng lời của bạn.',
  'imp.licenseMixed': 'Gói có nhiều giấy phép khác nhau. Hãy xem giấy phép nào áp dụng cho mã nguồn, giấy phép nào cho hình ảnh, âm thanh, phông chữ rồi tự chọn.',
  'imp.key.arrows': 'Phím mũi tên', 'imp.key.wasd': 'W A S D', 'imp.key.space': 'Phím cách', 'imp.key.enter': 'Enter',
  'imp.input.mouse': 'Nhấp hoặc kéo chuột', 'imp.input.touch': 'Chạm hoặc vuốt trên màn hình',
  'credits.title': 'Ghi công & giấy phép', 'credits.source': 'Nguồn', 'credits.code': 'Giấy phép mã nguồn', 'credits.assets': 'Giấy phép hình ảnh & âm thanh',
  'admin.stats': 'Thống kê', 'admin.st.now': 'Ngay lúc này', 'admin.st.online': 'Đang trên web', 'admin.st.signedIn': 'Đã đăng nhập', 'admin.st.playing': 'Đang chơi game',
  'admin.st.playingTwo': 'Đang chơi game 2 người', 'admin.st.nowNote': 'Đếm số trang đang mở, tính cả trang của bạn. Cập nhật mỗi 30 giây; trang tắt đột ngột sẽ tự rời danh sách sau khoảng 2 phút.',
  'admin.st.range': 'Theo thời gian', 'admin.st.days': '{n} ngày', 'admin.st.accounts': 'Tài khoản đã đăng ký', 'admin.st.accountsNew': '{n} tài khoản mới trong kỳ',
  'admin.st.plays': 'Lượt chơi', 'admin.st.devices': 'Số thiết bị đã chơi', 'admin.st.devicesAcc': '{n} tài khoản đã đăng nhập', 'admin.st.peak': 'Chơi cùng lúc nhiều nhất', 'admin.st.peakSite': 'Trên web cùng lúc nhiều nhất: {n}',
  'admin.st.two': 'Game 2 người', 'admin.st.twoNote': 'Các game thuộc danh mục Hai người chơi. Hiện hai người dùng chung một máy, nên một thiết bị có thể là hai người.',
  'admin.st.perDay': 'Theo ngày', 'admin.st.newAccounts': 'Tài khoản mới', 'admin.st.dayTable': 'Số liệu từng ngày', 'admin.st.day': 'Ngày', 'admin.st.byGame': 'Theo từng game',
  'admin.st.onlyTwo': 'Chỉ game 2 người', 'admin.st.twoBadge': '2 người', 'admin.st.note': 'Mỗi thiết bị được tính một lượt cho mỗi game trong 30 phút. “Chơi cùng lúc nhiều nhất” được đo mỗi phút, tính từ ngày trang này hoạt động; những ngày trước đó hiện 0 hoặc —.',
  'admin.title': 'Quản trị', 'admin.overview': 'Tổng quan', 'admin.games': 'Game', 'admin.reports': 'Báo lỗi', 'admin.scores': 'Điểm',
  'admin.users': 'Người dùng', 'admin.audit': 'Nhật ký', 'admin.denied': 'Bạn không có quyền vào khu vực quản trị.', 'admin.loading': 'Đang tải…',
  'admin.empty': 'Chưa có dữ liệu.', 'admin.error': 'Không tải được dữ liệu: {error}', 'admin.search': 'Tìm kiếm', 'admin.status': 'Trạng thái',
  'admin.all': 'Tất cả', 'admin.title_col': 'Tên game', 'admin.plays': 'Lượt chơi', 'admin.license': 'Giấy phép', 'admin.version': 'Phiên bản đang chạy',
  'admin.openReports': 'Báo lỗi mở', 'admin.actions': 'Thao tác', 'admin.changeStatus': 'Đổi trạng thái', 'admin.apply': 'Áp dụng',
  'admin.reason': 'Lý do (không bắt buộc)', 'admin.verify': 'Xác minh giấy phép', 'admin.verified': 'Đã xác minh', 'admin.unverified': 'Chưa xác minh',
  'admin.activate': 'Kích hoạt', 'admin.saved': 'Đã lưu.', 'admin.gateFailed': 'Không thể xuất bản: {failures}', 'admin.users_count': 'Người dùng',
  'admin.plays7d': 'Lượt chơi (7 ngày)', 'admin.gamesByStatus': 'Game theo trạng thái', 'admin.game': 'Game', 'admin.details': 'Chi tiết',
  'admin.created': 'Ngày tạo', 'admin.player': 'Người chơi', 'admin.score': 'Điểm', 'admin.remove': 'Gỡ', 'admin.confirmRemove': 'Gỡ điểm này?',
  'admin.email': 'Email', 'admin.roles': 'Vai trò', 'admin.lastLogin': 'Đăng nhập gần nhất', 'admin.locked': 'Bị khóa', 'admin.when': 'Thời điểm',
  'admin.actor': 'Người thực hiện', 'admin.action': 'Hành động', 'admin.resource': 'Đối tượng', 'admin.change': 'Thay đổi', 'admin.never': 'Chưa bao giờ',
  'admin.filterGame': 'Lọc theo slug game', 'admin.scoresNote': 'Điểm do game trong trình duyệt gửi lên và chưa được xác minh. Hãy gỡ các điểm bất thường.',
  'board.title': 'Bảng xếp hạng', 'board.all': 'Mọi thời điểm', 'board.week': 'Tuần này', 'board.empty': 'Chưa có điểm. Đăng nhập và hoàn thành một lượt để dẫn đầu.',
  'board.you': 'bạn', 'board.best': 'Điểm cao nhất của bạn: {score}', 'board.signIn': 'Đăng nhập để lưu điểm lên bảng xếp hạng.', 'board.unverified': 'Điểm do game gửi lên và chưa được xác minh.',
  'board.saved': 'Đã lưu điểm lên bảng xếp hạng.', 'board.newBest': 'Kỷ lục cá nhân mới: {score}!',
  'mfa.title': 'Xác thực hai lớp', 'mfa.off': 'Đang tắt. Thêm ứng dụng xác thực để bảo vệ tài khoản tốt hơn.', 'mfa.on': 'Đang bật từ {date}.',
  'mfa.setup': 'Thiết lập xác thực hai lớp', 'mfa.scan': 'Quét mã QR bằng ứng dụng xác thực (Google Authenticator, Microsoft Authenticator, 1Password…) hoặc nhập khóa thủ công:',
  'mfa.code': 'Mã 6 chữ số', 'mfa.confirm': 'Bật', 'mfa.recoveryTitle': 'Lưu mã khôi phục',
  'mfa.recoveryNote': 'Mỗi mã dùng được một lần khi bạn mất điện thoại. Mã chỉ hiển thị lúc này.', 'mfa.download': 'Tải mã xuống', 'mfa.done': 'Tôi đã lưu',
  'mfa.remaining': 'Còn {n} mã khôi phục', 'mfa.disable': 'Tắt', 'mfa.disableNote': 'Nhập mật khẩu và mã hiện tại để tắt.',
  'mfa.step2': 'Nhập mã 6 chữ số trong ứng dụng xác thực.', 'mfa.verify': 'Xác minh', 'mfa.useRecovery': 'Dùng mã khôi phục',
  'mfa.useCode': 'Dùng mã từ ứng dụng', 'mfa.recoveryCode': 'Mã khôi phục', 'mfa.invalid': 'Mã không đúng. Hãy dùng mã mới nhất.',
  'mfa.adminRequired': 'Hãy bật xác thực hai lớp trong tài khoản để vào khu vực quản trị.', 'mfa.goAccount': 'Đến trang tài khoản',
  'fav.title': 'Yêu thích', 'fav.empty': 'Chưa có game yêu thích. Nhấn biểu tượng trái tim trên game để lưu tại đây.',
  'recent.title': 'Chơi gần đây', 'recent.empty': 'Các game bạn chơi sẽ hiển thị ở đây.', 'recent.clear': 'Xóa lịch sử',
  'list.loadMore': 'Xem thêm', 'list.empty': 'Chưa có game nào.', 'list.sort': 'Sắp xếp', 'sort.newest': 'Mới nhất', 'sort.popular': 'Chơi nhiều',
  'sort.rating': 'Đánh giá cao', 'sort.title': 'A–Z', 'cat.games': '{n} game', 'cat.title': 'Tất cả danh mục', 'cat.empty': 'Danh mục chưa có game được ẩn.', 'cat.heading': 'Game {name}',
  'account.title': 'Tài khoản của bạn', 'account.export': 'Tải xuống dữ liệu của tôi', 'account.delete': 'Xóa tài khoản',
  'account.deleteConfirm': 'Nhập DELETE để xóa vĩnh viễn tài khoản và dữ liệu.', 'account.privacy': 'Quyền riêng tư',
  'footer.about': 'Giới thiệu', 'footer.privacy': 'Chính sách bảo mật', 'footer.terms': 'Điều khoản sử dụng', 'footer.cookies': 'Chính sách cookie',
  'footer.copyright': 'Bản quyền & gỡ bỏ', 'footer.rights': 'Bảo lưu mọi quyền.',
  'error.title': 'Đã xảy ra lỗi', 'error.retry': 'Thử lại', 'notFound.title': 'Không tìm thấy trang', 'notFound.body': 'Trang bạn tìm không tồn tại hoặc đã được chuyển.',
  'notFound.home': 'Về trang chủ',
  'seo.siteTitle': 'Magic Games – Chơi game online miễn phí, không cần tải', 'seo.siteDescription': 'Chơi game online miễn phí ngay trên trình duyệt tại Magic Games: game giải đố, game trí tuệ, game bài, game arcade. Không cần tải, không cần tài khoản.',
  'seo.gameTitle': '{title} – Chơi game online miễn phí', 'seo.categoryTitle': '{name} – Chơi miễn phí trên trình duyệt', 'seo.categoryDescription': 'Chơi {n} {name} online miễn phí tại Magic Games. Không cần tải, không cần tài khoản.',
  'seo.listDescription': '{name} tại Magic Games – game online miễn phí trên trình duyệt, không cần tải.', 'seo.categoriesTitle': 'Tất cả thể loại game', 'seo.categoriesDescription': 'Khám phá game online miễn phí theo từng thể loại tại Magic Games.',
  'seo.trendingDescription': 'Những game được chơi nhiều nhất tại Magic Games trong 7 ngày qua.',
  'seo.gameAbout': 'Giới thiệu {title}', 'seo.gameHowTo': 'Cách chơi {title}', 'seo.gameTips': 'Mẹo chơi {title}', 'seo.guideMore': 'Có thể bạn cũng thích', 'seo.guidesTitle': 'Trò chơi dân gian, game cờ, đố chữ và game cho bé có hướng dẫn',
  'seo.gameSuffix': 'Chơi miễn phí trên trình duyệt, không cần tải.', 'seo.shareTagline': 'Chơi miễn phí ngay trên trình duyệt',
  'seo.homeTitle': 'Game online miễn phí, không cần tải', 'seo.homeIntro': 'Magic Games là trang chơi game miễn phí chạy trên mọi trình duyệt hiện đại, dùng được trên máy tính, máy tính bảng và điện thoại. Chọn game, bấm Chơi là vào ngay, không phải cài đặt và không cần tài khoản. Kho game gồm các game do Magic Games tự làm và những game mã nguồn mở đã được kiểm tra giấy phép.',
  'seo.homePick': 'Chưa biết chơi gì? Hãy thử game giải đố và rèn trí não khi muốn thư giãn, game arcade và hành động khi cần vài ván nhanh, hoặc game cờ và game hai người để thách đấu bạn bè trên cùng một màn hình.',
  'seo.faqTitle': 'Câu hỏi thường gặp',
  'seo.faq1q': 'Chơi game ở đây có mất phí không?', 'seo.faq1a': 'Không. Mọi game trên Magic Games đều chơi miễn phí.',
  'seo.faq2q': 'Có cần tải về hay đăng ký không?', 'seo.faq2a': 'Không. Game chạy trực tiếp trên trình duyệt. Bạn chỉ cần tài khoản miễn phí khi muốn đánh giá game và lưu điểm lên bảng xếp hạng.',
  'seo.faq3q': 'Có chơi được trên điện thoại không?', 'seo.faq3a': 'Có, phần lớn game hỗ trợ cảm ứng. Bạn tìm nhãn di động trên thẻ game nhé.',
};

export const DICTS: Record<Locale, Partial<Dict>> = { en, vi, zh, ja, ko, th, id, es, pt, fr, de, ru };
/** Each language's own name, shown in the language menu. */
export const LOCALE_NAMES: Record<Locale, string> = {
  en: 'English', vi: 'Tiếng Việt', zh: '简体中文', ja: '日本語', ko: '한국어', th: 'ไทย', id: 'Bahasa Indonesia',
  es: 'Español', pt: 'Português', fr: 'Français', de: 'Deutsch', ru: 'Русский',
};
/** BCP 47 tags for <html lang> and Intl formatting. */
export const LOCALE_TAGS: Record<Locale, string> = {
  en: 'en', vi: 'vi', zh: 'zh-Hans', ja: 'ja', ko: 'ko', th: 'th', id: 'id', es: 'es', pt: 'pt-BR', fr: 'fr', de: 'de', ru: 'ru',
};
/** Picks the best supported locale from an Accept-Language header (q-values honoured, region ignored). */
export function negotiateLocale(header: string | null | undefined): Locale {
  if (!header) return 'en';
  const prefs = header.split(',').map((part, i) => {
    const [tag = '', ...params] = part.trim().toLowerCase().split(';');
    const q = Number(params.find((p) => p.trim().startsWith('q='))?.split('=')[1] ?? 1);
    return { lang: tag.split('-')[0] ?? '', q: Number.isFinite(q) ? q : 0, i };
  }).filter((p) => p.lang && p.q > 0).sort((a, b) => b.q - a.q || a.i - b.i);
  for (const p of prefs) if (isLocale(p.lang)) return p.lang;
  return 'en';
}
export function isLocale(x: unknown): x is Locale { return typeof x === 'string' && (LOCALES as readonly string[]).includes(x); }
export function translate(locale: Locale, key: MessageKey, vars?: Record<string, string | number>): string {
  let s: string = DICTS[locale][key] ?? en[key];
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
  return s;
}

/**
 * Locales with their own indexable URLs (`/vi/game/slug`, ADR 0008): translated game content exists for them.
 * English stays canonical and unprefixed; other interface languages switch only the chrome via the cookie.
 */
export const PATH_LOCALES = ['vi'] as const;
export type PathLocale = (typeof PATH_LOCALES)[number];
/** Request header set by the proxy: the URL's language ('vi' for /vi/…, 'en' for other public URLs). */
export const PATH_LOCALE_HEADER = 'x-mg-path-locale';
export const OG_LOCALES: Partial<Record<Locale, string>> = { en: 'en_US', vi: 'vi_VN' };

export function isPathLocale(x: unknown): x is PathLocale { return typeof x === 'string' && (PATH_LOCALES as readonly string[]).includes(x); }

/** Paths that never get a language prefix (staff screens, API proxy, framework assets). */
const UNPREFIXED = /^\/(api|admin|_next)(\/|$)/;

/** Splits `/vi/game/x` into { locale: 'vi', path: '/game/x' }; unprefixed paths return locale null. */
export function splitLocalePath(pathname: string): { locale: PathLocale | null; path: string } {
  const m = /^\/([a-z]{2})(\/.*)?$/.exec(pathname);
  if (m && isPathLocale(m[1])) return { locale: m[1], path: m[2] || '/' };
  return { locale: null, path: pathname };
}

/** The URL of `path` in `locale`: prefixed for path locales, unchanged otherwise. Query and hash are kept. */
export function localePath(locale: Locale, path: string): string {
  if (!isPathLocale(locale) || !path.startsWith('/') || path.startsWith('//')) return path;
  const pathname = path.split(/[?#]/)[0]!;
  if (UNPREFIXED.test(pathname) || splitLocalePath(pathname).locale) return path;
  return pathname === '/' ? `/${locale}${path.slice(1)}` : `/${locale}${path}`;
}
