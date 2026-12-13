"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, homeFor, saveSession, type Session } from "@/lib/api";
import { useFacultyOptions, useI18n } from "@/lib/i18n";
import type { MessageKey } from "@/lib/dictionary";
import { AuthShell, ErrorBox, Icon, PanelCard, fieldBoxClass, inputClass } from "@/components/ui";

// Role icons are two stacked vectors each, positioned as in the Figma file
const ACCOUNT_TYPES: {
  role: string;
  title: MessageKey;
  subtitle: MessageKey;
  vectors: { name: string; box: string; inner: string }[];
}[] = [
  {
    role: "STUDENT",
    title: "signup.type.student.title",
    subtitle: "signup.type.student.subtitle",
    vectors: [
      { name: "20d25", box: "inset-[62.5%_20.83%_12.5%_20.83%]", inner: "inset-[-16.67%_-7.14%]" },
      { name: "2e3a2", box: "inset-[12.5%_33.33%_54.17%_33.33%]", inner: "inset-[-12.5%]" },
    ],
  },
  {
    role: "FACULTY",
    title: "signup.type.faculty.title",
    subtitle: "signup.type.faculty.subtitle",
    vectors: [
      { name: "9268a", box: "top-[20.83%] right-1/2 bottom-[12.5%] left-1/2", inner: "inset-[-6.25%_-0.83px]" },
      { name: "9ca6c", box: "inset-[12.5%_8.33%]", inner: "inset-[-5.56%_-5%]" },
    ],
  },
  {
    role: "STAFF",
    title: "signup.type.staff.title",
    subtitle: "signup.type.staff.subtitle",
    vectors: [
      { name: "4044a", box: "inset-[8.33%_33.33%_16.67%_33.33%]", inner: "inset-[-5.56%_-12.5%]" },
      { name: "e9d57", box: "top-1/4 right-[8.33%] bottom-[16.67%] left-[8.33%]", inner: "inset-[-7.14%_-5%]" },
    ],
  },
];

const PASSWORD_RULE = /^(?=.*[A-Za-z؀-ۿ])(?=.*\d).{8,}$/;

function TextField({ label, icon, ...props }: { label: string; icon: string } & React.ComponentProps<"input">) {
  return (
    <label className="flex flex-1 flex-col gap-1.5">
      <span className="text-xs font-bold text-[#334155]">{label}</span>
      <span className={fieldBoxClass}>
        <Icon name={icon} className="ms-3.5" />
        <input required className={`${inputClass} text-xs`} {...props} />
      </span>
    </label>
  );
}

