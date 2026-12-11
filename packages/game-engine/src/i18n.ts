/** Minimal localization: picks a dictionary by `lang` query param or browser language. */
export type Dict = Record<string, string>;
export function createI18n(dicts: Record<string, Dict>, fallback = 'en') {
  let lang = fallback;
  try {
    const q = new URL(location.href).searchParams.get('lang');
    const nav = (navigator.language || fallback).slice(0, 2);
    lang = [q, nav].find((l): l is string => !!l && l in dicts) ?? fallback;
  } catch { /* non-browser */ }
  const d = dicts[lang] ?? dicts[fallback] ?? {};
  const fb = dicts[fallback] ?? {};
  return (key: string, vars?: Record<string, string | number>) => {
    let s = d[key] ?? fb[key] ?? key;
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
    return s;
  };
}
