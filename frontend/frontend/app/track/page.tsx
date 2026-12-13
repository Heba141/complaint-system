"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { api, getSession, type Step, type Ticket } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { Announcements, ErrorBox, Icon, LangToggle, UserMenu } from "@/components/ui";

function StepIcon({ step, last }: { step: Step; last: boolean }) {
  if (step.status === "done") {
    return (
      <span className="flex size-11 items-center justify-center rounded-2xl border-2 border-white bg-[linear-gradient(45deg,#fbbf24,#fcd34d)] shadow-[0_0_20px_-3px_rgba(245,158,11,0.3)]">
        <Icon name="53a70" className="h-[12.5px] w-4" />
      </span>
    );
  }
  if (step.status === "active") {
    return (
      <span className="relative flex size-11 items-center justify-center">
        <span className="absolute inset-0 animate-ping rounded-2xl bg-[#3b82f6] opacity-30" />
        <span className="relative flex size-11 items-center justify-center rounded-2xl border-2 border-white bg-[linear-gradient(135deg,#157eee,#0b5bb0)] shadow-[0_0_0_4px_#dbeafe,0_0_25px_-4px_rgba(21,126,238,0.35)]">
          <Icon name="82519" className="size-[18px] animate-spin [animation-duration:3s]" />
        </span>
      </span>
    );
  }
  return (
    <span className="flex size-11 items-center justify-center rounded-2xl border-2 border-[#e2e8f0] bg-[#f1f5f9]">
      {last ? (
        <Icon name="377e4" className="h-[17.5px] w-[18px]" />
      ) : (
        <span className="font-mono text-sm font-bold text-[#94a3b8]">{String(step.stepNumber).padStart(2, "0")}</span>
      )}
    </span>
  );
}

function StepBadge({ step, last }: { step: Step; last: boolean }) {
  const { t } = useI18n();
  if (step.status === "done") {
    return (
      <span className="flex items-center gap-1 rounded-full border border-[#fde68a] bg-amber-100/80 px-2.5 py-0.5 text-[11px] font-bold text-[#92400e]">
        <Icon name="70910" className="size-[11px]" />
        {t("track.stepDone")}
      </span>
    );
  }
  if (step.status === "active") {
    return (
      <span className="flex items-center gap-1 rounded-full bg-linear-to-r from-[#2563eb] to-[#157eee] px-3 py-0.5 text-[11px] font-bold text-white shadow-sm shadow-blue-500/20">
        <span className="size-1.5 rounded-full bg-white" />
        {t("track.stepActive")}
      </span>
    );
  }
  return last ? (
    <span className="flex items-center gap-1 rounded border border-slate-200/60 bg-[#f1f5f9] px-2 py-0.5 text-[10px] font-medium text-[#94a3b8]">
      <Icon name="670ec" className="h-2.5 w-[11px]" />
      {t("track.stepFinal")}
    </span>
  ) : (
    <span className="rounded bg-[#f1f5f9] px-2 py-0.5 text-[10px] font-medium text-[#94a3b8]">{t("track.stepPending")}</span>
  );
}

