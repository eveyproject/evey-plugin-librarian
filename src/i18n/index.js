// Messages and formats in the reader's language. Views and actions only
// ever call t() and the formatters built here: the one place that knows a
// locale, Intl included.
import { ageOf, formatSize } from "../domain/format.js";
import { qualityLine } from "../domain/quality.js";
import en from "./en.js";
import fr from "./fr.js";

export const CATALOGS = { en, fr };

/**
 * @typedef {Object} I18n
 * @property {(key: string, ...args: any[]) => string} t the message of a key, with its arguments
 * @property {string} lang two letters, as the host gave them: dates follow
 *   it even when the messages fall back to English
 * @property {(bytes: number|string) => string} size "4.2 GB", "4,2 Go"; empty for nothing
 * @property {(quality: object, withHeight?: boolean) => string} quality see domain/quality.js
 * @property {(date?: string) => string} date a YYYY-MM-DD date as the reader writes it
 * @property {(moment: string|undefined, now: number) => string} ago "3 days ago", "yesterday"; empty for no date
 */

/**
 * @param {string} [locale] the host's locale, "fr" or "fr-FR"
 * @returns {I18n}
 */
export function createI18n(locale) {
  const lang = String(locale || "en").slice(0, 2);
  const messages = Object.prototype.hasOwnProperty.call(CATALOGS, lang) ? CATALOGS[lang] : en;

  function t(key, ...args) {
    const message = messages[key];
    return typeof message === "function" ? message(...args) : message;
  }

  function date(text) {
    if (!text) return "";
    const parsed = new Date(String(text) + "T00:00:00");
    if (isNaN(parsed.getTime())) return String(text);
    try {
      return parsed.toLocaleDateString(lang, { year: "numeric", month: "short", day: "numeric" });
    } catch (err) {
      return String(text);
    }
  }

  function ago(moment, now) {
    const age = ageOf(moment, now);
    if (!age) return "";
    try {
      return new Intl.RelativeTimeFormat(lang, { numeric: "auto" }).format(-age.count, age.unit);
    } catch (err) {
      return String(moment).slice(0, 10);
    }
  }

  return {
    t,
    lang,
    size: (bytes) => formatSize(bytes, messages.units, messages.decimal),
    quality: (quality, withHeight) => qualityLine(quality, withHeight, messages.decimal),
    date,
    ago,
  };
}
