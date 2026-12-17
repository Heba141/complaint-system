"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, useSession, type Ticket } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import type { MessageKey } from "@/lib/dictionary";
import { Announcements, ErrorBox, Icon, PortalFooter, PortalHeader, StatusBadge } from "@/components/ui";
import LiveChatModal from "@/components/LiveChatModal";

const VIEWS: { key: string; label: MessageKey; match: (t: Ticket) => boolean }[] = [
  { key: "ALL", label: "requests.view.all", match: () => true },
  {
    key: "ACTIVE",
    label: "requests.view.active",
    match: (t) => t.status === "RECEIVED" || t.status === "UNDER_REVIEW",
  },
  { key: "DECISION_MADE", label: "requests.view.decision", match: (t) => t.status === "DECISION_MADE" },
  { key: "CLOSED", label: "requests.view.closed", match: (t) => t.status === "CLOSED" },
];

function RequestCard({ ticket, onOpenChat }: { ticket: Ticket; onOpenChat: (t: Ticket) => void }) {
  const { t, tNode, fmt, labels } = useI18n();
  const steps = ticket.timeline ?? [];
  const current = steps.find((s) => s.status === "active");
  const noted = current?.noteBody ? current : [...steps].reverse().find((s) => s.noteBody);
  const attachments = ticket._count?.attachments ?? 0;

  return (
    <Link
      href={`/track?ref=${ticket.referenceCode}`}
      className="group flex flex-col gap-4 rounded-3xl border border-slate-200/80 bg-white/95 p-5 shadow-[0_10px_30px_-12px_rgba(15,23,42,0.08)] transition duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-[0_18px_40px_-14px_rgba(12,59,132,0.18)] focus-visible:ring-4 focus-visible:ring-blue-200 focus-visible:outline-none sm:p-6"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-lg bg-[#eff6ff] px-2 py-0.5 font-poppins text-xs font-bold text-[#0c3b84]">
              <bdi>#{ticket.referenceCode}</bdi>
            </span>
            <span className="text-xs font-semibold text-[#64748b]">
              {labels.requestTypes[ticket.requestType] ?? ticket.requestType} •{" "}
              {labels.departments[ticket.department] ?? ticket.department}
            </span>
          </div>
          <p className="mt-2 line-clamp-2 text-sm leading-6 font-semibold text-[#1e293b]">{ticket.details}</p>
        </div>
        <StatusBadge status={ticket.status} />
      </div>

      <div>
        <div className="flex gap-1.5" aria-hidden>
          {steps.map((s) => (
            <span
              key={s.id}
              className={`h-1.5 flex-1 rounded-full ${
                s.status === "done" ? "bg-[#10b981]" : s.status === "active" ? "animate-pulse bg-[#3b82f6]" : "bg-[#e2e8f0]"
              }`}
            />
          ))}
        </div>
        <p className="mt-2 text-xs text-[#64748b]">
          {current ? (
            tNode("requests.currentStage", {
              stage: <b className="text-[#1d4ed8]">{fmt.stepTitle(current)}</b>,
            })
          ) : (
            <b className="text-[#047857]">{t("requests.allStagesDone")}</b>
          )}
        </p>
      </div>

      {noted && (
        <p className="line-clamp-2 rounded-2xl border border-blue-100 bg-blue-50/50 px-3.5 py-2.5 text-xs leading-5 text-[#334155]">
          <b className="text-[#1d4ed8]">{noted.noteAuthor ?? t("portal.note")}:</b> {noted.noteBody}
        </p>
      )}

      <div className="flex items-center justify-between border-t border-[#f1f5f9] pt-3 text-[11px] text-[#94a3b8]">
        <span>
          {t("requests.submittedAgo", { time: fmt.timeAgo(ticket.createdAt) })}
          {attachments > 0 && ` • ${t("common.attachmentsCount", { n: attachments })}`}
        </span>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              onOpenChat(ticket);
            }}
            className="flex items-center gap-1.5 rounded-full bg-indigo-600 px-3 py-1 text-xs font-bold text-white shadow-sm transition hover:bg-indigo-500"
          >
            <span>💬</span>
            <span>محادثة مباشرة</span>
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              window.location.href = `/requests/${ticket.id}`;
            }}
            className="flex items-center gap-1.5 rounded-full bg-[#0c3b84] px-3 py-1 text-xs font-bold text-white shadow-sm transition hover:brightness-110"
          >
            <span>تتبع ومحادثة المشرف</span>
          </button>
          <span className="flex items-center gap-1 text-xs font-bold text-[#0284c7]">
            {t("requests.track")}
            <Icon
              name="6e3e1"
              className="size-3.5 transition ltr:rotate-180 group-hover:-translate-x-1 ltr:group-hover:translate-x-1"
            />
          </span>
        </div>
      </div>
    </Link>
  );
}

