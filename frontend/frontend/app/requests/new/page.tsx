"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import type { MessageKey } from "@/lib/dictionary";
import { Announcements, Icon, PortalFooter, PortalHeader } from "@/components/ui";

const STEPS: MessageKey[] = ["newReq.step1", "newReq.step2", "newReq.step3"];

function SelectField({ label, name, icon, placeholder, options }: {
  label: string;
  name: string;
  icon: string;
  placeholder: string;
  options: Record<string, string>;
}) {
  const { t } = useI18n();
  return (
    <label className="flex flex-1 flex-col gap-2">
      <span className="flex items-center justify-between">
        <span className="text-sm font-semibold text-[#1e293b]">
          {label} <span className="font-bold text-[#f43f5e]">*</span>
        </span>
        <span className="rounded-full border border-[#ffe4e6] bg-[#fff1f2] px-2 py-0.5 text-[11px] font-semibold text-[#e11d48]">
          {t("common.required")}
        </span>
      </span>
      <span className="flex h-[52px] items-center rounded-2xl border border-[#e2e8f0] bg-white px-4 transition focus-within:border-blue-400 focus-within:ring-4 focus-within:ring-blue-100">
        <Icon name={icon} className="h-4 w-6 object-contain" />
        <select
          name={name}
          required
          defaultValue=""
          className="min-w-0 flex-1 appearance-none bg-transparent px-3 text-sm font-medium text-[#1e293b] outline-none invalid:text-[#94a3b8]"
        >
          <option value="" disabled>
            {placeholder}
          </option>
          {Object.entries(options).map(([value, text]) => (
            <option key={value} value={value} className="text-[#1e293b]">
              {text}
            </option>
          ))}
        </select>
        <Icon name="e7551" className="pointer-events-none h-1.5 w-3.5" />
      </span>
    </label>
  );
}

export default function NewRequestPage() {
  const router = useRouter();
  const session = useSession();
  const { t, tNode, fmt, labels } = useI18n();
  if (!session) return null;

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    router.push(`/requests/new/details?type=${form.get("type")}&department=${form.get("department")}`);
  }

  return (
    <div
      className="relative flex min-h-screen flex-col overflow-hidden"
      style={{
        background:
          "radial-gradient(circle at 15% 15%, rgba(21,126,238,0.07), transparent 50%), radial-gradient(circle at 85% 20%, rgba(99,102,241,0.06), transparent 50%), radial-gradient(circle at 50% 80%, rgba(59,130,246,0.05), transparent 60%), #f8fafc",
      }}
    >
      <div className="pointer-events-none absolute top-0 right-1/4 left-[45%] h-96 rounded-full bg-blue-400/10 blur-2xl" />
      <div className="pointer-events-none absolute top-1/3 bottom-1/3 left-10 w-80 rounded-full bg-indigo-400/10 blur-2xl" />
      <div className="pointer-events-none absolute right-10 bottom-10 size-80 rounded-full bg-sky-300/10 blur-2xl" />

      <PortalHeader />

      <main className="relative flex flex-1 flex-col items-center px-4 pb-12">
        <Announcements className="mt-6 max-w-[760px]" />
        <ol className="relative mt-10 flex w-full max-w-[512px] items-center justify-between px-6">
          <span className="absolute top-4 right-10 left-10 h-0.5 bg-slate-200/80" />
          {STEPS.map((step, i) => (
            <li key={step} className="relative flex flex-col items-center gap-1.5">
              <span
                className={`flex size-8 items-center justify-center rounded-full font-poppins text-xs ${
                  i === 0
                    ? "bg-[#1d4ed8] font-bold text-white shadow-[0_0_0_4px_#dbeafe,0_4px_6px_-1px_rgba(29,78,216,0.2)]"
                    : "border-2 border-[#e2e8f0] bg-white font-semibold text-[#94a3b8]"
                }`}
              >
                {i + 1}
              </span>
              <span className={`text-[11px] ${i === 0 ? "font-bold text-[#1d4ed8]" : "font-medium text-[#94a3b8]"}`}>
                {t(step)}
              </span>
            </li>
          ))}
        </ol>

        <form
          onSubmit={handleSubmit}
          className="relative mt-12 flex w-full max-w-[760px] flex-col gap-8 rounded-3xl border border-slate-200/80 bg-white/95 p-6 shadow-[0_20px_45px_-10px_rgba(15,23,42,0.06),0_4px_12px_-2px_rgba(15,23,42,0.02)] backdrop-blur-xl sm:p-11"
        >
          <div className="absolute top-0 right-10 left-10 h-1 rounded-t-full bg-linear-to-r from-blue-500/0 via-[#3b82f6] to-blue-500/0 opacity-80" />

          <div className="flex flex-col items-center gap-2.5 text-center">
            <span className="flex items-center gap-2 rounded-full border border-blue-100/90 bg-[#eff6ff] px-3 py-1 shadow-sm">
              <Icon name="2386b" className="h-2.5 w-3" />
              <span className="text-xs font-semibold text-[#1e40af]">{t("newReq.badge")}</span>
            </span>
            <h2 className="text-3xl leading-9 font-bold tracking-tight text-[#0f172a]">{t("newReq.title")}</h2>
            <p className="max-w-[512px] text-sm leading-[22.75px] text-[#64748b]">{t("newReq.subtitle")}</p>
          </div>

          <div className="flex flex-col gap-7 pt-2">
            <div className="flex flex-col gap-6 sm:flex-row">
              <SelectField
                label={t("newReq.type")}
                name="type"
                icon="872c6"
                placeholder={t("newReq.typePlaceholder")}
                options={labels.requestTypes}
              />
              <SelectField
                label={t("newReq.department")}
                name="department"
                icon="2a38e"
                placeholder={t("newReq.departmentPlaceholder")}
                options={labels.departments}
              />
            </div>

            <div className="flex items-start gap-3.5 rounded-2xl border border-slate-200/70 bg-slate-50/80 p-4">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-xl bg-blue-100/80">
                <Icon name="2d098" className="h-4 w-3" />
              </span>
              <p className="text-xs leading-[19.5px] text-[#475569]">
                <b className="text-[#1e293b]">{t("newReq.noticeTitle")}</b>{" "}
                {tNode("newReq.notice", {
                  hours: <b className="font-poppins font-semibold text-[#1d4ed8]">{fmt.num(48)}</b>,
                })}
              </p>
            </div>

            <div className="flex justify-center pt-2">
              <button
                type="submit"
                className="flex h-[54px] min-w-[280px] items-center justify-center gap-3 rounded-2xl bg-linear-to-r from-[#2563eb] via-[#2563eb] to-[#4f46e5] px-8 text-base font-bold text-white shadow-[0_10px_15px_-3px_rgba(59,130,246,0.25),0_4px_6px_-4px_rgba(59,130,246,0.25)] transition hover:brightness-110"
              >
                <Icon name="685e5" className="h-[13px] w-[15px]" />
                {t("newReq.submit")}
                <Icon name="180c0" className="size-3 ltr:rotate-180" />
              </button>
            </div>
          </div>

          <div className="h-px bg-[#f1f5f9]" />

          <Link
            href="/requests"
            className="mx-auto flex items-center gap-2 rounded-lg px-3 py-1.5 text-sm font-medium text-[#64748b] hover:bg-slate-100"
          >
            <Icon name="41c2d" className="size-3 ltr:rotate-180" />
            {t("newReq.back")}
          </Link>
        </form>

        <PortalFooter />
      </main>
    </div>
  );
}
