"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, homeFor, saveSession, type Session } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import type { MessageKey } from "@/lib/dictionary";
import { AuthShell, ErrorBox, Icon, PanelCard, fieldBoxClass, inputClass } from "@/components/ui";

const LOGIN_ROLES: { label: MessageKey; icon: string }[] = [
  { label: "login.role.student", icon: "81988" },
  { label: "login.role.staff", icon: "21168" },
  { label: "login.role.admin", icon: "0496a" },
];

export default function LoginPage() {
  const router = useRouter();
  const { t } = useI18n();
  const [loginRole, setLoginRole] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setError("");
    setLoading(true);
    try {
      const session = await api<Session>("/api/auth/login", {
        method: "POST",
        json: { identifier: form.get("identifier"), password: form.get("password") },
      });
      saveSession(session, form.get("remember") === "on");
      if (session.role === "SUPERVISOR") { sessionStorage.setItem("token", session.token); router.push("/supervisor"); } else { router.push(homeFor(session.role)); }
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  }

  return (
    <AuthShell
      copyright={t("login.copyright")}
      footerLinks={[t("login.footer.privacy"), t("login.footer.terms"), t("login.footer.guide")]}
      headerEnd={
        <>
          <span className="flex items-center gap-1.5 text-xs font-semibold text-[#475569]">
            <Icon name="d0772" />
            {t("login.help")}
          </span>
          <span className="size-1 rounded-full bg-[#cbd5e1]" />
          <span className="rounded-full border border-[#d1fae5] bg-[#ecfdf5] px-2.5 py-1 text-xs font-medium text-[#059669]">
            {t("login.unifiedPortal")}
          </span>
        </>
      }
      panel={
        <>
          <div className="absolute -top-16 -right-16 size-64 rounded-full bg-[#157eee]/20 blur-2xl" />
          <div className="absolute -bottom-16 -left-16 size-64 rounded-full bg-amber-500/15 blur-2xl" />
          <div className="relative flex flex-col gap-3">
            <span className="flex w-fit items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 backdrop-blur-sm">
              <Icon name="dbb78" className="size-3.5" />
              <span className="text-xs font-medium text-[#bfdbfe]">{t("login.panel.badge")}</span>
            </span>
            <h3 className="pt-3 text-2xl leading-[33px] font-bold text-white">
              {t("login.panel.titleLine1")}
              <br />
              {t("login.panel.titleLine2")}
            </h3>
            <p className="text-xs leading-[19.5px] text-[#cbd5e1]">{t("login.panel.text")}</p>
            <div className="flex flex-col gap-3.5 pt-5">
              <PanelCard icon="b8689" iconBg="bg-emerald-500/20" title={t("login.panel.card1")} />
              <PanelCard icon="123d6" iconBg="" title={t("login.panel.card2")} />
              <PanelCard icon="9d625" iconBg="bg-amber-400/20" title={t("login.panel.card3")} />
            </div>
          </div>
          <div className="relative mt-8 border-t border-white/10 pt-8">
            <p className="font-poppins text-xs font-medium text-[#cbd5e1]">Al-Balqa Applied University</p>
          </div>
        </>
      }
    >
      <div className="flex flex-col gap-2">
        <span className="flex w-fit items-center gap-2 rounded-full border border-[#dbeafe] bg-[#eff6ff] px-3 py-1">
          <Icon name="0525f" className="size-3.5" />
          <span className="text-xs font-semibold text-[#0284c7]">{t("login.secureBadge")}</span>
        </span>
        <h2 className="pt-4 text-3xl leading-9 font-extrabold text-[#0f172a]">{t("login.welcome")}</h2>
        <p className="pb-6 text-sm leading-[22.75px] text-[#64748b]">{t("login.subtitle")}</p>

        <div className="flex gap-2 rounded-2xl bg-slate-100/80 p-1" role="tablist">
          {LOGIN_ROLES.map((role, i) => (
            <button
              key={role.label}
              type="button"
              role="tab"
              aria-selected={loginRole === i}
              onClick={() => setLoginRole(i)}
              className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs ${
                loginRole === i
                  ? "border border-slate-200/60 bg-white font-bold text-[#005bb5] shadow-sm"
                  : "font-medium text-[#475569]"
              }`}
            >
              <Icon name={role.icon} className="size-3.5" />
              {t(role.label)}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-5 pt-5">
          <label className="flex flex-col gap-1.5">
            <span className="text-xs font-bold text-[#334155]">{t("login.identifier")}</span>
            <span className={fieldBoxClass}>
              <Icon name="0168d" className="ms-4 size-5" />
              <input
                name="identifier"
                required
                autoComplete="username"
                dir="auto"
                placeholder={t("login.identifierPlaceholder")}
                className={`${inputClass} py-3.5`}
              />
            </span>
          </label>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="password" className="text-xs font-bold text-[#334155]">
                {t("login.password")}
              </label>
              <span className="text-xs font-semibold text-[#0284c7]" title={t("login.forgotHint")}>
                {t("login.forgot")}
              </span>
            </div>
            <span className={fieldBoxClass}>
              <Icon name="1934c" className="ms-4 size-5" />
              <input
                id="password"
                name="password"
                type={showPassword ? "text" : "password"}
                required
                autoComplete="current-password"
                placeholder="••••••••••••"
                className={`${inputClass} py-3.5`}
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                aria-label={showPassword ? t("login.hidePassword") : t("login.showPassword")}
                className="me-4"
              >
                <Icon name="95e5d" />
              </button>
            </span>
          </div>

          <div className="flex items-center justify-between pt-1">
            <label className="flex items-center gap-2 text-xs font-medium text-[#475569]">
              <input type="checkbox" name="remember" defaultChecked className="size-4 accent-[#0075ff]" />
              {t("login.remember")}
            </label>
            <span className="flex items-center gap-1 font-poppins text-[11px] text-[#94a3b8]">
              <Icon name="818f4" className="size-3" />
              256-bit SSL
            </span>
          </div>

          <ErrorBox message={error} />

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-linear-to-l from-[#0d3880] to-[#157eee] px-6 py-3.5 text-sm font-bold text-white shadow-[0_10px_15px_-3px_rgba(21,126,238,0.25),0_4px_6px_-4px_rgba(21,126,238,0.25)] transition hover:brightness-110 disabled:opacity-70"
          >
            {loading ? t("login.submitting") : t("login.submit")}
            <Icon name="efca1" className="size-4 ltr:rotate-180" />
          </button>
        </form>

        <div className="relative flex items-center justify-center py-5">
          <div className="h-px flex-1 bg-[#e2e8f0]" />
          <span className="absolute bg-white px-3 text-xs font-medium text-[#94a3b8]">{t("login.orVia")}</span>
        </div>

        <button
          type="button"
          disabled
          title={t("login.unavailable")}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-[#e2e8f0] bg-white px-4 py-3 text-xs font-semibold text-[#334155] shadow-sm"
        >
          <span className="flex size-5 items-center justify-center rounded-lg bg-[#eef6ff]">
            <Icon name="fa0f4" className="size-3.5" />
          </span>
          {t("login.sso")}
        </button>
      </div>

      <div className="mt-8 flex items-center justify-between border-t border-[#f1f5f9] pt-6 text-xs">
        <span className="text-[#475569]">{t("login.noAccount")}</span>
        <Link href="/signup" className="flex items-center gap-1 font-bold text-[#0284c7] hover:underline">
          {t("login.createAccount")}
          <Icon name="6e3e1" className="size-3.5 ltr:rotate-180" />
        </Link>
      </div>
    </AuthShell>
  );
}
