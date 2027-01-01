/**
 * Reads short prompts aloud with the device's own voices (Web Speech API), for children who cannot read yet.
 * Silent when the device has no voice for the language: a Vietnamese word read by an English voice teaches the wrong sound.
 */
const synth = (): SpeechSynthesis | null => { try { return globalThis.speechSynthesis ?? null; } catch { return null; } };
let voices: SpeechSynthesisVoice[] = [];
const load = (): void => { voices = synth()?.getVoices() ?? []; };
load();
synth()?.addEventListener?.('voiceschanged', load);

const voiceFor = (lang: string): SpeechSynthesisVoice | undefined => voices.find((v) => v.lang.toLowerCase().startsWith(lang) && v.localService) ?? voices.find((v) => v.lang.toLowerCase().startsWith(lang));
export const canSpeak = (lang: string): boolean => !!voiceFor(lang);
export function hush(): void { synth()?.cancel(); }
export function speak(words: string, lang: string, volume = 1): void {
  const s = synth(), v = voiceFor(lang);
  if (!s || !v || volume <= 0) return;
  s.cancel();
  const u = new SpeechSynthesisUtterance(words);
  u.voice = v; u.lang = v.lang; u.rate = 0.85; u.pitch = 1.1; u.volume = Math.min(1, volume);
  s.speak(u);
}