function Timeline({ ticket }: { ticket: Ticket }) {
  const { t, fmt } = useI18n();
  const steps = ticket.timeline ?? [];
  return (
    <ol className="flex flex-col pt-3 pb-2">
      {steps.map((step, i) => {
        const last = i === steps.length - 1;
        const next = steps[i + 1];
        return (
          <li key={step.id} className="relative flex items-start gap-6">
            {next && (
              <span
                className={`absolute top-11 start-[20.5px] bottom-0 ${
                  step.status === "done"
                    ? "w-[3px] rounded-full bg-linear-to-b from-[#fbbf24] to-[#157eee]"
                    : step.status === "active"
                      ? "w-0 border-s-2 border-dashed border-[#cbd5e1]"
                      : "w-0.5 bg-[#e2e8f0]"
                }`}
              />
            )}
            <StepIcon step={step} last={last} />
            <div className={`flex min-w-0 flex-1 flex-col gap-1.5 pt-1 ${last ? "" : "pb-8"}`}>
              <div className="flex flex-wrap items-center gap-3">
                <h3
                  className={
                    step.status === "active"
                      ? "text-lg leading-7 font-black text-[#0e66b8]"
                      : step.status === "done"
                        ? "text-lg leading-7 font-bold text-[#1e293b]"
                        : "text-base leading-6 font-bold text-[#64748b]"
                  }
                >
                  {fmt.num(step.stepNumber)}. {fmt.stepTitle(step)}
                </h3>
                <StepBadge step={step} last={last} />
                {i === 0 && (
                  <span className="ms-auto flex items-center gap-1 text-[11px] text-[#94a3b8]">
                    <Icon name="b8a66" className="size-[11px]" />
                    {fmt.dateTime(ticket.createdAt, { weekday: "long", hour: "numeric", minute: "2-digit" })}
                  </span>
                )}
              </div>
              <p
                className={`text-sm ${
                  step.status === "active"
                    ? "font-medium text-[#334155]"
                    : step.status === "done"
                      ? "text-[#475569]"
                      : "text-[#94a3b8]"
                }`}
              >
                {fmt.stepDescription(step)}
              </p>
              {step.noteBody && (
                <div className="mt-1 flex items-start gap-3 rounded-2xl border border-blue-200/80 bg-[linear-gradient(169deg,rgba(239,246,255,0.8),#fff_50%,rgba(239,246,255,0.4))] p-4 shadow-sm">
                  <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-xl bg-[#dbeafe]">
                    <Icon name="f0172" className="h-[15px] w-3" />
                  </span>
                  <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#1e293b]">{t("track.noteTitle")}</span>
                      {step.noteAuthor && (
                        <span className="rounded-md bg-blue-100/70 px-2 py-0.5 text-[10px] font-semibold text-[#1d4ed8]">
                          {step.noteAuthor}
                        </span>
                      )}
                    </div>
                    <p className="text-xs leading-[19.5px] font-medium text-[#475569]">{step.noteBody}</p>
                    <div className="flex items-center gap-3 border-t border-blue-100/60 pt-1.5 text-[11px]">
                      <span className="font-semibold text-[#0e66b8]">
                        {step.status === "done" ? t("track.noteDone") : t("track.noteActive")}
                      </span>
                      <span className="text-[#94a3b8]">•</span>
                      <span className="flex items-center gap-1 font-medium text-[#94a3b8]">
                        <Icon name="f4e05" className="h-[6.5px] w-[9px]" />
                        {t("track.noteAttachments", { n: fmt.num(ticket.attachments?.length ?? 0) })}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function TrackView() {
  const router = useRouter();
  const { t } = useI18n();
  const ref = useSearchParams().get("ref");
  const fileInput = useRef<HTMLInputElement>(null);
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  const load = useCallback(async () => {
    if (!ref) return;
    try {
      setTicket(await api<Ticket>(`/api/requests/track/${encodeURIComponent(ref)}`));
      setError("");
    } catch (err) {
      setTicket(null);
      setError((err as Error).message);
    }
  }, [ref]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the fetch resolves
    load();
  }, [load]);

  async function uploadAttachments(files: FileList | null) {
    if (!files?.length || !ticket) return;
    if (!getSession()) return router.push("/login");
    const body = new FormData();
    Array.from(files).forEach((f) => body.append("attachments", f));
    try {
      await api(`/api/requests/${ticket.referenceCode}/attachments`, { method: "POST", body });
      await load();
    } catch (err) {
      setError((err as Error).message);
    }
  }

  if (!ref || (!ticket && error)) {
    return (
      <Layout>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const code = String(new FormData(e.currentTarget).get("ref")).trim();
            if (code) router.push(`/track?ref=${encodeURIComponent(code)}`);
          }}
          className="flex flex-col gap-5 rounded-3xl border border-blue-100/80 bg-white/95 p-8 shadow-[0_20px_40px_-15px_rgba(11,28,48,0.07)] sm:p-10"
        >
          <div>
            <h2 className="text-2xl leading-8 font-black text-[#1e293b]">{t("track.formTitle")}</h2>
            <p className="text-sm font-medium text-[#64748b]">{t("track.formSubtitle")}</p>
          </div>
          <ErrorBox message={error} />
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              name="ref"
              required
              defaultValue={ref ?? ""}
              dir="ltr"
              placeholder="DEMO-8942"
              className="flex-1 rounded-2xl border border-[#e2e8f0] bg-slate-50/50 px-4 py-3 text-center font-mono text-base tracking-wider outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
            />
            <button
              type="submit"
              className="rounded-full bg-linear-to-r from-[#157eee] to-[#0e66b8] px-7 py-3 font-bold text-white shadow-md shadow-blue-600/25 hover:brightness-110"
            >
              {t("track.search")}
            </button>
          </div>
          <div className="flex justify-center gap-5 text-sm font-semibold text-[#0284c7]">
            <Link href="/requests" className="hover:underline">
              {t("track.viewMine")}
            </Link>
            <Link href="/requests/new" className="hover:underline">
              {t("common.newRequest")}
            </Link>
          </div>
        </form>
      </Layout>
    );
  }

  if (!ticket) {
    return (
      <Layout>
        <p className="py-20 text-center text-sm text-[#64748b]">{t("track.loading")}</p>
      </Layout>
    );
  }

  const closed = ticket.status === "CLOSED";
  const stage = Math.min((ticket.timeline ?? []).filter((s) => s.status === "done").length + 1, 4);
  return (
    <Layout stage={stage}>
      <div className="relative flex flex-col gap-6 overflow-hidden rounded-3xl border border-blue-100/80 bg-white/95 p-6 shadow-[0_20px_40px_-15px_rgba(11,28,48,0.07),0_0_1px_1px_rgba(255,255,255,0.8)] backdrop-blur-xl sm:p-9">
        <div className="pointer-events-none absolute -top-24 right-1/4 left-1/4 h-40 rounded-full bg-linear-to-b from-[#157eee]/10 to-transparent blur-2xl" />

        <div className="relative flex flex-col-reverse justify-between gap-4 border-b border-gray-100/90 pb-6 sm:flex-row sm:items-center">
          <div className="flex flex-col gap-1">
            <h2 className="text-2xl leading-8 font-black tracking-tight text-[#1e293b]">{t("track.cardTitle")}</h2>
            <p className="text-sm font-medium text-[#64748b]">{t("track.cardSubtitle")}</p>
          </div>
          <div className="flex items-center gap-3 self-start rounded-2xl border border-blue-200/70 bg-[linear-gradient(160deg,#f8fafc,#fff_50%,rgba(239,246,255,0.5))] px-4 py-3 shadow-sm">
            <span className="flex size-9 items-center justify-center rounded-xl bg-[#157eee]/10">
              <Icon name="61a50" className="size-[16.7px]" />
            </span>
            <div className="flex flex-col gap-0.5">
              <div className="flex items-center justify-between gap-3">
                <span className="text-[10px] font-semibold tracking-wide text-[#94a3b8]">{t("track.refLabel")}</span>
                <span
                  className={`rounded border px-1.5 py-0.5 text-[10px] font-bold ${
                    closed
                      ? "border-slate-200 bg-slate-100 text-slate-500"
                      : "border-[#d1fae5] bg-[#ecfdf5] text-[#059669]"
                  }`}
                >
                  {closed ? t("track.closed") : t("track.active")}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-base font-bold tracking-[0.8px] text-[#0f172a]" dir="ltr">
                  {ticket.referenceCode}
                </span>
                <button
                  type="button"
                  title={copied ? t("track.copied") : t("track.copy")}
                  onClick={() => {
                    navigator.clipboard.writeText(ticket.referenceCode);
                    setCopied(true);
                  }}
                >
                  <Icon name="50acf" className="h-[17px] w-[15px]" />
                </button>
              </div>
            </div>
          </div>
        </div>

        <ErrorBox message={error} />
        <Timeline ticket={ticket} />

        <div className="flex flex-col gap-6 border-t border-[#f1f5f9] pt-7">
          <div className="flex flex-wrap items-center justify-center gap-3.5">
            <input
              ref={fileInput}
              type="file"
              multiple
              accept="image/*,application/pdf"
              className="hidden"
              onChange={(e) => {
                uploadAttachments(e.target.files);
                e.target.value = "";
              }}
            />
            {!closed && (
              <button
                type="button"
                onClick={() => fileInput.current?.click()}
                className="flex items-center gap-2.5 rounded-full bg-linear-to-r from-[#157eee] to-[#0e66b8] px-7 py-3 text-base font-bold text-white shadow-[0_4px_6px_-1px_rgba(37,99,235,0.25)] hover:brightness-110"
              >
                <Icon name="136a8" className="h-[12.7px] w-[14px]" />
                {t("track.updateAttachments")}
              </button>
            )}
            <Link
              href="/requests/new"
              className="flex items-center gap-2.5 rounded-full border border-[#cbd5e1] bg-white px-7 py-3 text-base font-bold text-[#334155] shadow-sm hover:bg-slate-50"
            >
              <Icon name="3d5c5" className="size-[15.8px]" />
              {t("common.newRequest")}
            </Link>
          </div>
          <div className="flex justify-center border-t border-dashed border-[#f1f5f9] pt-4">
            <span className="flex items-center gap-2 rounded-full border border-slate-200/80 bg-slate-50/80 px-4 py-2 text-xs shadow-sm">
              <Icon name="15d3b" className="h-3.5 w-[14.7px]" />
              <b className="text-[#047857]">{t("track.certified")}</b>
              <span className="text-[#cbd5e1]">•</span>
              <span className="text-[#475569]">{t("track.academicCode")}</span>
              <b className="font-mono tracking-wider text-[#0f172a]">{ticket.referenceCode}</b>
            </span>
          </div>
        </div>
      </div>
    </Layout>
  );
}

function Layout({ stage, children }: { stage?: number; children: React.ReactNode }) {
  const { t, tNode, fmt } = useI18n();
  return (
    <div
      className="flex min-h-screen flex-col"
      style={{
        background:
          "radial-gradient(circle at 15% 15%, rgba(21,126,238,0.08), transparent 50%), radial-gradient(circle at 85% 20%, rgba(255,184,0,0.06), transparent 45%), radial-gradient(circle at 50% 85%, rgba(14,102,184,0.06), transparent 50%), #f6f9fe",
      }}
    >
      <header className="sticky top-0 z-10 bg-linear-to-r from-[#00288e] via-[#157eee] to-[#0e66b8] px-4 shadow-[0_10px_15px_-3px_rgba(30,58,138,0.1)] sm:px-16">
        <div className="mx-auto flex h-16 max-w-[1152px] items-center justify-between gap-4 sm:px-8">
          <Link href="/" className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-xl border border-white/20 bg-white/15 backdrop-blur-[2px]">
              <Icon name="ea2ff" className="size-[16.7px]" />
            </span>
            <span className="hidden lg:block">
              <span className="flex items-center gap-2 text-sm font-semibold tracking-wide text-white/95">
                <span className="size-2 rounded-full bg-[#34d399]" />
                {t("common.university")}
              </span>
              <span className="block text-[10px] tracking-wide text-blue-200/90">{t("common.universityEn")}</span>
            </span>
          </Link>
          <h1 className="flex items-center gap-2.5 text-lg font-extrabold tracking-wide text-white sm:text-xl">
            <Icon name="5aafb" className="h-[11px] w-5" />
            {t("track.headerTitle")}
          </h1>
          <div className="flex items-center gap-3">
            {stage && (
              <span className="hidden items-center gap-2 rounded-full border border-white/15 bg-black/20 px-4 py-1.5 text-xs font-semibold whitespace-nowrap text-white/95 backdrop-blur-[2px] xl:flex">
                <span className="size-1.5 rounded-full bg-[#34d399]" />
                {tNode("track.stageOf", {
                  current: <b>{fmt.num(stage)}</b>,
                  total: <b>{fmt.num(4)}</b>,
                })}
              </span>
            )}
            <LangToggle dark />
            <UserMenu dark />
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[768px] flex-1 px-4 py-12">
        <Announcements className="mb-6" />
        {children}
      </main>

      <footer className="border-t border-slate-200/60 bg-white/70 px-4 py-5 backdrop-blur-[2px]">
        <div className="mx-auto flex max-w-[1152px] flex-wrap items-center justify-center gap-5 text-xs font-medium">
          <b className="text-[#334155]">
            {t("common.university")} • {t("common.universityEn")}
          </b>
          <span className="text-[#cbd5e1]">•</span>
          <span className="text-[#64748b]">{t("track.deanship")}</span>
          <span className="text-[#cbd5e1]">•</span>
          <span className="text-[#94a3b8]">
            {t("common.rights")} <span className="font-poppins">2026</span>
          </span>
        </div>
      </footer>
    </div>
  );
}

export default function TrackPage() {
  return (
    <Suspense>
      <TrackView />
    </Suspense>
  );
}