export default function MyRequestsPage() {
  const session = useSession();
  const { t } = useI18n();
  const [tickets, setTickets] = useState<Ticket[] | null>(null);
  const [error, setError] = useState("");
  const [view, setView] = useState("ALL");
  const [chatTicket, setChatTicket] = useState<Ticket | null>(null);

  useEffect(() => {
    if (!session) return;
    api<Ticket[]>("/api/requests/mine")
      .then(setTickets)
      .catch((err) => setError(err.message));
  }, [session]);

  if (!session) return null;

  const current = VIEWS.find((v) => v.key === view)!;
  const shown = tickets?.filter(current.match) ?? [];

  return (
    <div
      className="relative flex min-h-screen flex-col overflow-hidden"
      style={{
        background:
          "radial-gradient(circle at 15% 15%, rgba(21,126,238,0.07), transparent 50%), radial-gradient(circle at 85% 20%, rgba(99,102,241,0.06), transparent 50%), radial-gradient(circle at 50% 80%, rgba(59,130,246,0.05), transparent 60%), #f8fafc",
      }}
    >
      <div className="pointer-events-none absolute top-0 right-1/4 left-[45%] h-96 rounded-full bg-blue-400/10 blur-2xl" />
      <div className="pointer-events-none absolute right-10 bottom-10 size-80 rounded-full bg-sky-300/10 blur-2xl" />

      <PortalHeader />

      <main className="relative mx-auto flex w-full max-w-[860px] flex-1 flex-col gap-6 px-4 pt-10 pb-12">
        <section className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="flex flex-col gap-1">
            <p className="text-sm font-semibold text-[#64748b]">{t("requests.greeting", { name: session.fullName })}</p>
            <h1 className="text-3xl leading-10 font-bold tracking-tight text-[#0f172a]">{t("requests.title")}</h1>
            <p className="text-sm text-[#64748b]">{t("requests.subtitle")}</p>
          </div>
          <Link
            href="/requests/new"
            className="flex h-12 items-center justify-center gap-2.5 rounded-2xl bg-linear-to-r from-[#2563eb] via-[#2563eb] to-[#4f46e5] px-6 text-sm font-bold whitespace-nowrap text-white shadow-[0_10px_15px_-3px_rgba(59,130,246,0.25)] transition hover:brightness-110"
          >
            <Icon name="9b661" className="size-[15px]" />
            {t("common.newRequest")}
          </Link>
        </section>

        <Announcements />
        <ErrorBox message={error} />

        {tickets && tickets.length > 0 && (
          <div
            className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]"
            role="tablist"
            aria-label={t("requests.filterLabel")}
          >
            {VIEWS.map((v) => {
              const selected = view === v.key;
              return (
                <button
                  key={v.key}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setView(v.key)}
                  className={`flex shrink-0 items-center gap-1.5 rounded-[21.6px] px-4 py-2 text-xs transition ${
                    selected ? "bg-[#0c3b84] font-bold text-white shadow-sm" : "bg-white font-semibold text-[#334155] shadow-sm hover:bg-slate-50"
                  }`}
                >
                  {t(v.label)}
                  <span className={`rounded-full px-1.5 font-poppins text-[11px] ${selected ? "bg-white/20" : "bg-[#e2e8f0]"}`}>
                    {tickets.filter(v.match).length}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {!tickets && !error && (
          <ul className="flex flex-col gap-4" aria-label={t("requests.loadingLabel")}>
            {[0, 1, 2].map((i) => (
              <li key={i} className="flex flex-col gap-3 rounded-3xl border border-slate-200/80 bg-white/95 p-6">
                <span className="h-4 w-40 animate-pulse rounded-full bg-slate-100" />
                <span className="h-3.5 w-full animate-pulse rounded-full bg-slate-100" />
                <span className="h-1.5 w-full animate-pulse rounded-full bg-slate-100" />
              </li>
            ))}
          </ul>
        )}

        {tickets?.length === 0 && (
          <section className="flex flex-col items-center gap-3 rounded-3xl border border-dashed border-slate-300 bg-white/80 px-6 py-14 text-center">
            <span className="flex size-14 items-center justify-center rounded-2xl bg-[#eff6ff]">
              <Icon name="61a50" className="size-6" />
            </span>
            <h2 className="text-lg font-bold text-[#0f172a]">{t("requests.emptyTitle")}</h2>
            <p className="max-w-sm text-sm text-[#64748b]">{t("requests.emptyText")}</p>
            <Link
              href="/requests/new"
              className="mt-2 rounded-2xl bg-[#0c3b84] px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:brightness-110"
            >
              {t("requests.firstRequest")}
            </Link>
          </section>
        )}

        {tickets && tickets.length > 0 && (
          <ul className="flex flex-col gap-4">
            {shown.map((ticket) => (
              <li key={ticket.id}>
                <RequestCard ticket={ticket} onOpenChat={setChatTicket} />
              </li>
            ))}
            {shown.length === 0 && (
              <li className="rounded-3xl border border-slate-200/80 bg-white/80 px-6 py-10 text-center text-sm text-[#64748b]">
                {t("requests.emptyCategory")}
              </li>
            )}
          </ul>
        )}

        <Link href="/track" className="mx-auto text-sm font-semibold text-[#0284c7] hover:underline">
          {t("requests.trackByCode")}
        </Link>

        <PortalFooter />
      </main>

      <LiveChatModal
        isOpen={Boolean(chatTicket)}
        onClose={() => setChatTicket(null)}
        ticketId={chatTicket?.id ?? null}
        referenceCode={chatTicket?.referenceCode}
        participantName="المشرف المختص"
        currentRole="STUDENT"
      />
    </div>
  );
}
