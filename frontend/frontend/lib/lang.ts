/**
 * The language primitives shared by the server (the root layout reads the
 * cookie) and the client (`lib/i18n.tsx`). Keep this module free of
 * "use client" so both sides can import it.
 */
export type Lang = "ar" | "en";

/** Written by the language switch, read by the root layout on every request */
export const LANG_COOKIE = "lang";

export const dirOf = (lang: Lang) => (lang === "ar" ? "rtl" : "ltr");

export const normalizeLang = (value: string | undefined | null): Lang => (value === "en" ? "en" : "ar");
