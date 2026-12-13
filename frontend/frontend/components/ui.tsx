/* eslint-disable @next/next/no-img-element */
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { api, clearSession, getSession, type Announcement, type Session } from "@/lib/api";
import { useI18n, type Lang } from "@/lib/i18n";
import type { MessageKey } from "@/lib/dictionary";

/** Icons are the SVGs exported from the Figma file, stored in public/figma */
export function Icon({ name, className = "size-4" }: { name: string; className?: string }) {
  return <img src={`/figma/${name}.svg`} alt="" className={`block shrink-0 ${className}`} />;
}

export const inputClass =
  "min-w-0 flex-1 bg-transparent px-3 py-3 text-sm text-[#0f172a] outline-none placeholder:text-[#94a3b8]";

export const fieldBoxClass =
  "flex items-center rounded-2xl border border-[#e2e8f0] bg-slate-50/50 transition focus-within:border-[#0284c7] focus-within:bg-white focus-within:ring-4 focus-within:ring-sky-100";

/** Arabic / English switch; `dark` is for the blue headers */
export function LangToggle({ dark = false, className = "" }: { dark?: boolean; className?: string }) {
  const { lang, setLang, t } = useI18n();
  const options: { value: Lang; label: MessageKey; hint: MessageKey }[] = [
    { value: "ar", label: "lang.ar", hint: "lang.toArabic" },
    { value: "en", label: "lang.en", hint: "lang.toEnglish" },
  ];

  return (
    <div
      role="group"
      aria-label={t("lang.switchLabel")}
      className={`flex shrink-0 items-center gap-0.5 rounded-[21.6px] border p-0.5 ${
        dark ? "border-white/20 bg-white/10 backdrop-blur-sm" : "border-slate-200/80 bg-slate-100/90"
      } ${className}`}
    >
      {options.map((option) => {
        const active = lang === option.value;
        return (
          <button
            key={option.value}
            type="button"
            lang={option.value}
            onClick={() => setLang(option.value)}
            aria-pressed={active}
            title={t(option.hint)}
            className={`rounded-[21.6px] px-2.5 py-1 text-[11px] whitespace-nowrap transition ${
              active
                ? "bg-white font-bold text-[#0c3b84] shadow-sm"
                : dark
                  ? "font-semibold text-white/80 hover:text-white"
                  : "font-semibold text-[#475569] hover:text-[#0f172a]"
            }`}
          >
            {t(option.label)}
          </button>
        );
      })}
    </div>
  );
}

export function ErrorBox({ message }: { message: string }) {
  const { tError } = useI18n();
  if (!message) return null;
  return (
    <p role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
      {tError(message)}
    </p>
  );
}

