/**
 * Language detection and lookup. Japanese first on a Japanese device.
 * A missing key falls back to English, then Japanese, then the key itself.
 */
import { LOCALES, LANGUAGES, LANGUAGE_NAMES, LANGUAGE_TAGS, FALLBACK } from './locales.js';

export { LANGUAGES, LANGUAGE_NAMES, LANGUAGE_TAGS };

export function detectLanguage(languages = []) {
  const list = Array.isArray(languages) ? languages : [languages];
  for (const raw of list) {
    const tag = String(raw || '').toLowerCase().replaceAll('_', '-');
    if (!tag) continue;
    if (tag.startsWith('zh')) {
      if (/(^|-)hans(-|$)/.test(tag)) return 'zh-Hans';
      if (/(^|-)(hant|tw|hk|mo)(-|$)/.test(tag)) return 'zh-Hant';
      return 'zh-Hans';
    }
    const base = tag.split('-')[0];
    if (base === 'in') return 'id';
    if (LANGUAGES.includes(base)) return base;
  }
  return FALLBACK;
}

export function isLanguage(value) {
  return LANGUAGES.includes(value);
}

export function tr(language, key, vars) {
  const table = LOCALES[language] || {};
  let text = table[key];
  if (text == null) text = LOCALES[FALLBACK][key];
  if (text == null) text = LOCALES.ja[key];
  if (text == null) return String(key);
  if (vars) {
    text = text.replace(/\{(\w+)\}/g, (_, name) => (vars[name] == null ? '' : String(vars[name])));
  }
  return text;
}

export function missingKeys(language) {
  const base = Object.keys(LOCALES.ja);
  const table = LOCALES[language] || {};
  return base.filter((key) => typeof table[key] !== 'string' || !table[key].trim());
}

export function extraKeys(language) {
  const base = new Set(Object.keys(LOCALES.ja));
  return Object.keys(LOCALES[language] || {}).filter((key) => !base.has(key));
}

export function languageTag(language) {
  const i = LANGUAGES.indexOf(language);
  return i >= 0 ? LANGUAGE_TAGS[i] : 'en-US';
}

export function formatNumber(value, language) {
  try {
    return new Intl.NumberFormat(languageTag(language)).format(value);
  } catch {
    return String(value);
  }
}
