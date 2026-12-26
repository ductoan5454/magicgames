/**
 * Minimal localization for games. The portal passes ?lang=<code> (its interface language); without it the
 * browser language is used. COMMON holds the HUD words every game shares, in all portal languages, so a game
 * only has to translate its own lines (English is the fallback for anything missing).
 */
export type Dict = Record<string, string>;

const L = ['en', 'vi', 'zh', 'ja', 'ko', 'th', 'id', 'es', 'pt', 'fr', 'de', 'ru'] as const;
const rows: Record<string, string> = {
  score: 'Score|Điểm|得分|スコア|점수|คะแนน|Skor|Puntos|Pontos|Score|Punkte|Счёт',
  best: 'Best|Kỷ lục|最佳|ベスト|최고|สถิติ|Terbaik|Récord|Recorde|Record|Rekord|Рекорд',
  scoreN: 'Score {score}|Điểm {score}|得分 {score}|スコア {score}|점수 {score}|คะแนน {score}|Skor {score}|Puntos {score}|Pontos {score}|Score {score}|Punkte {score}|Счёт {score}',
  newBest: 'New best: {score}!|Kỷ lục mới: {score}!|新纪录：{score}！|自己ベスト：{score}！|최고 기록: {score}!|สถิติใหม่: {score}!|Rekor baru: {score}!|¡Nuevo récord: {score}!|Novo recorde: {score}!|Nouveau record : {score} !|Neuer Rekord: {score}!|Новый рекорд: {score}!',
  level: 'Level {n}|Màn {n}|第 {n} 关|レベル {n}|레벨 {n}|ด่าน {n}|Level {n}|Nivel {n}|Nível {n}|Niveau {n}|Level {n}|Уровень {n}',
  wave: 'Wave {n}|Đợt {n}|第 {n} 波|ウェーブ {n}|웨이브 {n}|ระลอก {n}|Gelombang {n}|Oleada {n}|Onda {n}|Vague {n}|Welle {n}|Волна {n}',
  moves: 'Moves {n}|Lượt {n}|步数 {n}|手数 {n}|이동 {n}|ตา {n}|Langkah {n}|Movimientos {n}|Jogadas {n}|Coups {n}|Züge {n}|Ходы {n}',
  lives: 'Lives {n}|Mạng {n}|生命 {n}|ライフ {n}|목숨 {n}|ชีวิต {n}|Nyawa {n}|Vidas {n}|Vidas {n}|Vies {n}|Leben {n}|Жизни {n}',
  time: 'Time {t}|Thời gian {t}|时间 {t}|タイム {t}|시간 {t}|เวลา {t}|Waktu {t}|Tiempo {t}|Tempo {t}|Temps {t}|Zeit {t}|Время {t}',
  start: 'Tap or press Space to start|Chạm hoặc nhấn Space để bắt đầu|点击或按空格键开始|タップかスペースキーでスタート|탭하거나 스페이스를 눌러 시작|แตะหรือกด Space เพื่อเริ่ม|Ketuk atau tekan Spasi untuk mulai|Toca o pulsa Espacio para empezar|Toque ou aperte Espaço para começar|Touchez ou appuyez sur Espace pour commencer|Tippe oder drücke Leertaste zum Starten|Нажмите на экран или пробел, чтобы начать',
  again: 'Tap or press Space to play again|Chạm hoặc nhấn Space để chơi lại|点击或按空格键再玩一次|タップかスペースキーでもう一度|탭하거나 스페이스를 눌러 다시 하기|แตะหรือกด Space เพื่อเล่นอีกครั้ง|Ketuk atau tekan Spasi untuk main lagi|Toca o pulsa Espacio para jugar otra vez|Toque ou aperte Espaço para jogar de novo|Touchez ou appuyez sur Espace pour rejouer|Tippe oder drücke Leertaste für eine neue Runde|Нажмите на экран или пробел, чтобы сыграть снова',
  gameOver: 'Game over|Hết lượt chơi|游戏结束|ゲームオーバー|게임 오버|จบเกม|Permainan berakhir|Fin de la partida|Fim de jogo|Partie terminée|Spiel vorbei|Игра окончена',
  youWin: 'You win!|Bạn thắng rồi!|你赢了！|クリア！|승리!|คุณชนะ!|Kamu menang!|¡Has ganado!|Você venceu!|Gagné !|Gewonnen!|Победа!',
  levelClear: 'Level clear!|Qua màn!|过关！|レベルクリア！|레벨 클리어!|ผ่านด่าน!|Level selesai!|¡Nivel superado!|Nível concluído!|Niveau terminé !|Level geschafft!|Уровень пройден!',
  paused: 'Paused|Tạm dừng|已暂停|一時停止中|일시정지|หยุดชั่วคราว|Dijeda|En pausa|Pausado|En pause|Pausiert|Пауза',
  resume: 'Tap or press P to resume|Chạm hoặc nhấn P để chơi tiếp|点击或按 P 键继续|タップかPキーで再開|탭하거나 P를 눌러 계속|แตะหรือกด P เพื่อเล่นต่อ|Ketuk atau tekan P untuk lanjut|Toca o pulsa P para seguir|Toque ou aperte P para continuar|Touchez ou appuyez sur P pour reprendre|Tippe oder drücke P zum Fortsetzen|Нажмите на экран или P, чтобы продолжить',
  hint: 'Hint|Gợi ý|提示|ヒント|힌트|คำใบ้|Petunjuk|Pista|Dica|Indice|Tipp|Подсказка',
  undo: 'Undo|Hoàn tác|撤销|元に戻す|되돌리기|ย้อนกลับ|Urungkan|Deshacer|Desfazer|Annuler|Rückgängig|Отменить',
  newGame: 'New game|Ván mới|新游戏|新しいゲーム|새 게임|เกมใหม่|Permainan baru|Nueva partida|Novo jogo|Nouvelle partie|Neues Spiel|Новая игра',
  shuffle: 'Shuffle|Xáo trộn|洗牌|シャッフル|섞기|สลับ|Acak|Barajar|Embaralhar|Mélanger|Mischen|Перемешать',
  noMoves: 'No moves left|Hết nước đi|没有可走的步了|動かせる手がありません|더 이상 둘 수 없습니다|ไม่มีตาให้เดินแล้ว|Tidak ada langkah lagi|No quedan movimientos|Sem jogadas|Plus aucun coup|Keine Züge mehr|Ходов не осталось',
  easy: 'Easy|Dễ|简单|かんたん|쉬움|ง่าย|Mudah|Fácil|Fácil|Facile|Leicht|Легко',
  medium: 'Medium|Vừa|中等|ふつう|보통|ปานกลาง|Sedang|Medio|Médio|Moyen|Mittel|Средне',
  hard: 'Hard|Khó|困难|むずかしい|어려움|ยาก|Sulit|Difícil|Difícil|Difficile|Schwer|Сложно',
  mistakes: 'Mistakes {n}/{max}|Lỗi {n}/{max}|错误 {n}/{max}|ミス {n}/{max}|실수 {n}/{max}|ผิด {n}/{max}|Salah {n}/{max}|Errores {n}/{max}|Erros {n}/{max}|Erreurs {n}/{max}|Fehler {n}/{max}|Ошибки {n}/{max}',
};
export const COMMON: Record<string, Dict> = Object.fromEntries(
  L.map((lang, i) => [lang, Object.fromEntries(Object.entries(rows).map(([k, v]) => [k, v.split('|')[i] ?? v.split('|')[0]!]))]),
);

/** Language chosen by the portal (?lang=) or the browser, among those offered. */
export function pickLang(available: readonly string[], fallback = 'en'): string {
  try {
    const q = new URL(location.href).searchParams.get('lang');
    const nav = (navigator.language || fallback).slice(0, 2).toLowerCase();
    return [q, nav].find((l): l is string => !!l && available.includes(l)) ?? fallback;
  } catch { return fallback; }
}

export function createI18n(dicts: Record<string, Dict>, fallback = 'en', lang = pickLang(Object.keys({ ...COMMON, ...dicts }), fallback)) {
  const d = { ...COMMON[lang], ...dicts[lang] };
  const fb = { ...COMMON[fallback], ...dicts[fallback] };
  const t = (key: string, vars?: Record<string, string | number>) => {
    let s = d[key] ?? fb[key] ?? key;
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
    return s;
  };
  return Object.assign(t, { lang });
}
