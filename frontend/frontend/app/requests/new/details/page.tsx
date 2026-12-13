"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { DEPARTMENT_KEYS, REQUEST_TYPE_KEYS, api, useSession, type Policy, type Ticket } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import type { MessageKey } from "@/lib/dictionary";
import { ErrorBox, Icon, LangToggle, UserMenu } from "@/components/ui";

const MAX_FILES = 5;
const MAX_SIZE = 10 * 1024 * 1024;
const QUICK_TAGS: MessageKey[] = ["details.tag.reason", "details.tag.date", "details.tag.action"];

function Stepper() {
  const { t, fmt } = useI18n();
  return (
    <div className="flex flex-col gap-3.5">
      <div className="flex gap-2 text-sm">
        <span className="flex flex-1 items-center justify-center gap-2 font-semibold text-[#059669]">
          <span className="flex size-6 items-center justify-center rounded-full bg-[#d1fae5] shadow-[0_0_0_2px_rgba(16,185,129,0.2)]">
            <Icon name="48164" className="size-3.5" />
          </span>
          {fmt.num(1)}. {t("details.step1")}
        </span>
        <span className="flex flex-1 items-center justify-center gap-2 font-bold text-[#1d4ed8]">
          <span className="flex size-6 items-center justify-center rounded-full bg-linear-to-r from-[#2563eb] to-[#4f46e5] text-xs text-white shadow-[0_0_0_4px_rgba(59,130,246,0.15),0_4px_6px_-1px_rgba(59,130,246,0.3)]">
            {fmt.num(2)}
          </span>
          {fmt.num(2)}. {t("details.step2")}
        </span>
        <span className="flex flex-1 items-center justify-center gap-2 font-semibold text-[#94a3b8]">
          <span className="flex size-6 items-center justify-center rounded-full bg-[#f1f5f9] text-xs font-bold">
            {fmt.num(3)}
          </span>
          {fmt.num(3)}. {t("details.step3")}
        </span>
      </div>
      <div className="relative h-2 overflow-hidden rounded-full bg-[#f1f5f9] shadow-[inset_0_2px_4px_rgba(0,0,0,0.05)]">
        <div className="absolute inset-y-0.5 start-[0.27%] end-[33.49%] rounded-full bg-linear-to-r from-[#10b981] via-[#2563eb] to-[#4f46e5]" />
      </div>
    </div>
  );
}

