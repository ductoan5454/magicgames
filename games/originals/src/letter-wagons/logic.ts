import { shuffle, type Rng } from '@magic-games/game-engine';
import type { Picture } from '../../lib/kidart';

export interface Word { word: string; pic: Picture; lang: 'vi' | 'en'; /** Vietnamese meaning, for the English lessons */ vi?: string }
const VI = 'cá:fish bò:cow gà:chicken xe:car lá:leaf ô:umbrella voi:elephant hoa:flower sao:star cây:tree ong:bee cam:orange táo:apple mèo:cat chó:dog nhà:house thỏ:rabbit rùa:turtle vịt:duck ếch:frog nho:grapes ngô:corn chim:bird bánh:cake sách:book bóng:ball trứng:egg chuối:banana trăng:moon thuyền:boat giường:bed chuông:bell diều:kite'.split(' ');
const EN = 'cat:mèo dog:chó pig:lợn cow:bò bee:ong sun:mặt trời egg:trứng car:xe bus:xe buýt hat:mũ cup:cốc key:chìa khoá bed:giường fish:cá duck:vịt frog:ếch bird:chim moon:trăng star:sao tree:cây book:sách ball:bóng boat:thuyền cake:bánh corn:ngô milk:sữa kite:diều bell:chuông leaf:lá sock:tất apple:táo house:nhà train:tàu hoả bread:bánh mì grapes:nho orange:cam banana:chuối carrot:cà rốt flower:hoa rabbit:thỏ turtle:rùa balloon:bóng bay chicken:gà elephant:voi umbrella:ô'.replace(/ ([a-z]+:)/g, '|$1').split('|');
const vi: Word[] = VI.map((s) => { const [word, pic] = s.split(':'); return { word: word!.normalize('NFC'), pic: pic as Picture, lang: 'vi' }; });
const en: Word[] = EN.map((s) => { const [word, m] = s.split(':'); return { word: word!, pic: word as Picture, lang: 'en', vi: m!.normalize('NFC') }; });
const by = (list: Word[], a: number, b: number) => list.filter((w) => w.word.length >= a && w.word.length <= b);
/** Lessons per interface language. Vietnamese children also get two lessons with English words. */
export const LESSONS: Record<'vi' | 'en', Word[][]> = {
  vi: [by(vi, 1, 3).slice(0, 14), by(vi, 3, 4).slice(6), by(vi, 5, 9).concat(by(vi, 4, 4).slice(0, 5)), by(en, 3, 3), by(en, 4, 5)],
  en: [by(en, 3, 3), by(en, 4, 4), by(en, 5, 9)],
};
/** Letters that are easy to mix up: the same vowel with another tone or hat teaches Vietnamese spelling best. */
const FAMILIES = ['aàáảãạăâ', 'eèéẻẽẹêếề', 'iìíỉĩịy', 'oòóỏõọôốồơờ', 'uùúủũụưừứ', 'dđbp', 'mn', 'ck', 'sx', 'gq', 'tl', 'hk', 'rs', 'vw', 'fj'];
const plain = (c: string): boolean => /^[a-z]$/.test(c);
export function tilesFor(w: Word, extra: number, rng: Rng): string[] {
  const letters = [...w.word], pool: string[] = [];
  for (const c of letters) for (const f of FAMILIES) if (f.includes(c)) pool.push(...[...f].filter((d) => !letters.includes(d) && (w.lang === 'vi' ? !'fjw'.includes(d) : plain(d))));
  const more = [...(w.lang === 'vi' ? 'aebcghlmnotuv' : 'abcdefghilmnoprstu')].filter((d) => !letters.includes(d) && !pool.includes(d));
  const picks = [...new Set(shuffle(rng, pool))].slice(0, Math.ceil(extra / 2)); picks.push(...shuffle(rng, more).slice(0, extra - picks.length));
  return shuffle(rng, [...letters, ...picks]);
}
export const deck = (list: Word[], n: number, rng: Rng): Word[] => shuffle(rng, [...list]).slice(0, n);
