"use client";

import { Fragment, createContext, useCallback, useContext, useLayoutEffect, useMemo, useState, type ReactNode } from "react";
import { SERVER_ERRORS_EN, ar, en, type MessageKey } from "@/lib/dictionary";
import { DEPARTMENT_KEYS, FACULTIES, PRIORITY_KEYS, REQUEST_TYPE_KEYS, ROLE_KEYS, STATUS_KEYS, type Step } from "@/lib/api";
import { LANG_COOKIE, dirOf, type Lang } from "@/lib/lang";

export type { Lang };

const DICTIONARIES: Record<Lang, Record<string, string>> = { ar, en };

/** Locale tags used for dates, numbers and relative times (Latin digits in both) */
const LOCALE: Record<Lang, string> = { ar: "ar-JO-u-nu-latn", en: "en-GB" };

const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

function fill(text: string, values?: Record<string, string | number>) {
  if (!values) return text;
  return text.replace(/\{(\w+)\}/g, (match, name) => (name in values ? String(values[name]) : match));
}

type I18n = {
  lang: Lang;
  dir: "rtl" | "ltr";
  setLang: (lang: Lang) => void;
  /** Translate a key, filling `{placeholders}` from `values` */
  t: (key: MessageKey, values?: Record<string, string | number>) => string;
  /** Same as `t`, but `{placeholders}` may be React nodes (bold text, icons, …) */
  tNode: (key: MessageKey, values: Record<string, ReactNode>) => ReactNode;
  /** English wording for an error message raised by the backend, when known */
  tError: (message: string) => string;
  /** Labels of the backend enums, keyed by their stored value */
  labels: {
    requestTypes: Record<string, string>;
    departments: Record<string, string>;
    statuses: Record<string, string>;
    priorities: Record<string, string>;
    roles: Record<string, string>;
    faculty: (value: string | null | undefined) => string;
  };
  fmt: {
    /** Digits in the script of the current language */
    num: (value: number | string) => string;
    timeAgo: (iso: string) => string;
    dateTime: (iso: string | Date, options: Intl.DateTimeFormatOptions) => string;
    duration: (ms: number) => string;
    stepTitle: (step: Step) => string;
    stepDescription: (step: Step) => string;
  };
};

const I18nContext = createContext<I18n | null>(null);

/**
 * `initial` comes from the `lang` cookie, read by the root layout, so the
 * server renders the same language the visitor last chose — no flash and no
 * hydration mismatch. Switching afterwards only needs React state plus the
 * cookie for the next visit.
 */
export function LanguageProvider({ initial, children }: { initial: Lang; children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(initial);

  // Keep <html lang/dir> and the tab title in step with the chosen language.
  // No dependency list: React resets the attributes it manages on <html>
  // whenever the root layout re-renders (and on its development remount), so
  // this re-applies them.
  useLayoutEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = dirOf(lang);
    document.title = DICTIONARIES[lang]["meta.title"];
  });

  const setLang = useCallback((next: Lang) => {
    document.cookie = `${LANG_COOKIE}=${next}; path=/; max-age=31536000; SameSite=Lax`;
    setLangState(next);
  }, []);

  const value = useMemo<I18n>(() => {
    const dict = DICTIONARIES[lang];
    const t = (key: MessageKey, values?: Record<string, string | number>) => fill(dict[key] ?? key, values);
    const label = (prefix: string, keys: readonly string[]) =>
      Object.fromEntries(keys.map((key) => [key, t(`${prefix}.${key}` as MessageKey)]));
    const num = (input: number | string) =>
      lang === "ar" ? String(input).replace(/\d/g, (d) => ARABIC_DIGITS[+d]) : String(input);

    return {
      lang,
      dir: dirOf(lang),
      setLang,
      t,
      tNode: (key, values) =>
        (dict[key] ?? key).split(/(\{\w+\})/).map((part, i) => {
          const name = /^\{(\w+)\}$/.exec(part)?.[1];
          return <Fragment key={i}>{name && name in values ? values[name] : part}</Fragment>;
        }),
      tError: (message) =>
        // "@network" & co. are raised by lib/api.ts; everything else is the
        // backend's own (Arabic) wording.
        message.startsWith("@")
          ? t(`error.${message.slice(1)}` as MessageKey)
          : lang === "en"
            ? (SERVER_ERRORS_EN[message] ?? message)
            : message,
      labels: {
        requestTypes: label("requestType", REQUEST_TYPE_KEYS),
        departments: label("department", DEPARTMENT_KEYS),
        statuses: label("status", STATUS_KEYS),
        priorities: label("priority", PRIORITY_KEYS),
        roles: label("role", ROLE_KEYS),
        faculty: (value) => (value ? t(`faculty.${value}` as MessageKey) : ""),
      },
      fmt: {
        num,
        timeAgo: (iso) => {
          const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
          const rtf = new Intl.RelativeTimeFormat(LOCALE[lang], { numeric: "auto" });
          if (minutes < 60) return rtf.format(-minutes, "minute");
          if (minutes < 1440) return rtf.format(-Math.round(minutes / 60), "hour");
          return rtf.format(-Math.round(minutes / 1440), "day");
        },
        dateTime: (value, options) => new Date(value).toLocaleString(LOCALE[lang], options),
        duration: (ms) => {
          const hours = ms / (60 * 60 * 1000);
          return hours < 24
            ? t("admin.duration.hours", { n: Math.max(1, Math.round(hours)) })
            : t("admin.duration.days", { n: (hours / 24).toFixed(1) });
        },
        // The four timeline steps are created by the backend in Arabic, so they
        // are translated by step number and fall back to the stored text.
        stepTitle: (step) => dict[`timeline.${step.stepNumber}.title`] ?? step.title,
        stepDescription: (step) => dict[`timeline.${step.stepNumber}.description`] ?? step.description,
      },
    };
  }, [lang, setLang]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  const value = useContext(I18nContext);
  if (!value) throw new Error("useI18n must be used inside <LanguageProvider>");
  return value;
}

/** Faculty options for the signup form: Arabic value (stored), localized label */
export function useFacultyOptions() {
  const { labels } = useI18n();
  return FACULTIES.map((value) => ({ value, label: labels.faculty(value) }));
}
