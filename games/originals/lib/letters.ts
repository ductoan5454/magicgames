import { LANG } from './kids';

/** How letters are read aloud in Vietnamese first grade; English voices read letter names correctly by themselves. */
const SOUND: Record<string, string> = { A: 'a', Ă: 'á', Â: 'ớ', B: 'bờ', C: 'cờ', D: 'dờ', Đ: 'đờ', E: 'e', Ê: 'ê', G: 'gờ', H: 'hờ', I: 'i', K: 'ca', L: 'lờ', M: 'mờ', N: 'nờ', O: 'o', Ô: 'ô', Ơ: 'ơ', P: 'pờ', Q: 'quờ', R: 'rờ', S: 'sờ', T: 'tờ', U: 'u', Ư: 'ư', V: 'vờ', X: 'xờ', Y: 'i dài' };
export const soundOf = (letter: string): string => LANG === 'vi' ? SOUND[letter.toUpperCase()] ?? letter : letter;