function SectionTitle({ title, badge, required }: { title: string; badge: string; required?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      <span className="size-2.5 rounded-full bg-[#2563eb]" />
      <h2 className="text-lg leading-7 font-bold text-[#0f172a]">{title}</h2>
      <span
        className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${
          required ? "border-[#ffe4e6] bg-[#fff1f2] text-[#e11d48]" : "border-[#e2e8f0] bg-[#f1f5f9] text-[#64748b]"
        }`}
      >
        {badge}
      </span>
    </div>
  );
}

function DetailsForm() {
  const router = useRouter();
  const params = useSearchParams();
  const session = useSession();
  const { t, labels } = useI18n();
  const type = params.get("type") ?? "";
  const department = params.get("department") ?? "";
  const valid = (REQUEST_TYPE_KEYS as readonly string[]).includes(type) && (DEPARTMENT_KEYS as readonly string[]).includes(department);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [policy, setPolicy] = useState("");

  useEffect(() => {
    if (!valid) router.replace("/requests/new");
  }, [valid, router]);

  useEffect(() => {
    api<Policy>("/api/policy")
      .then((p) => setPolicy(p.body))
      .catch(() => {});
  }, []);

  if (!session || !valid) return null;

  function addTag(tag: string) {
    const textarea = textareaRef.current!;
    textarea.value = `${textarea.value.trimEnd()}${textarea.value.trim() ? "\n" : ""}${tag}: `;
    textarea.focus();
  }

  function addFiles(list: FileList | null) {
    const picked = Array.from(list ?? []);
    const tooBig = picked.find((f) => f.size > MAX_SIZE);
    setError(tooBig ? t("error.fileTooBig", { name: tooBig.name }) : "");
    setFiles((prev) => [...prev, ...picked.filter((f) => f.size <= MAX_SIZE)].slice(0, MAX_FILES));
  }

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = new FormData();
    body.append("requestType", type);
    body.append("department", department);
    body.append("details", textareaRef.current!.value.trim());
    files.forEach((f) => body.append("attachments", f));

    setError("");
    setLoading(true);
    try {
      const { request } = await api<{ request: Ticket }>("/api/requests", { method: "POST", body });
      router.push(`/track?ref=${request.referenceCode}`);
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="relative flex w-full flex-col gap-9 overflow-hidden rounded-3xl border border-slate-200/80 bg-white/95 p-6 shadow-[0_25px_50px_-12px_rgba(30,58,138,0.05)] backdrop-blur-[2px] sm:p-12"
    >
      <div className="absolute inset-x-0 top-0 h-1.5 bg-linear-to-r from-[#2563eb] via-[#38bdf8] to-[#4f46e5]" />
      <Stepper />

      <section className="flex flex-col gap-2 pt-1">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SectionTitle title={t("details.section")} badge={t("common.required")} required />
          <span className="text-xs font-medium text-[#64748b]">
            {labels.requestTypes[type]} • {labels.departments[department]}
          </span>
        </div>
        <p className="text-sm text-[#64748b]">{t("details.hint")}</p>
        <div className="flex flex-col gap-4 pt-1.5">
          <textarea
            ref={textareaRef}
            required
            minLength={10}
            rows={5}
            placeholder={t("details.placeholder")}
            className="min-h-[150px] w-full rounded-2xl border border-[#e2e8f0] bg-slate-50/50 p-4 text-base leading-6 text-[#0f172a] outline-none placeholder:text-[#94a3b8] focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-100"
          />
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="ps-1 text-[11px] text-[#94a3b8]">{t("details.quickTags")}</span>
            {QUICK_TAGS.map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={() => addTag(t(tag))}
                className="rounded-lg bg-[#f1f5f9] px-2.5 py-1 text-xs text-[#475569] hover:bg-slate-200"
              >
                + {t(tag)}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <SectionTitle title={t("details.attachments")} badge={t("common.optional")} />
          <span className="flex items-center gap-1.5 text-xs font-medium text-[#64748b]">
            <Icon name="65b6d" />
            {t("details.maxPerFile")} <b className="font-mono text-[#334155]">10MB</b>
          </span>
        </div>
        <label
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            addFiles(e.dataTransfer.files);
          }}
          className="flex cursor-pointer flex-col items-center gap-1 rounded-2xl border-2 border-dashed border-[#cbd5e1] bg-slate-50/50 px-6 py-8 text-center transition hover:border-blue-400 hover:bg-blue-50/40"
        >
          <input
            type="file"
            multiple
            accept="image/*,application/pdf"
            className="sr-only"
            onChange={(e) => {
              addFiles(e.target.files);
              e.target.value = "";
            }}
          />
          <span className="text-sm font-bold text-[#1d4ed8]">{t("details.dropzone")}</span>
          <span className="text-xs text-[#94a3b8]">{t("details.dropzoneHint", { n: MAX_FILES })}</span>
        </label>
        {files.length > 0 && (
          <ul className="flex flex-col gap-2">
            {files.map((file, i) => (
              <li
                key={`${file.name}-${i}`}
                className="flex items-center justify-between rounded-xl border border-[#e2e8f0] bg-white px-4 py-2 text-sm"
              >
                <span className="truncate text-[#334155]" dir="auto">
                  {file.name} <span className="font-poppins text-xs text-[#94a3b8]">({(file.size / 1024).toFixed(0)} KB)</span>
                </span>
                <button
                  type="button"
                  onClick={() => setFiles(files.filter((_, j) => j !== i))}
                  className="text-xs font-semibold text-rose-600 hover:underline"
                >
                  {t("details.remove")}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {policy && (
        <section className="flex flex-col gap-3 rounded-2xl border border-indigo-100 bg-indigo-50/40 p-4">
          <details className="group">
            <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-bold text-[#1e293b] [&::-webkit-details-marker]:hidden">
              <span className="flex items-center gap-2">
                <Icon name="1ba9f" className="h-[15px] w-3" />
                {t("details.policy")}
              </span>
              <span className="text-xs font-semibold text-[#4f46e5] group-open:hidden">{t("details.showPolicy")}</span>
              <span className="hidden text-xs font-semibold text-[#4f46e5] group-open:inline">{t("details.hidePolicy")}</span>
            </summary>
            <p className="pt-3 text-xs leading-6 whitespace-pre-line text-[#475569]">{policy}</p>
          </details>
          <label className="flex items-center gap-2 text-xs font-semibold text-[#334155]">
            <input type="checkbox" required className="size-4 accent-[#4f46e5]" />
            {t("details.policyAgree")}
          </label>
        </section>
      )}

      <ErrorBox message={error} />

      <div className="flex flex-col items-center gap-4 border-t border-[#f1f5f9] pt-9">
        <button
          type="submit"
          disabled={loading}
          className="flex min-w-[300px] items-center justify-center gap-3 rounded-2xl bg-linear-to-r from-[#00288e] via-[#0d5bc2] to-[#157eee] px-12 py-4 text-base font-bold tracking-wide text-white shadow-[0_20px_25px_-5px_rgba(29,78,216,0.25),0_8px_10px_-6px_rgba(29,78,216,0.25)] transition hover:brightness-110 disabled:opacity-70"
        >
          <Icon name="4ee37" className="size-5" />
          {loading ? t("details.submitting") : t("details.submit")}
          <Icon name="a7b7d" className="size-4 rtl:rotate-180" />
        </button>
        <Link
          href="/requests/new"
          className="flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-[#64748b] hover:bg-slate-100"
        >
          <Icon name="6244f" className="ltr:rotate-180" />
          {t("details.back")}
        </Link>
      </div>
    </form>
  );
}

export default function RequestDetailsPage() {
  const { t, fmt } = useI18n();
  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-[#f8fafd]">
      <div className="pointer-events-none absolute -top-40 right-80 size-96 rounded-full bg-blue-400/10 blur-2xl" />
      <div className="pointer-events-none absolute top-80 left-10 size-80 rounded-full bg-indigo-500/5 blur-2xl" />
      <div className="pointer-events-none absolute right-10 -bottom-20 size-96 rounded-full bg-sky-300/10 blur-2xl" />

      <header className="sticky top-0 z-10 border-b border-white/15 bg-linear-to-r from-[#00288e]/95 via-[#0c4a9e]/95 to-[#157eee]/95 px-4 shadow-[0_10px_15px_-3px_rgba(23,37,84,0.1)] backdrop-blur-md sm:px-[90px]">
        <div className="mx-auto flex max-w-[1100px] items-center justify-between gap-4 py-3.5 sm:px-8">
          <div className="hidden rounded-full border border-white/15 bg-white/10 px-4 py-1.5 shadow-sm backdrop-blur-md lg:block">
            <p className="text-sm font-bold text-white">{t("common.university")}</p>
            <p className="font-mono text-[10px] text-white/75">{t("common.universityEn")}</p>
          </div>
          <div className="max-w-[448px] flex-1 text-center">
            <h1 className="text-xl leading-7 font-bold tracking-tight text-white">{t("details.headerTitle")}</h1>
            <p className="text-[11px] text-blue-100/80">{t("details.headerSubtitle")}</p>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden items-center gap-2 rounded-full border border-white/15 bg-black/20 px-4 py-1.5 font-mono text-xs font-bold backdrop-blur-md sm:flex">
              <span className="text-[#fcd34d]">02</span>
              <span className="text-white/40">/</span>
              <span className="text-white/75">03</span>
            </span>
            <LangToggle dark />
            <UserMenu dark />
          </div>
        </div>
      </header>

      <main className="relative mx-auto w-full max-w-[832px] flex-1 px-4 py-12">
        <Suspense>
          <DetailsForm />
        </Suspense>
      </main>

      <footer className="relative border-t border-slate-200/60 bg-white/60 px-4 py-6 backdrop-blur-md">
        <div className="mx-auto flex max-w-[800px] flex-wrap items-center justify-between gap-3 text-xs">
          <span className="flex items-center gap-2">
            <b className="font-semibold text-[#334155]">
              {t("common.university")} • {t("common.universityEn")}
            </b>
            <span className="text-[#94a3b8]">•</span>
            <span className="text-[#64748b]">{t("details.deanship")}</span>
          </span>
          <span className="flex items-center gap-1.5 rounded-full border border-emerald-200/60 bg-[#ecfdf5] px-3 py-1 font-medium text-[#059669]">
            <Icon name="73437" className="size-3.5" />
            {t("details.privacy")} <span className="font-poppins">{fmt.num(100)}%</span>
          </span>
        </div>
      </footer>
    </div>
  );
}