export default function SignupPage() {
  const router = useRouter();
  const { t, tNode } = useI18n();
  const faculties = useFacultyOptions();
  const [role, setRole] = useState("STUDENT");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    if (!PASSWORD_RULE.test(form.password)) {
      return setError(t("signup.passwordRule"));
    }
    setError("");
    setLoading(true);
    try {
      await api("/api/auth/signup", { method: "POST", json: { ...form, role } });
      const session = await api<Session>("/api/auth/login", {
        method: "POST",
        json: { identifier: form.email, password: form.password },
      });
      saveSession(session, true);
      router.push(homeFor(session.role));
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  }

  return (
    <AuthShell
      copyright={t("signup.copyright")}
      footerLinks={[t("signup.footer.help"), t("signup.footer.faq"), t("signup.footer.support")]}
      headerEnd={
        <>
          <span className="flex items-center gap-1.5 text-xs font-semibold text-[#475569]">
            <Icon name="d0772" />
            {t("signup.faq")}
          </span>
          <span className="size-1 rounded-full bg-[#cbd5e1]" />
          <span className="flex items-center gap-2 text-xs">
            <span className="text-[#64748b]">{t("signup.haveAccount")}</span>
            <Link href="/login" className="font-bold text-[#0284c7] underline">
              {t("common.login")}
            </Link>
          </span>
        </>
      }
      panel={
        <>
          <div className="absolute -top-16 -right-16 size-64 rounded-full bg-emerald-500/15 blur-2xl" />
          <div className="absolute -bottom-16 -left-16 size-64 rounded-full bg-[#157eee]/20 blur-2xl" />
          <div className="relative flex flex-col gap-3">
            <span className="w-fit rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-[#6ee7b7] backdrop-blur-sm">
              {t("signup.panel.badge")}
            </span>
            <h3 className="pt-3 text-2xl leading-[33px] font-bold text-white">
              {t("signup.panel.titleLine1")}
              <br />
              {t("signup.panel.titleLine2")}
            </h3>
            <p className="text-xs leading-[19.5px] text-[#cbd5e1]">{t("signup.panel.text")}</p>
            <div className="flex flex-col gap-3.5 pt-5">
              <PanelCard
                icon="b03c8"
                iconBg="bg-emerald-500/20"
                title={t("signup.panel.card1.title")}
                text={t("signup.panel.card1.text")}
              />
              <PanelCard
                icon="58ca1"
                iconBg="bg-blue-400/20"
                title={t("signup.panel.card2.title")}
                text={t("signup.panel.card2.text")}
              />
              <PanelCard
                icon="222b8"
                iconBg="bg-amber-400/20"
                title={t("signup.panel.card3.title")}
                text={t("signup.panel.card3.text")}
              />
            </div>
          </div>
          <div className="relative mt-8 flex items-center justify-between border-t border-white/10 pt-8">
            <p className="font-poppins text-xs font-medium text-[#cbd5e1]">Al-Balqa Applied University</p>
            <p className="text-[11px] text-[#94a3b8]">{t("signup.panel.footer")}</p>
          </div>
        </>
      }
    >
      <div className="flex flex-col gap-2">
        <h2 className="pt-3 text-3xl leading-9 font-extrabold text-[#0f172a]">{t("signup.title")}</h2>
        <p className="text-sm leading-[22.75px] text-[#64748b]">{t("signup.subtitle")}</p>

        <fieldset className="flex flex-col gap-2 pt-4">
          <legend className="pb-2 text-xs font-bold text-[#334155]">{t("signup.accountType")}</legend>
          <div className="flex gap-2">
            {ACCOUNT_TYPES.map((type) => {
              const active = role === type.role;
              return (
                <label
                  key={type.role}
                  className={`flex flex-1 cursor-pointer flex-col items-center justify-center rounded-2xl px-3 py-3.5 text-center transition ${
                    active ? "border-2 border-[#0284c7] bg-blue-50/50" : "border border-[#e2e8f0] bg-white hover:border-slate-300"
                  }`}
                >
                  <input
                    type="radio"
                    name="accountType"
                    aria-label={t(type.title)}
                    className="sr-only"
                    checked={active}
                    onChange={() => setRole(type.role)}
                  />
                  <span className="relative mb-1 size-5 overflow-hidden">
                    {type.vectors.map((v) => (
                      <span key={v.name} className={`absolute ${v.box}`}>
                        <span className={`absolute ${v.inner}`}>
                          <Icon name={v.name} className="size-full" />
                        </span>
                      </span>
                    ))}
                  </span>
                  <span className={`text-xs font-bold ${active ? "text-[#0d3880]" : "text-[#334155]"}`}>{t(type.title)}</span>
                  <span className={`text-[10px] ${active ? "text-[#64748b]" : "text-[#94a3b8]"}`}>{t(type.subtitle)}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 pt-4">
          <div className="flex flex-col gap-4 sm:flex-row">
            <TextField
              label={t("signup.fullName")}
              icon="da845"
              name="fullName"
              placeholder={t("signup.fullNamePlaceholder")}
            />
            <TextField
              label={t("signup.universityId")}
              icon="7d35f"
              name="universityId"
              placeholder={t("signup.universityIdPlaceholder")}
              dir="auto"
            />
          </div>
          <div className="flex flex-col gap-4 sm:flex-row">
            <label className="flex flex-1 flex-col gap-1.5">
              <span className="text-xs font-bold text-[#334155]">{t("signup.faculty")}</span>
              <span className={`${fieldBoxClass} relative`}>
                <Icon name="aeb65" className="ms-3.5" />
                <select name="faculty" required defaultValue="" className={`${inputClass} appearance-none text-xs`}>
                  <option value="" disabled>
                    {t("signup.facultyPlaceholder")}
                  </option>
                  {faculties.map((faculty) => (
                    <option key={faculty.value} value={faculty.value}>
                      {faculty.label}
                    </option>
                  ))}
                </select>
                <Icon name="a762f" className="pointer-events-none me-3.5" />
              </span>
            </label>
            <TextField
              label={t("signup.email")}
              icon="16ac7"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="student@bau.edu.jo"
              dir="ltr"
            />
          </div>
          <div className="flex flex-col gap-4 sm:flex-row">
            <TextField
              label={t("signup.phone")}
              icon="c7298"
              name="phone"
              type="tel"
              placeholder="079 XXXXXXX"
              dir="ltr"
              required={false}
            />
            <TextField
              label={t("signup.password")}
              icon="a4206"
              name="password"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••••••"
            />
          </div>

          <p className="flex items-center gap-2 rounded-xl bg-slate-100/60 p-2.5 text-[11px] text-[#64748b]">
            <Icon name="3a5f9" className="size-3.5" />
            {t("signup.passwordRule")}
          </p>

          <label className="flex items-start gap-2.5 pt-1 text-xs leading-[16.5px] text-[#475569]">
            <input type="checkbox" required className="mt-0.5 size-3.5 accent-[#0284c7]" />
            <span>
              {tNode("signup.agree", {
                honor: <b className="text-[#0284c7]">{t("signup.honorCode")}</b>,
                policy: <b className="text-[#0284c7]">{t("signup.privacyPolicy")}</b>,
              })}
            </span>
          </label>

          <ErrorBox message={error} />

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-linear-to-l from-[#0d3880] to-[#157eee] px-6 py-3.5 text-sm font-bold text-white shadow-[0_10px_15px_-3px_rgba(21,126,238,0.25),0_4px_6px_-4px_rgba(21,126,238,0.25)] transition hover:brightness-110 disabled:opacity-70"
          >
            <Icon name="90a7c" />
            {loading ? t("signup.submitting") : t("signup.submit")}
          </button>
        </form>
      </div>

      <div className="mt-7 flex items-center justify-between border-t border-[#f1f5f9] pt-5 text-xs">
        <span className="text-[#475569]">{t("signup.alreadyRegistered")}</span>
        <Link href="/login" className="flex items-center gap-1 font-bold text-[#0284c7] hover:underline">
          {t("signup.goToLogin")}
          <Icon name="6e3e1" className="size-3.5 ltr:rotate-180" />
        </Link>
      </div>
    </AuthShell>
  );
}