export function Badge({ className, dot, children }: { className: string; dot?: string; children: ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full border border-transparent px-2.5 py-1 text-xs font-bold whitespace-nowrap ${className}`}>
      {dot && <span className={`size-1.5 rounded-full ${dot}`} />}
      {children}
    </span>
  );
}

export const STATUS_STYLE: Record<string, { badge: string; dot: string }> = {
  RECEIVED: { badge: "bg-[#f1f5f9] text-[#475569]", dot: "bg-[#94a3b8]" },
  UNDER_REVIEW: { badge: "bg-blue-50 text-[#1d4ed8]", dot: "bg-[#3b82f6]" },
  DECISION_MADE: { badge: "bg-indigo-50 text-indigo-700", dot: "bg-indigo-500" },
  CLOSED: { badge: "bg-[#ecfdf5] text-[#047857]", dot: "bg-[#10b981]" },
};

export function StatusBadge({ status }: { status: string }) {
  const { labels } = useI18n();
  const style = STATUS_STYLE[status] ?? STATUS_STYLE.RECEIVED;
  return (
    <Badge className={style.badge} dot={style.dot}>
      {labels.statuses[status] ?? status}
    </Badge>
  );
}

/** Account menu (links for the user's role + logout); shows a login link when signed out */
export function UserMenu({ dark = false }: { dark?: boolean }) {
  const router = useRouter();
  const { t, labels } = useI18n();
  const menuRef = useRef<HTMLDetailsElement>(null);
  const [session, setSession] = useState<Session | null | undefined>(undefined);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- storage is only readable after mount
    setSession(getSession());
    const closeOnOutsideClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) menuRef.current.open = false;
    };
    document.addEventListener("click", closeOnOutsideClick);
    return () => document.removeEventListener("click", closeOnOutsideClick);
  }, []);

  if (session === undefined) return <span className="size-9" />;
  if (!session) {
    return (
      <Link
        href="/login"
        className={`rounded-[21.6px] px-4 py-2 text-xs font-bold whitespace-nowrap ${dark ? "border border-white/20 bg-white/10 text-white hover:bg-white/15" : "bg-[#0c3b84] text-white hover:brightness-110"}`}
      >
        {t("common.login")}
      </Link>
    );
  }

  const links: [string, MessageKey][] =
    session.role === "SYSADMIN"
      ? [
          ["/admin", "common.adminPanel"],
          ["/analytics", "common.reports"],
        ]
      : [
          ["/requests", "common.myRequests"],
          ["/requests/new", "common.newRequest"],
          ["/track", "common.trackByRef"],
        ];

  return (
    <details ref={menuRef} className="relative">
      <summary
        className={`flex cursor-pointer list-none items-center gap-2.5 rounded-[21.6px] border py-1.5 ps-1.5 pe-3 shadow-sm transition [&::-webkit-details-marker]:hidden ${
          dark ? "border-white/20 bg-white/10 text-white hover:bg-white/15" : "border-slate-200/80 bg-white text-[#0f172a] hover:bg-slate-50"
        }`}
      >
        <span className="relative flex size-8 items-center justify-center rounded-xl bg-[linear-gradient(45deg,#0c3b84,#1a56b8)]">
          <Icon name="9087d" className="size-3" />
          <span className="absolute -end-0.5 -bottom-0.5 size-2.5 rounded-full bg-[#10b981] shadow-[0_0_0_2px_white]" />
        </span>
        <span className="hidden text-start md:block">
          <span className="block max-w-[140px] truncate text-xs leading-4 font-bold">{session.fullName}</span>
          <span className={`block text-[11px] ${dark ? "text-blue-100/80" : "text-[#64748b]"}`}>{labels.roles[session.role]}</span>
        </span>
        <span className={`text-[10px] ${dark ? "text-white/60" : "text-[#94a3b8]"}`}>▾</span>
      </summary>
      <div className="absolute top-full end-0 z-30 mt-2 w-56 rounded-2xl border border-slate-200/80 bg-white p-2 text-[#334155] shadow-xl">
        <p className="border-b border-slate-100 px-3 pt-1 pb-2 text-xs text-[#64748b]">
          <b className="block truncate text-[#0f172a]">{session.fullName}</b>
          {labels.roles[session.role]}
        </p>
        {links.map(([href, label]) => (
          <Link key={href} href={href} className="mt-1 block rounded-xl px-3 py-2 text-sm font-semibold hover:bg-slate-50">
            {t(label)}
          </Link>
        ))}
        <button
          type="button"
          onClick={() => {
            clearSession();
            router.replace("/login");
          }}
          className="mt-1 block w-full rounded-xl px-3 py-2 text-start text-sm font-semibold text-rose-600 hover:bg-rose-50"
        >
          {t("common.logout")}
        </button>
      </div>
    </details>
  );
}

/** White frosted header of the student portal pages (my requests, new request) */
export function PortalHeader() {
  const { t } = useI18n();
  return (
    <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/80 px-4 shadow-[0_1px_3px_rgba(0,0,0,0.03)] backdrop-blur-md sm:px-16">
      <div className="mx-auto flex max-w-[1152px] items-center justify-between py-3 sm:px-8">
        <Link href="/" className="flex items-center gap-3.5">
          <span className="flex size-10 items-center justify-center rounded-xl bg-[linear-gradient(45deg,#1d4ed8,#1e40af_50%,#312e81)] shadow-[0_0_0_2px_white,0_4px_6px_-1px_rgba(30,58,138,0.2)]">
            <Icon name="b0e52" className="size-[18px]" />
          </span>
          <span>
            <span className="flex items-center gap-2">
              <span className="text-base font-extrabold tracking-tight text-[#0f172a]">BAU</span>
              <span className="rounded-md border border-blue-200/70 bg-[#eff6ff] px-1.5 py-0.5 font-poppins text-[10px] font-bold tracking-wide text-[#1e40af]">
                PORTAL
              </span>
            </span>
            <span className="block text-[11px] font-medium text-[#64748b]">{t("common.university")}</span>
          </span>
        </Link>
        <span className="hidden items-center gap-2 rounded-full border border-slate-200/80 bg-slate-50/90 px-3 py-1 lg:flex">
          <span className="size-2 rounded-full bg-[#2563eb]" />
          <span className="text-xs font-bold text-[#1e293b]">{t("portal.systemBadge")}</span>
        </span>
        <div className="flex items-center gap-3">
          <span className="hidden items-center gap-2 rounded-full border border-slate-200/90 bg-slate-50/90 px-3 py-1.5 shadow-sm xl:flex">
            <span className="relative flex size-2">
              <span className="absolute inset-0 animate-ping rounded-full bg-[#34d399] opacity-75" />
              <span className="size-2 rounded-full bg-[#10b981]" />
            </span>
            <span className="text-xs font-semibold text-[#334155]">{t("portal.servicesPortal")}</span>
          </span>
          <LangToggle />
          <UserMenu />
        </div>
      </div>
    </header>
  );
}

export function PortalFooter() {
  const { t } = useI18n();
  return (
    <footer className="mt-10 flex flex-wrap items-center justify-center gap-4 text-xs text-[#94a3b8]">
      <span className="flex items-center gap-1.5 font-medium text-[#475569]">
        <Icon name="760c0" className="h-3.5 w-[15px]" />
        {t("common.university")} • <span className="font-poppins text-[11px] text-[#64748b]">{t("common.universityEn")}</span>
      </span>
      <span className="text-[#cbd5e1]">•</span>
      <span className="flex items-center gap-1.5 text-[#64748b]">
        <Icon name="d88a6" className="h-[13px] w-2.5" />
        {t("portal.secureFooter")}
      </span>
      <span className="text-[#cbd5e1]">•</span>
      <span>
        {t("common.rights")} <span className="font-poppins">2026</span>
      </span>
    </footer>
  );
}

/** Latest announcements published by the administration (shown on student pages) */
export function Announcements({ className = "" }: { className?: string }) {
  const { t, fmt } = useI18n();
  const [items, setItems] = useState<Announcement[]>([]);
  useEffect(() => {
    api<Announcement[]>("/api/announcements").then(setItems).catch(() => {});
  }, []);
  if (!items.length) return null;
  return (
    <section aria-label={t("portal.announcements")} className={`flex w-full flex-col gap-2 ${className}`}>
      {items.slice(0, 2).map((a) => (
        <div key={a.id} className="flex items-start gap-3 rounded-2xl border border-amber-200/70 bg-amber-50/90 px-4 py-3 shadow-sm">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-amber-100">
            <Icon name="6e19a" className="h-[13.3px] w-[16.7px]" />
          </span>
          <div className="min-w-0">
            <p className="text-sm font-bold text-[#92400e]">
              {a.title}
              <span className="ms-2 text-[11px] font-medium text-amber-700/70">
                {a.author} • {fmt.timeAgo(a.createdAt)}
              </span>
            </p>
            <p className="pt-0.5 text-xs leading-5 whitespace-pre-line text-[#78350f]">{a.body}</p>
          </div>
        </div>
      ))}
    </section>
  );
}

/** Shared frame of the login and signup screens: header, card with the dark brand panel, footer */
export function AuthShell({
  headerEnd,
  panel,
  footerLinks,
  copyright,
  children,
}: {
  headerEnd: ReactNode;
  panel: ReactNode;
  footerLinks: string[];
  copyright: string;
  children: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <div
      className="flex min-h-screen flex-col"
      style={{
        background:
          "radial-gradient(circle at 0 0, rgba(21,126,238,0.08), transparent 50%), radial-gradient(circle at 100% 0, rgba(13,56,128,0.06), transparent 50%), radial-gradient(circle at 50% 100%, rgba(21,126,238,0.04), transparent 60%), #f8faff",
      }}
    >
      <header className="sticky top-0 z-10 border-b border-[#f1f5f9] bg-white/70 px-6 py-4 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-[linear-gradient(45deg,#0c2459,#0284c7)] shadow-md shadow-[#0c2459]/10">
              <Icon name="8f26e" className="size-5" />
            </div>
            <div>
              <h1 className="text-sm leading-[17.5px] font-bold text-[#0f172a]">{t("common.university")}</h1>
              <p className="text-xs text-[#64748b]">{t("common.systemName")}</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden items-center gap-3 md:flex">{headerEnd}</span>
            <LangToggle />
          </div>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10">
        <div className="grid w-full max-w-[1024px] overflow-hidden rounded-3xl border border-slate-200/80 bg-white/95 shadow-[0_25px_50px_-12px_rgba(0,0,0,0.25)] backdrop-blur lg:grid-cols-12">
          <div className="flex flex-col justify-between p-8 sm:p-12 lg:col-span-7">{children}</div>
          <aside className="relative hidden flex-col justify-between overflow-hidden bg-[linear-gradient(125.7deg,#0f172a_0%,#0c2459_50%,#0d3880_100%)] p-12 lg:col-span-5 lg:flex">
            {panel}
          </aside>
        </div>
      </main>

      <footer className="border-t border-slate-200/60 bg-white/40 px-4 py-4">
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-3 text-[#64748b]">
          <p className="text-xs">{copyright}</p>
          <nav className="flex items-center gap-4 text-[11px]">
            {footerLinks.map((link, i) => (
              <span key={link} className="flex items-center gap-4">
                {i > 0 && <span>•</span>}
                {link}
              </span>
            ))}
          </nav>
        </div>
      </footer>
    </div>
  );
}

/** Feature card used in the dark brand panel of the auth screens */
export function PanelCard({ icon, iconBg, title, text }: { icon: string; iconBg: string; title: string; text?: string }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/5 p-3.5 backdrop-blur-[2px]">
      <div className={`mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg ${iconBg}`}>
        <Icon name={icon} />
      </div>
      <div>
        <h4 className="text-xs font-bold text-white">{title}</h4>
        {text && <p className="mt-0.5 text-[11px] leading-[16.5px] text-[#cbd5e1]">{text}</p>}
      </div>
    </div>
  );
}
