"use client";

import LiveChatModal from "../../components/LiveChatModal";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  API_URL,
  DEPARTMENT_KEYS,
  PRIORITY_KEYS,
  REQUEST_TYPE_KEYS,
  STATUS_KEYS,
  api,
  useSession,
  type Announcement,
  type Meeting,
  type Policy,
  type Ticket,
} from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import type { MessageKey } from "@/lib/dictionary";
import { Badge, ErrorBox, Icon, LangToggle, STATUS_STYLE, UserMenu } from "@/components/ui";

const PAGE_SIZE = 8;
const REFRESH_MS = 30_000;
const HOUR = 60 * 60 * 1000;
const OVERDUE_MS = 48 * HOUR;

const cardClass =
  "rounded-[28px] border border-slate-200/80 bg-white/95 shadow-[0_10px_30px_-8px_rgba(12,59,132,0.07),0_4px_12px_-4px_rgba(0,0,0,0.03)] backdrop-blur-md";
const controlClass =
  "h-[42px] w-full rounded-[21.6px] border border-[#e2e8f0] bg-[#f8fafc] px-4 text-sm font-medium text-[#334155] outline-none transition focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-100";

const DEPT_STYLE: Record<string, { badge: string; dot: string; bar: string; label: MessageKey }> = {
  ACADEMIC_SECTION: {
    badge: "border-blue-200/60 bg-[#eff6ff] text-[#1e40af]",
    dot: "bg-[#0c3b84]",
    bar: "from-[#0c3b84] to-[#3b82f6]",
    label: "admin.dept.academic",
  },
  FINANCIAL_SECTION: {
    badge: "border-amber-200/60 bg-[#fffbeb] text-[#b45309]",
    dot: "bg-[#f59e0b]",
    bar: "from-[#fbbf24] to-[#f59e0b]",
    label: "admin.dept.financial",
  },
  REGISTRATION_STUDENT_AFFAIRS: {
    badge: "border-violet-200/60 bg-violet-50 text-violet-700",
    dot: "bg-[#10b981]",
    bar: "from-[#34d399] to-[#10b981]",
    label: "admin.dept.registration",
  },
};

const PRIORITY_STYLE: Record<string, { badge: string; dot: string; chip: string }> = {
  URGENT: {
    badge: "border-rose-200/60 bg-[#fff1f2] text-[#be123c]",
    dot: "bg-[#e11d48]",
    chip: "has-checked:border-rose-300 has-checked:bg-[#fff1f2] has-checked:text-[#be123c]",
  },
  MID: {
    badge: "border-amber-200/60 bg-[#fffbeb] text-[#b45309]",
    dot: "bg-[#f59e0b]",
    chip: "has-checked:border-amber-300 has-checked:bg-[#fffbeb] has-checked:text-[#b45309]",
  },
  NORMAL: {
    badge: "border-emerald-200/60 bg-[#ecfdf5] text-[#047857]",
    dot: "bg-[#10b981]",
    chip: "has-checked:border-emerald-300 has-checked:bg-[#ecfdf5] has-checked:text-[#047857]",
  },
};

const PRIORITY_RANK: Record<string, number> = { URGENT: 0, MID: 1, NORMAL: 2 };
const age = (t: Ticket, now: number) => now - new Date(t.createdAt).getTime();
const isActive = (t: Ticket) => t.status === "RECEIVED" || t.status === "UNDER_REVIEW";
const isOverdue = (t: Ticket, now: number) => isActive(t) && age(t, now) > OVERDUE_MS;

/** Queue views; the KPI cards, bell and quick actions jump straight to one of these */
const VIEWS: { key: string; label: MessageKey; alert?: boolean; match: (t: Ticket, now: number) => boolean }[] = [
  { key: "ALL", label: "admin.view.all", match: () => true },
  {
    key: "URGENT",
    label: "admin.view.urgent",
    alert: true,
    match: (t) => t.status !== "CLOSED" && t.priority === "URGENT",
  },
  { key: "ACTIVE", label: "admin.view.active", match: isActive },
  { key: "OVERDUE", label: "admin.view.overdue", alert: true, match: isOverdue },
  { key: "DECISION_MADE", label: "admin.view.decision", match: (t) => t.status === "DECISION_MADE" },
  { key: "CLOSED", label: "admin.view.closed", match: (t) => t.status === "CLOSED" },
];

const DEFAULT_FILTERS = { view: "ALL", search: "", department: "", type: "", priority: "", sort: "newest" };
type Filters = typeof DEFAULT_FILTERS;

const fieldClass =
  "w-full rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] px-3.5 py-2.5 text-sm text-[#334155] outline-none transition focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-100";

const MEETING_DATE: Intl.DateTimeFormatOptions = {
  weekday: "long",
  day: "numeric",
  month: "long",
  hour: "numeric",
  minute: "2-digit",
};

/** Value for <input type="datetime-local"> in the browser's timezone */
const toLocalInput = (ms: number) => new Date(ms - new Date(ms).getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

function pageList(page: number, total: number): (number | "…")[] {
  const pages = [...new Set([1, 2, 3, page - 1, page, page + 1, total])]
    .filter((p) => p >= 1 && p <= total)
    .sort((a, b) => a - b);
  return pages.flatMap((p, i) => (i > 0 && p - pages[i - 1] > 1 ? (["…", p] as const) : [p]));
}

type I18n = ReturnType<typeof useI18n>;

function exportCsv(rows: Ticket[], { t, labels }: I18n) {
  const header = [
    t("admin.csv.ticket"),
    t("admin.csv.applicant"),
    t("admin.csv.type"),
    t("admin.csv.department"),
    t("admin.csv.priority"),
    t("admin.csv.status"),
    t("admin.csv.createdAt"),
    t("admin.csv.details"),
  ];
  const lines = rows.map((row) => [
    row.referenceCode,
    row.user?.fullName,
    labels.requestTypes[row.requestType],
    labels.departments[row.department],
    labels.priorities[row.priority],
    labels.statuses[row.status],
    new Date(row.createdAt).toLocaleString("en-GB"),
    row.details,
  ]);
  // Quote every cell; prefix formula-looking values so Excel doesn't execute them
  const csv = [header, ...lines]
    .map((row) => row.map((v) => `"${String(v ?? "").replace(/^[=+\-@]/, "'$&").replaceAll('"', '""')}"`).join(","))
    .join("\n");
  const link = document.createElement("a");
  link.href = URL.createObjectURL(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }));
  link.download = `bau-requests-${new Date().toISOString().slice(0, 10)}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
}

function DeptBadge({ ticket, small }: { ticket: Ticket; small?: boolean }) {
  const { labels } = useI18n();
  const size = small ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs";
  if (ticket.requestType === "DEVELOPMENT_SUGGESTION") {
    return (
      <span className={`inline-flex items-center gap-1 rounded-2xl border border-emerald-200/60 bg-[#ecfdf5] font-bold whitespace-nowrap text-[#047857] ${size}`}>
        <Icon name="b156b" className="size-3" />
        {labels.requestTypes.DEVELOPMENT_SUGGESTION}
      </span>
    );
  }
  return (
    <span className={`inline-block rounded-2xl border font-bold whitespace-nowrap ${size} ${DEPT_STYLE[ticket.department]?.badge ?? ""}`}>
      {labels.departments[ticket.department] ?? ticket.department}
    </span>
  );
}

function KpiCard({ active, onClick, icon, iconBg, iconSize, title, subtitle, value, unit, tone = "default", children }: {
  active: boolean;
  onClick: () => void;
  icon: string;
  iconBg: string;
  iconSize: string;
  title: React.ReactNode;
  subtitle: string;
  value: number;
  unit: string;
  tone?: "default" | "alert";
  children: React.ReactNode;
}) {
  const alert = tone === "alert";
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      className={`${cardClass} group flex flex-col justify-between p-6 text-start transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_18px_40px_-12px_rgba(12,59,132,0.18)] focus-visible:ring-4 focus-visible:ring-blue-200 focus-visible:outline-none ${
        alert ? "border-rose-200/80 bg-[linear-gradient(142.7deg,rgba(255,241,242,0.7),#fff_50%,rgba(255,241,242,0.3))]" : ""
      } ${active ? (alert ? "ring-2 ring-rose-300" : "ring-2 ring-[#0c3b84]/30") : ""}`}
    >
      <div className="flex w-full items-center justify-between gap-2">
        <div>
          <div className={`text-xs font-bold tracking-wide ${alert ? "text-[#9f1239]" : "text-[#64748b]"}`}>{title}</div>
          <div className={`pt-0.5 font-poppins text-[11px] font-medium ${alert ? "text-rose-500/80" : "text-[#94a3b8]"}`}>{subtitle}</div>
        </div>
        <span className={`flex size-12 shrink-0 items-center justify-center rounded-[21.6px] shadow-sm transition group-hover:scale-105 ${iconBg}`}>
          <Icon name={icon} className={iconSize} />
        </span>
      </div>
      <div className="flex items-end gap-2 pt-4">
        <span className={`font-poppins text-4xl leading-10 font-bold tracking-tight ${alert ? "text-[#e11d48]" : "text-[#0f172a]"}`}>{value}</span>
        <span className={`pb-1 text-xs ${alert ? "font-bold text-[#be123c]" : "font-semibold text-[#64748b]"}`}>{unit}</span>
      </div>
      <div className={`mt-4 flex w-full items-center justify-between gap-2 border-t pt-3 ${alert ? "border-[#ffe4e6]" : "border-[#f1f5f9]"}`}>
        {children}
      </div>
    </button>
  );
}

function DecisionDialog({ ticket, onClose, onSaved }: { ticket: Ticket | null; onClose: () => void; onSaved: (t: Ticket) => void }) {
  const { t, labels, fmt } = useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    // Keep the native dialog in sync with React state
    if (ticket) dialogRef.current?.showModal();
    else dialogRef.current?.close();
  }, [ticket]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.currentTarget));
    setSaving(true);
    try {
      await api(`/api/admin/requests/${ticket!.id}`, { method: "PATCH", json: form });
      dialogRef.current?.close();
      onSaved(ticket!);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  const close = () => dialogRef.current?.close();
  const chipClass =
    "flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-[#e2e8f0] bg-white px-3 py-2.5 text-xs font-bold text-[#475569] transition hover:border-slate-300 has-focus-visible:ring-4 has-focus-visible:ring-blue-100";

  return (
    <dialog
      ref={dialogRef}
      onClose={() => {
        setError("");
        onClose();
      }}
      onClick={(e) => e.target === e.currentTarget && close()}
      className="m-auto w-[min(680px,calc(100%-2rem))] overflow-hidden rounded-[28px] bg-white p-0 shadow-2xl backdrop:bg-slate-900/50 backdrop:backdrop-blur-sm"
    >
      {ticket && (
        <form onSubmit={handleSubmit} className="flex max-h-[calc(100dvh-2rem)] flex-col">
          <div className="relative border-b border-[#f1f5f9] bg-[linear-gradient(160deg,#f8fafc,#fff_60%)] px-7 pt-7 pb-5">
            <div className="absolute inset-x-0 top-0 h-1 bg-linear-to-r from-[#0c3b84] via-[#1a56b8] to-[#3b82f6]" />
            <div className="flex items-start justify-between gap-4">
              <div className="flex flex-col gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-lg bg-[#eff6ff] px-2 py-0.5 font-poppins text-xs font-bold text-[#0c3b84]">
                    <bdi>#{ticket.referenceCode}</bdi>
                  </span>
                  <DeptBadge ticket={ticket} small />
                </div>
                <h2 className="text-xl font-bold text-[#0f172a]">
                  {labels.requestTypes[ticket.requestType] ?? ticket.requestType}
                </h2>
                <p className="text-xs text-[#64748b]">
                  <b className="text-[#334155]">{ticket.user?.fullName}</b> • {labels.faculty(ticket.user?.faculty)} •{" "}
                  {fmt.timeAgo(ticket.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={close}
                aria-label={t("common.close")}
                className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#f1f5f9] text-sm font-bold text-[#475569] hover:bg-slate-200"
              >
                ✕
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-5 overflow-y-auto px-7 py-5">
            <section className="flex flex-col gap-2">
              <h3 className="text-xs font-bold text-[#94a3b8]">{t("admin.dialog.details")}</h3>
              <p className="max-h-40 overflow-auto rounded-2xl border border-[#f1f5f9] bg-slate-50/80 p-4 text-sm leading-7 whitespace-pre-wrap text-[#334155]">
                {ticket.details}
              </p>
              {!!ticket.attachments?.length && (
                <ul className="flex flex-wrap gap-2">
                  {ticket.attachments.map((a) => (
                    <li key={a.id}>
                      <a
                        href={API_URL + a.fileUrl}
                        target="_blank"
                        rel="noreferrer"
                        dir="auto"
                        className="inline-flex max-w-[260px] items-center gap-1.5 rounded-full border border-blue-200/60 bg-[#eff6ff] px-3 py-1 text-xs font-semibold text-[#1e40af] hover:bg-blue-100"
                      >
                        <span className="truncate">{a.fileName}</span>
                        <span className="text-[10px] text-blue-400">↗</span>
                      </a>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <fieldset className="flex flex-col gap-2">
              <legend className="pb-2 text-xs font-bold text-[#94a3b8]">{t("admin.dialog.stage")}</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {STATUS_KEYS.map((value, i) => (
                  <label
                    key={value}
                    className={`${chipClass} has-checked:border-[#0c3b84] has-checked:bg-[#0c3b84] has-checked:text-white has-checked:shadow-md`}
                  >
                    <input type="radio" name="status" value={value} defaultChecked={ticket.status === value} className="sr-only" />
                    <span className="font-poppins text-[11px] opacity-60">{i + 1}</span>
                    {labels.statuses[value]}
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset className="flex flex-col gap-2">
              <legend className="pb-2 text-xs font-bold text-[#94a3b8]">{t("admin.dialog.priority")}</legend>
              <div className="grid grid-cols-3 gap-2">
                {PRIORITY_KEYS.map((value) => (
                  <label key={value} className={`${chipClass} ${PRIORITY_STYLE[value].chip}`}>
                    <input type="radio" name="priority" value={value} defaultChecked={ticket.priority === value} className="sr-only" />
                    <span className={`size-2 rounded-full ${PRIORITY_STYLE[value].dot}`} />
                    {labels.priorities[value]}
                  </label>
                ))}
              </div>
            </fieldset>

            <label className="flex flex-col gap-2">
              <span className="text-xs font-bold text-[#94a3b8]">{t("admin.dialog.note")}</span>
              <textarea
                name="note"
                rows={3}
                placeholder={t("admin.dialog.notePlaceholder")}
                className="resize-none rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-3.5 text-sm text-[#334155] outline-none focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-100"
              />
              <span className="text-[11px] text-[#94a3b8]">{t("admin.dialog.noteHint")}</span>
            </label>

            <ErrorBox message={error} />
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-[#f1f5f9] bg-slate-50/60 px-7 py-4">
            <Link
              href={`/track?ref=${ticket.referenceCode}`}
              target="_blank"
              className="text-xs font-semibold text-[#0284c7] hover:underline"
            >
              {t("admin.dialog.preview")}
            </Link>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={close}
                className="rounded-[21.6px] border border-[#e2e8f0] bg-white px-5 py-2.5 text-sm font-semibold text-[#334155] hover:bg-slate-50"
              >
                {t("common.cancel")}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-[21.6px] bg-linear-to-r from-[#0c3b84] to-[#1a56b8] px-6 py-2.5 text-sm font-bold text-white shadow-[0_8px_24px_-4px_rgba(12,59,132,0.28)] hover:brightness-110 disabled:opacity-70"
              >
                {saving ? t("common.saving") : t("admin.dialog.approve")}
              </button>
            </div>
          </div>
        </form>
      )}
    </dialog>
  );
}

/** Modal form shell shared by the quick actions (announcement, policy, meeting) */
function ActionDialog({ open, onClose, onSubmit, icon, iconBg, iconSize, title, subtitle, submitLabel, children }: {
  open: boolean;
  onClose: () => void;
  onSubmit: (form: FormData) => Promise<void>;
  icon: string;
  iconBg: string;
  iconSize: string;
  title: string;
  subtitle: string;
  submitLabel: string;
  children: React.ReactNode;
}) {
  const { t } = useI18n();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) dialogRef.current?.showModal();
    else dialogRef.current?.close();
  }, [open]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSubmit(new FormData(e.currentTarget));
      dialogRef.current?.close();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  }

  const close = () => dialogRef.current?.close();

  return (
    <dialog
      ref={dialogRef}
      onClose={() => {
        setError("");
        onClose();
      }}
      onClick={(e) => e.target === e.currentTarget && close()}
      className="m-auto w-[min(600px,calc(100%-2rem))] overflow-hidden rounded-[28px] bg-white p-0 shadow-2xl backdrop:bg-slate-900/50 backdrop:backdrop-blur-sm"
    >
      {open && (
        <form onSubmit={handleSubmit} className="flex max-h-[calc(100dvh-2rem)] flex-col">
          <div className="flex items-start justify-between gap-4 border-b border-[#f1f5f9] bg-[linear-gradient(160deg,#f8fafc,#fff_60%)] px-7 pt-6 pb-5">
            <div className="flex items-center gap-3">
              <span className={`flex size-11 shrink-0 items-center justify-center rounded-2xl ${iconBg}`}>
                <Icon name={icon} className={iconSize} />
              </span>
              <div>
                <h2 className="text-lg font-bold text-[#0f172a]">{title}</h2>
                <p className="text-xs text-[#64748b]">{subtitle}</p>
              </div>
            </div>
            <button
              type="button"
              onClick={close}
              aria-label={t("common.close")}
              className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#f1f5f9] text-sm font-bold text-[#475569] hover:bg-slate-200"
            >
              ✕
            </button>
          </div>
          <div className="flex flex-col gap-4 overflow-y-auto px-7 py-5">
            {children}
            <ErrorBox message={error} />
          </div>
          <div className="flex justify-end gap-2 border-t border-[#f1f5f9] bg-slate-50/60 px-7 py-4">
            <button
              type="button"
              onClick={close}
              className="rounded-[21.6px] border border-[#e2e8f0] bg-white px-5 py-2.5 text-sm font-semibold text-[#334155] hover:bg-slate-50"
            >
              {t("common.cancel")}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-[21.6px] bg-linear-to-r from-[#0c3b84] to-[#1a56b8] px-6 py-2.5 text-sm font-bold text-white shadow-[0_8px_24px_-4px_rgba(12,59,132,0.28)] hover:brightness-110 disabled:opacity-70"
            >
              {saving ? t("common.saving") : submitLabel}
            </button>
          </div>
        </form>
      )}
    </dialog>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-xs font-bold text-[#475569]">{label}</span>
      {children}
      {hint && <span className="text-[11px] text-[#94a3b8]">{hint}</span>}
    </label>
  );
}

/** Existing announcements/meetings listed inside a quick-action dialog, each deletable */
function ItemList<T extends { id: number }>({ heading, items, render, onDelete }: {
  heading: string;
  items: T[];
  render: (item: T) => React.ReactNode;
  onDelete: (item: T) => Promise<void>;
}) {
  const { t } = useI18n();
  const [deleting, setDeleting] = useState<number | null>(null);
  if (!items.length) return null;
  return (
    <section className="flex flex-col gap-2 border-t border-dashed border-[#e2e8f0] pt-4">
      <h3 className="text-xs font-bold text-[#94a3b8]">{heading}</h3>
      <ul className="flex flex-col gap-2">
        {items.map((item) => (
          <li key={item.id} className="flex items-start justify-between gap-3 rounded-2xl border border-[#f1f5f9] bg-slate-50/70 px-3.5 py-2.5">
            <div className="min-w-0 text-xs">{render(item)}</div>
            <button
              type="button"
              disabled={deleting === item.id}
              onClick={async () => {
                setDeleting(item.id);
                await onDelete(item).finally(() => setDeleting(null));
              }}
              className="shrink-0 rounded-lg px-2 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
            >
              {deleting === item.id ? "..." : t("common.delete")}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function AdminPage() {
  const session = useSession("SYSADMIN");
  const i18n = useI18n();
  const { t, tNode, fmt, labels } = i18n;
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [syncedAt, setSyncedAt] = useState<Date | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Ticket | null>(null);
  const [chatTicket, setChatTicket] = useState<Ticket | null>(null);
  const [toast, setToast] = useState("");
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [policy, setPolicy] = useState<Policy | null>(null);
  const [action, setAction] = useState<"announcement" | "policy" | "meeting" | null>(null);

  const load = useCallback(async () => {
    try {
      const [requests, announcementList, meetingList, currentPolicy] = await Promise.all([
        api<Ticket[]>("/api/admin/requests"),
        api<Announcement[]>("/api/announcements"),
        api<Meeting[]>("/api/admin/meetings"),
        api<Policy>("/api/policy"),
      ]);
      setTickets(requests);
      setAnnouncements(announcementList);
      setMeetings(meetingList);
      setPolicy(currentPolicy);
      setSyncedAt(new Date());
      setError("");
    } catch (err) {
      setError((err as Error).message);
    }
  }, []);

  useEffect(() => {
    if (!session) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the fetch resolves
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => clearInterval(timer);
  }, [session, load]);

  if (!session) return null;

  async function refresh() {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  }

  function showToast(message: string) {
    setToast(message);
    setTimeout(() => setToast(""), 3500);
  }

  // Only clear the dialog that actually closed (close events arrive asynchronously)
  const closeAction = (name: typeof action) => setAction((current) => (current === name ? null : current));

  async function remove(path: string, message: string) {
    try {
      await api(path, { method: "DELETE" });
      showToast(message);
      await load();
    } catch (err) {
      showToast(i18n.tError((err as Error).message));
    }
  }

  function updateFilters(patch: Partial<Filters>) {
    setFilters((f) => ({ ...f, ...patch }));
    setPage(1);
  }

  function openView(view: string) {
    setFilters({ ...DEFAULT_FILTERS, view });
    setPage(1);
    document.getElementById("queue")?.scrollIntoView({ behavior: "smooth" });
  }

  // ---- Stats (relative to the last sync so the numbers stay stable between refreshes)
  const now = syncedAt?.getTime() ?? 0;
  const loading = !syncedAt;
  const countView = (key: string) => tickets.filter((t) => VIEWS.find((v) => v.key === key)!.match(t, now)).length;
  const active = tickets.filter(isActive);
  const openTickets = tickets.filter((t) => t.status !== "CLOSED");
  const closedCount = countView("CLOSED");
  const urgentCount = countView("URGENT");
  const thisWeek = tickets.filter((t) => age(t, now) < 7 * 24 * HOUR).length;
  const avgWait = active.length ? active.reduce((s, t) => s + age(t, now), 0) / active.length : 0;
  const activeDepartments = new Set(active.map((t) => t.department)).size;
  const staleActive = active.filter((t) => age(t, now) > 24 * HOUR);
  const nextMeeting = meetings.find((m) => new Date(m.scheduledAt).getTime() >= now);
  const completion = tickets.length ? ((closedCount / tickets.length) * 100).toFixed(1) : "0";

  // ---- Queue
  const view = VIEWS.find((v) => v.key === filters.view)!;
  const query = filters.search.trim().toLowerCase();
  const filtered = tickets
    .filter(
      (t) =>
        view.match(t, now) &&
        (!filters.department || t.department === filters.department) &&
        (!filters.type || t.requestType === filters.type) &&
        (!filters.priority || t.priority === filters.priority) &&
        (!query || [t.referenceCode, t.user?.fullName, t.details].some((v) => v?.toLowerCase().includes(query))),
    )
    .sort((a, b) =>
      filters.sort === "oldest"
        ? age(b, now) - age(a, now)
        : filters.sort === "priority"
          ? PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || age(a, now) - age(b, now)
          : age(a, now) - age(b, now),
    );
  const hasFilters = JSON.stringify(filters) !== JSON.stringify(DEFAULT_FILTERS);
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, pageCount);
  const rows = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const rangeStart = filtered.length ? (currentPage - 1) * PAGE_SIZE + 1 : 0;
  const rangeEnd = rangeStart + rows.length - (rows.length ? 1 : 0);

  const today = syncedAt ?? new Date(0);
  const hijriLocale = i18n.lang === "ar" ? "ar-SA-u-ca-islamic-umalqura-nu-latn" : "en-GB-u-ca-islamic-umalqura";
  const hijri = today.toLocaleDateString(hijriLocale, { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const gregorian = fmt.dateTime(today, { day: "numeric", month: "long", year: "numeric" });
  const syncTime = syncedAt && fmt.dateTime(syncedAt, { hour: "numeric", minute: "2-digit" });

  return (
    <div
      className="flex min-h-screen flex-col"
      style={{ background: "radial-gradient(circle at 10% 0, #edf4ff, #f7f9fd 45%, #f1f5fa)" }}
    >
      <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-white/88 shadow-sm backdrop-blur-lg">
        <div className="mx-auto flex h-20 max-w-[1480px] items-center justify-between gap-4 px-4 sm:px-8">
          <div className="flex items-center gap-8">
            <Link href="/admin" className="flex items-center gap-3.5">
              <span className="relative flex size-12 items-center justify-center rounded-[21.6px] border border-white/20 bg-[linear-gradient(135deg,#072454,#0c3b84_50%,#1a56b8)] shadow-[0_8px_24px_-4px_rgba(12,59,132,0.28)]">
                <Icon name="14c4f" className="size-7" />
                <span className="absolute -right-1 -bottom-1 flex size-4 items-center justify-center rounded-full bg-[#10b981] shadow-[0_0_0_2px_white]">
                  <span className="size-1.5 rounded-full bg-white" />
                </span>
              </span>
              <span className="hidden whitespace-nowrap sm:block">
                <span className="flex items-center gap-2">
                  <span className="text-lg leading-7 font-extrabold tracking-tight text-[#072454]">{t("common.university")}</span>
                  <span className="rounded-full border border-amber-200/60 bg-[#fffbeb] px-2 py-0.5 font-poppins text-[11px] font-semibold tracking-wide text-[#c59a3f]">
                    BAU
                  </span>
                </span>
                <span className="block text-xs font-medium text-[#58677c]">{t("admin.brandSubtitle")}</span>
              </span>
            </Link>
            <nav className="hidden items-center gap-1 rounded-[21.6px] border border-slate-200/60 bg-slate-100/90 p-1.5 text-sm whitespace-nowrap 2xl:flex">
              <span aria-current="page" className="rounded-2xl bg-[#0c3b84] px-4 py-2 font-bold text-white shadow-sm">
                {t("admin.nav.overview")}
              </span>
              <a href="#queue" className="rounded-2xl px-4 py-2 font-medium text-[#475569] transition hover:bg-white">
                {t("admin.nav.queue")}
              </a>
              <Link href="/analytics" className="rounded-2xl px-4 py-2 font-medium text-[#475569] transition hover:bg-white">
                {t("common.reports")}
              </Link>
              <Link href="/admin/forwards" className="rounded-2xl px-4 py-2 font-medium text-[#475569] transition hover:bg-white">
                التحويلات
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <LangToggle />
            <button
              type="button"
              title={urgentCount ? t("admin.bell.some", { n: urgentCount }) : t("admin.bell.none")}
              aria-label={t("admin.bell.label")}
              onClick={() => openView("URGENT")}
              className="relative flex size-11 items-center justify-center rounded-[21.6px] border border-slate-200/80 bg-white shadow-sm transition hover:bg-slate-50"
            >
              <Icon name="7350f" className="h-[18.3px] w-[14.7px]" />
              {urgentCount > 0 && (
                <span className="absolute -top-1.5 -end-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#e11d48] px-1.5 font-poppins text-[11px] font-bold text-white shadow-[0_0_0_2px_white]">
                  {urgentCount}
                </span>
              )}
            </button>
            <UserMenu />
          </div>
        </div>
      </header>

      <main className="mx-auto flex w-full max-w-[1480px] flex-1 flex-col gap-6 px-4 pt-8 pb-16 sm:px-8">
        <section className={`${cardClass} relative flex flex-col justify-between gap-5 overflow-hidden border-white/80 px-7 py-6 md:flex-row md:items-center`}>
          <div className="pointer-events-none absolute -bottom-16 -left-16 size-60 rounded-full bg-amber-100/30 blur-2xl" />
          <div className="relative flex flex-col gap-2">
            <nav className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span className="flex items-center gap-1 font-semibold text-[#64748b]">
                <Icon name="bae95" className="h-3 w-[10.7px]" />
                {t("admin.breadcrumb.home")}
              </span>
              <span className="text-[#cbd5e1]">/</span>
              <span className="text-[#0c3b84]">{t("admin.breadcrumb.current")}</span>
            </nav>
            <h1 className="text-2xl leading-9 font-extrabold tracking-tight text-[#0f172a] sm:text-[28px]">
              {t("admin.greeting", { name: session.fullName })}
            </h1>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span className="flex items-center gap-1.5 font-medium text-[#64748b]">
                <Icon name="15d27" className="h-[15px] w-[13.5px]" />
                {syncedAt ? t("admin.dateLine", { hijri, gregorian }) : "..."}
              </span>
              <span className="flex items-center gap-2 rounded-full border border-emerald-200/60 bg-[#ecfdf5] px-3 py-0.5 text-xs font-bold text-[#047857]">
                <span className="relative flex size-2">
                  <span className="absolute inset-0 animate-ping rounded-full bg-[#34d399] opacity-75" />
                  <span className="size-2 rounded-full bg-[#10b981]" />
                </span>
                {t("admin.sync", { time: syncTime ?? "..." })}
              </span>
            </div>
          </div>
          <div className="relative flex flex-wrap gap-3">
            <button
              type="button"
              onClick={refresh}
              disabled={refreshing}
              className="flex items-center gap-2 rounded-[21.6px] border border-[#e2e8f0] bg-white px-4 py-2.5 text-sm font-semibold text-[#334155] shadow-sm transition hover:bg-slate-50 disabled:opacity-70"
            >
              <Icon name="df391" className={`size-3 ${refreshing ? "animate-spin" : ""}`} />
              {refreshing ? t("admin.refreshing") : t("admin.refresh")}
            </button>
            <button
              type="button"
              onClick={() => exportCsv(filtered, i18n)}
              disabled={!filtered.length}
              className="flex items-center gap-2.5 rounded-[21.6px] bg-linear-to-r from-[#0c3b84] via-[#0c3b84] to-[#1a56b8] px-5 py-2.5 text-sm font-bold text-white shadow-[0_8px_24px_-4px_rgba(12,59,132,0.28)] transition hover:brightness-110 disabled:opacity-60"
            >
              <Icon name="08b6a" className="size-[12.7px]" />
              {t("admin.export")} <span className="font-poppins text-xs opacity-90">(Excel)</span>
            </button>
          </div>
        </section>

        <ErrorBox message={error} />

        <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
          <KpiCard
            active={filters.view === "ALL"}
            onClick={() => openView("ALL")}
            icon="3df09"
            iconBg="bg-[#eff6ff]"
            iconSize="size-[19.5px]"
            title={t("admin.kpi.total.title")}
            subtitle="Total Inbound"
            value={tickets.length}
            unit={t("admin.kpi.total.unit")}
          >
            <span className="flex items-center gap-1 rounded-full border border-emerald-200/40 bg-emerald-50/80 px-2.5 py-1 text-xs font-bold text-[#059669]">
              <Icon name="d026c" className="h-[7.5px] w-[12.5px]" />
              <bdi className="font-poppins">+{thisWeek}</bdi> {t("admin.kpi.total.week")}
            </span>
            <span className="text-[11px] font-medium text-[#94a3b8]">{t("admin.kpi.total.faculties")}</span>
          </KpiCard>
          <KpiCard
            active={filters.view === "URGENT"}
            onClick={() => openView("URGENT")}
            tone="alert"
            icon="c9e7d"
            iconBg="bg-[#ffe4e6]"
            iconSize="h-[20.6px] w-[23.8px]"
            title={
              <span className="flex items-center gap-2">
                {t("admin.kpi.urgent.title")}
                {urgentCount > 0 && <span className="size-2.5 animate-pulse rounded-full bg-[#e11d48]" />}
              </span>
            }
            subtitle="Critical SLA Alert"
            value={urgentCount}
            unit={t("admin.kpi.urgent.unit")}
          >
            {urgentCount ? (
              <>
                <span className="flex items-center gap-1.5 text-xs font-bold text-[#be123c]">
                  <Icon name="74dbf" className="size-[13.3px]" />
                  {t("admin.kpi.urgent.sla")}
                </span>
                <span className="rounded-full bg-rose-200/70 px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap text-[#be123c]">
                  {t("admin.kpi.urgent.high")}
                </span>
              </>
            ) : (
              <span className="text-xs font-bold text-[#059669]">{t("admin.kpi.urgent.none")}</span>
            )}
          </KpiCard>
          <KpiCard
            active={filters.view === "ACTIVE"}
            onClick={() => openView("ACTIVE")}
            icon="1f957"
            iconBg="bg-[#eef2ff]"
            iconSize="h-[22.75px] w-[20.6px]"
            title={t("admin.kpi.active.title")}
            subtitle="Under Assessment"
            value={active.length}
            unit={t("admin.kpi.active.unit")}
          >
            <span className="flex items-center gap-1.5 text-xs font-semibold text-[#475569]">
              <Icon name="23b81" className="h-[13.3px] w-[10.7px]" />
              {tNode("admin.kpi.active.depts", { n: <b className="font-poppins">{activeDepartments}</b> })}
            </span>
            <span className="rounded-full bg-[#f1f5f9] px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap text-[#64748b]">
              {t("admin.kpi.active.wait", { value: active.length ? fmt.duration(avgWait) : "—" })}
            </span>
          </KpiCard>
          <KpiCard
            active={filters.view === "CLOSED"}
            onClick={() => openView("CLOSED")}
            icon="d9424"
            iconBg="bg-[#ecfdf5]"
            iconSize="size-[21.7px]"
            title={t("admin.kpi.closed.title")}
            subtitle="Successfully Resolved"
            value={closedCount}
            unit={t("admin.kpi.closed.unit")}
          >
            <span className="flex items-center gap-1.5 rounded-full border border-emerald-200/40 bg-[#ecfdf5] px-3 py-1 text-xs font-bold text-[#047857]">
              <Icon name="986ef" className="size-[13.3px]" />
              {tNode("admin.kpi.closed.rate", { percent: <bdi className="font-poppins">{completion}</bdi> })}
            </span>
          </KpiCard>
        </section>

        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
          <section id="queue" className={`${cardClass} flex min-w-0 scroll-mt-28 flex-col gap-5 p-5 sm:p-7`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="size-3.5 rounded-full bg-[#0c3b84] shadow-[0_0_0_4px_rgba(12,59,132,0.15)]" />
                <div>
                  <h2 className="text-xl leading-7 font-bold text-[#0f172a]">{t("admin.queue.title")}</h2>
                  <p className="text-xs text-[#94a3b8]">{t("admin.queue.subtitle")}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {hasFilters && (
                  <button
                    type="button"
                    onClick={() => openView("ALL")}
                    className="rounded-full px-3 py-1.5 text-xs font-bold text-[#0284c7] transition hover:bg-sky-50"
                  >
                    {t("admin.queue.clearFilters")} ✕
                  </button>
                )}
                <span className="rounded-full border border-slate-200/60 bg-[#f1f5f9] px-4 py-1.5 text-xs font-semibold text-[#475569]">
                  {tNode("admin.queue.count", {
                    shown: <b className="font-poppins">{filtered.length}</b>,
                    total: <b className="font-poppins">{tickets.length}</b>,
                  })}
                </span>
              </div>
            </div>

            <div
              className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]"
              role="tablist"
              aria-label={t("requests.filterLabel")}
            >
              {VIEWS.map((v) => {
                const selectedView = filters.view === v.key;
                const count = countView(v.key);
                return (
                  <button
                    key={v.key}
                    type="button"
                    role="tab"
                    aria-selected={selectedView}
                    onClick={() => updateFilters({ view: v.key })}
                    className={`flex shrink-0 items-center gap-1.5 rounded-[21.6px] px-4 py-2 text-xs transition ${
                      selectedView ? "bg-[#0c3b84] font-bold text-white shadow-sm" : "bg-slate-100/90 font-semibold text-[#334155] hover:bg-slate-200"
                    }`}
                  >
                    {t(v.label)}
                    <span
                      className={`rounded-full px-1.5 font-poppins text-[11px] font-semibold ${
                        selectedView ? "bg-white/20" : v.alert && count ? "bg-rose-100 text-rose-700" : "bg-[#e2e8f0]"
                      }`}
                    >
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-12">
              <label className="relative sm:col-span-2 lg:col-span-12 2xl:col-span-4">
                <Icon name="80415" className="pointer-events-none absolute top-1/2 start-3.5 size-[15px] -translate-y-1/2" />
                <input
                  type="search"
                  value={filters.search}
                  onChange={(e) => updateFilters({ search: e.target.value })}
                  placeholder={t("admin.queue.searchPlaceholder")}
                  aria-label={t("admin.queue.searchLabel")}
                  className={`${controlClass} ps-10 placeholder:text-[#94a3b8]`}
                />
              </label>
              <select
                value={filters.department}
                onChange={(e) => updateFilters({ department: e.target.value })}
                aria-label={t("admin.filter.dept")}
                className={`${controlClass} lg:col-span-3 2xl:col-span-2`}
              >
                <option value="">{t("admin.filter.allDepts")}</option>
                {DEPARTMENT_KEYS.map((value) => (
                  <option key={value} value={value}>
                    {labels.departments[value]}
                  </option>
                ))}
              </select>
              <select
                value={filters.type}
                onChange={(e) => updateFilters({ type: e.target.value })}
                aria-label={t("admin.filter.type")}
                className={`${controlClass} lg:col-span-3 2xl:col-span-2`}
              >
                <option value="">{t("admin.filter.allTypes")}</option>
                {REQUEST_TYPE_KEYS.map((value) => (
                  <option key={value} value={value}>
                    {labels.requestTypes[value]}
                  </option>
                ))}
              </select>
              <select
                value={filters.priority}
                onChange={(e) => updateFilters({ priority: e.target.value })}
                aria-label={t("admin.filter.priority")}
                className={`${controlClass} lg:col-span-3 2xl:col-span-2`}
              >
                <option value="">{t("admin.filter.allPriorities")}</option>
                {PRIORITY_KEYS.map((value) => (
                  <option key={value} value={value}>
                    {labels.priorities[value]}
                  </option>
                ))}
              </select>
              <select
                value={filters.sort}
                onChange={(e) => updateFilters({ sort: e.target.value })}
                aria-label={t("admin.filter.sort")}
                className={`${controlClass} lg:col-span-3 2xl:col-span-2`}
              >
                <option value="newest">{t("admin.sort.newest")}</option>
                <option value="oldest">{t("admin.sort.oldest")}</option>
                <option value="priority">{t("admin.sort.priority")}</option>
              </select>
            </div>

            <div className="relative overflow-x-auto rounded-[21.6px] border border-[#f1f5f9] bg-white">
              <table className="w-full min-w-[760px] table-fixed text-start">
                <thead className="border-b border-slate-200/80 bg-slate-50 text-xs font-bold whitespace-nowrap text-[#64748b]">
                  <tr>
                    <th className="w-[130px] px-4 py-3.5">{t("admin.table.ticket")}</th>
                    <th className="w-[20%] px-4 py-3.5">{t("admin.table.applicant")}</th>
                    <th className="px-4 py-3.5">{t("admin.table.subject")}</th>
                    <th className="w-[100px] px-4 py-3.5">{t("admin.table.priority")}</th>
                    <th className="w-[140px] px-4 py-3.5">{t("admin.table.status")}</th>
                    <th className="w-[96px] px-4 py-3.5">
                      <span className="sr-only">{t("admin.table.action")}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {loading &&
                    Array.from({ length: 5 }, (_, i) => (
                      <tr key={i} className="border-t border-[#f1f5f9]">
                        {[80, 120, 220, 56, 80, 64].map((w, j) => (
                          <td key={j} className="px-4 py-5">
                            <span className="block h-3.5 animate-pulse rounded-full bg-slate-100" style={{ width: w }} />
                          </td>
                        ))}
                      </tr>
                    ))}

                  {rows.map((row) => {
                    const urgentOpen = row.priority === "URGENT" && row.status !== "CLOSED";
                    const attachments = row.attachments?.length ?? 0;
                    return (
                      <tr
                        key={row.id}
                        onClick={() => setSelected(row)}
                        className={`group cursor-pointer border-t border-[#f1f5f9] align-middle transition hover:bg-blue-50/40 ${
                          selected?.id === row.id ? "bg-blue-50/60" : ""
                        }`}
                      >
                        <td className="relative px-4 py-4 whitespace-nowrap">
                          {urgentOpen && <span className="absolute inset-y-3 start-0 w-1 rounded-e-full bg-[#e11d48]" />}
                          <bdi className="block font-poppins text-xs font-bold text-[#0c3b84]">#{row.referenceCode}</bdi>
                          <span className="flex items-center gap-1.5 pt-1 text-[11px] text-[#94a3b8]">
                            {fmt.timeAgo(row.createdAt)}
                            {isOverdue(row, now) && (
                              <span className="rounded bg-rose-50 px-1.5 text-[10px] font-bold text-rose-600">
                                {t("admin.table.overdue")}
                              </span>
                            )}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <p className="truncate text-sm font-bold text-[#0f172a]">{row.user?.fullName}</p>
                          <p className="truncate text-[11px] text-[#64748b]" title={labels.faculty(row.user?.faculty)}>
                            {labels.roles[row.user?.role ?? ""] ?? t("common.beneficiary")} •{" "}
                            {labels.faculty(row.user?.faculty)}
                          </p>
                        </td>
                        <td className="px-4 py-4">
                          <p className="truncate text-sm font-semibold text-[#1e293b]" title={row.details}>
                            {row.details}
                          </p>
                          <div className="flex items-center gap-2 overflow-hidden pt-1.5 text-[11px] text-[#94a3b8]">
                            <DeptBadge ticket={row} small />
                            {attachments > 0 && (
                              <span className="whitespace-nowrap">{t("common.attachmentsCount", { n: attachments })}</span>
                            )}
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <Badge className={PRIORITY_STYLE[row.priority]?.badge ?? ""} dot={PRIORITY_STYLE[row.priority]?.dot}>
                            {labels.priorities[row.priority] ?? row.priority}
                          </Badge>
                        </td>
                        <td className="px-4 py-4">
                          <Badge className={STATUS_STYLE[row.status]?.badge ?? ""} dot={STATUS_STYLE[row.status]?.dot}>
                            {labels.statuses[row.status] ?? row.status}
                          </Badge>
                        </td>
                        <td className="px-4 py-4 text-end"><div className="flex items-center justify-end gap-1.5"><button type="button" onClick={(e) => { e.stopPropagation(); setChatTicket(row); }} className="rounded-2xl bg-indigo-600 px-2.5 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-indigo-500" title="محادثة مباشرة">💬</button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelected(row);
                            }}
                            className={`rounded-2xl px-3.5 py-1.5 text-xs font-bold whitespace-nowrap transition ${
                              row.status === "CLOSED"
                                ? "bg-[#f1f5f9] text-[#1e293b] hover:bg-slate-200"
                                : "bg-[#0c3b84] text-white shadow-sm group-hover:brightness-110"
                            }`}
                          >
                            {row.status === "CLOSED" ? t("admin.table.view") : t("admin.table.review")}
                          </button></div></td>
                      </tr>
                    );
                  })}

                  {!loading && rows.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-16 text-center">
                        <p className="text-sm font-bold text-[#334155]">
                          {t(tickets.length ? "admin.table.noMatch" : "admin.table.empty")}
                        </p>
                        <p className="pt-1 text-xs text-[#94a3b8]">
                          {t(tickets.length ? "admin.table.noMatchHint" : "admin.table.emptyHint")}
                        </p>
                        {hasFilters && (
                          <button
                            type="button"
                            onClick={() => openView("ALL")}
                            className="mt-4 rounded-[21.6px] border border-[#e2e8f0] px-4 py-2 text-xs font-bold text-[#0c3b84] hover:bg-slate-50"
                          >
                            {t("admin.queue.clearFilters")}
                          </button>
                        )}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {pageCount > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs font-medium text-[#64748b]">
                  {tNode("admin.page.range", {
                    from: <bdi className="font-poppins font-bold">{rangeStart}</bdi>,
                    to: <bdi className="font-poppins font-bold">{rangeEnd}</bdi>,
                    total: <b className="font-poppins">{filtered.length}</b>,
                  })}
                </p>
                <nav className="flex items-center gap-1.5" aria-label={t("admin.page.nav")}>
                  <button
                    type="button"
                    disabled={currentPage === 1}
                    onClick={() => setPage(currentPage - 1)}
                    aria-label={t("admin.page.prev")}
                    className="flex size-8 items-center justify-center rounded-2xl bg-[#f1f5f9] transition hover:bg-slate-200 disabled:opacity-40"
                  >
                    <Icon name="08fce" className="h-[9px] w-[5.5px] rotate-180" />
                  </button>
                  {pageList(currentPage, pageCount).map((p, i) =>
                    p === "…" ? (
                      <span key={`gap-${i}`} className="px-1 font-poppins text-[#94a3b8]">
                        ...
                      </span>
                    ) : (
                      <button
                        key={p}
                        type="button"
                        onClick={() => setPage(p)}
                        aria-current={p === currentPage ? "page" : undefined}
                        className={`size-8 rounded-2xl font-poppins text-xs transition ${
                          p === currentPage ? "bg-[#0c3b84] font-bold text-white shadow-sm" : "bg-[#f1f5f9] font-medium text-[#334155] hover:bg-slate-200"
                        }`}
                      >
                        {p}
                      </button>
                    ),
                  )}
                  <button
                    type="button"
                    disabled={currentPage === pageCount}
                    onClick={() => setPage(currentPage + 1)}
                    aria-label={t("admin.page.next")}
                    className="flex size-8 items-center justify-center rounded-2xl bg-[#f1f5f9] transition hover:bg-slate-200 disabled:opacity-40"
                  >
                    <Icon name="c63c8" className="h-[9px] w-[5.5px] rotate-180" />
                  </button>
                </nav>
              </div>
            )}
          </section>

          <aside className="grid min-w-0 gap-6 md:grid-cols-2 xl:grid-cols-1">
            <section className={`${cardClass} flex flex-col gap-4 p-6`}>
              <div className="flex items-center justify-between gap-2">
                <h3 className="flex items-center gap-2 text-base font-bold text-[#0f172a]">
                  <Icon name="56b2f" className="size-[18px]" />
                  {t("admin.load.title")}
                </h3>
                <span className="text-xs font-bold text-[#94a3b8]">
                  {t("admin.load.open", { n: openTickets.length })}
                </span>
              </div>
              <p className="text-xs leading-5 text-[#64748b]">{t("admin.load.hint")}</p>
              <div className="flex flex-col gap-1">
                {Object.keys(DEPT_STYLE).map((dept) => {
                  const count = openTickets.filter((t) => t.department === dept).length;
                  const share = openTickets.length ? (count / openTickets.length) * 100 : 0;
                  const level =
                    share > 40
                      ? { label: t("admin.load.high"), text: "text-[#e11d48]" }
                      : share > 25
                        ? { label: t("admin.load.moderate"), text: "text-[#b45309]" }
                        : { label: t("admin.load.stable"), text: "text-[#047857]" };
                  const chosen = filters.department === dept;
                  return (
                    <button
                      key={dept}
                      type="button"
                      aria-pressed={chosen}
                      onClick={() => {
                        updateFilters({ department: chosen ? "" : dept });
                        document.getElementById("queue")?.scrollIntoView({ behavior: "smooth" });
                      }}
                      className={`flex flex-col gap-2 rounded-2xl p-3 text-start transition hover:bg-slate-50 ${chosen ? "bg-blue-50/70 ring-1 ring-blue-200" : ""}`}
                    >
                      <span className="flex w-full items-center justify-between gap-2">
                        <span className="flex items-center gap-2 text-xs font-bold text-[#1e293b]">
                          <span className={`size-2.5 rounded-full ${DEPT_STYLE[dept].dot}`} />
                          {t(DEPT_STYLE[dept].label)}
                        </span>
                        <span className="text-xs whitespace-nowrap">
                          <b className="font-poppins text-[#334155]">{count}</b>{" "}
                          <span className={`text-[11px] font-semibold ${level.text}`}>• {level.label}</span>
                        </span>
                      </span>
                      <span className="relative block h-2 w-full overflow-hidden rounded-full bg-[#f1f5f9]">
                        <span
                          style={{ width: `${share}%` }}
                          className={`absolute inset-y-0 start-0 rounded-full bg-linear-to-r transition-all duration-700 ${DEPT_STYLE[dept].bar}`}
                        />
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section className={`${cardClass} flex flex-col gap-3 p-6`}>
              <h3 className="flex items-center gap-2 text-base font-bold text-[#0f172a]">
                <Icon name="1a884" className="h-5 w-4" />
                {t("admin.actions.title")}
              </h3>
              {[
                {
                  title: t("admin.ann.title"),
                  text: announcements[0]
                    ? t("admin.ann.last", {
                        time: fmt.timeAgo(announcements[0].createdAt),
                        title: announcements[0].title,
                      })
                    : t("admin.ann.default"),
                  icon: "6e19a",
                  size: "h-[13.3px] w-[16.7px]",
                  bg: "bg-blue-100/70",
                  onClick: () => setAction("announcement"),
                },
                {
                  title: t("admin.policy.title"),
                  text: policy?.updatedAt
                    ? t("admin.policy.updated", { time: fmt.timeAgo(policy.updatedAt) })
                    : t("admin.policy.default"),
                  icon: "1ba9f",
                  size: "h-[16.7px] w-[13.3px]",
                  bg: "bg-indigo-100/70",
                  onClick: () => setAction("policy"),
                },
                {
                  title: t("admin.meeting.title"),
                  text: nextMeeting
                    ? t("admin.meeting.next", { date: fmt.dateTime(nextMeeting.scheduledAt, MEETING_DATE) })
                    : staleActive.length
                      ? t("admin.meeting.stale", { n: staleActive.length })
                      : t("admin.meeting.none"),
                  icon: "6953e",
                  size: "h-[13.3px] w-5",
                  bg: "bg-rose-100/70",
                  onClick: () => setAction("meeting"),
                },
              ].map((action) => (
                <button
                  key={action.title}
                  type="button"
                  onClick={action.onClick}
                  className="group flex items-center justify-between gap-3 rounded-[21.6px] border border-slate-200/70 bg-slate-50/90 p-3.5 text-start transition hover:border-blue-200 hover:bg-white hover:shadow-sm"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span className={`flex size-10 shrink-0 items-center justify-center rounded-2xl ${action.bg}`}>
                      <Icon name={action.icon} className={action.size} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-xs font-bold text-[#0f172a]">{action.title}</span>
                      <span className="line-clamp-1 text-[11px] text-[#64748b]">{action.text}</span>
                    </span>
                  </span>
                  <Icon
                    name="38201"
                    className="size-3 transition rtl:rotate-180 group-hover:-translate-x-1 ltr:group-hover:translate-x-1"
                  />
                </button>
              ))}
            </section>
          </aside>
        </div>
      </main>

      <footer className="border-t border-slate-200/70 bg-white/90 py-6 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1480px] flex-wrap items-center justify-between gap-3 px-4 text-xs sm:px-8">
          <span className="flex items-center gap-2.5 font-medium text-[#64748b]">
            <Icon name="e30f7" className="h-[16.7px] w-[13.3px]" />
            {t("admin.footer")}
            <b className="font-poppins text-[#334155]">(Al-Balqa Applied University)</b>
          </span>
          <span className="text-[#475569]">{t("admin.footer.version")}</span>
        </div>
      </footer>

      <DecisionDialog
        ticket={selected}
        onClose={() => setSelected(null)}
        onSaved={(ticket) => {
          showToast(t("admin.toast.updated", { ref: ticket.referenceCode }));
          load();
        }}
      />

      <ActionDialog
        open={action === "announcement"}
        onClose={() => closeAction("announcement")}
        onSubmit={async (form) => {
          await api("/api/admin/announcements", { method: "POST", json: Object.fromEntries(form) });
          showToast(t("admin.toast.annPublished"));
          load();
        }}
        icon="6e19a"
        iconBg="bg-blue-100/70"
        iconSize="h-[15px] w-[19px]"
        title={t("admin.ann.title")}
        subtitle={t("admin.ann.subtitle")}
        submitLabel={t("admin.ann.submit")}
      >
        <Field label={t("admin.ann.titleLabel")}>
          <input
            name="title"
            required
            maxLength={120}
            placeholder={t("admin.ann.titlePlaceholder")}
            className={fieldClass}
          />
        </Field>
        <Field label={t("admin.ann.bodyLabel")}>
          <textarea
            name="body"
            required
            rows={4}
            maxLength={1000}
            placeholder={t("admin.ann.bodyPlaceholder")}
            className={`${fieldClass} resize-none leading-6`}
          />
        </Field>
        <ItemList
          heading={t("admin.ann.list")}
          items={announcements}
          onDelete={(a) => remove(`/api/admin/announcements/${a.id}`, t("admin.toast.annDeleted"))}
          render={(a) => (
            <>
              <p className="truncate font-bold text-[#0f172a]">{a.title}</p>
              <p className="text-[11px] text-[#94a3b8]">
                {a.author} • {fmt.timeAgo(a.createdAt)}
              </p>
            </>
          )}
        />
      </ActionDialog>

      <ActionDialog
        open={action === "policy"}
        onClose={() => closeAction("policy")}
        onSubmit={async (form) => {
          await api("/api/admin/policy", { method: "PUT", json: Object.fromEntries(form) });
          showToast(t("admin.toast.policySaved"));
          load();
        }}
        icon="1ba9f"
        iconBg="bg-indigo-100/70"
        iconSize="h-[19px] w-[15px]"
        title={t("admin.policy.title")}
        subtitle={t("admin.policy.subtitle")}
        submitLabel={t("admin.policy.submit")}
      >
        <Field
          label={t("admin.policy.bodyLabel")}
          hint={
            policy?.updatedAt
              ? t("admin.policy.updated", { time: fmt.timeAgo(policy.updatedAt) })
              : t("admin.policy.defaultHint")
          }
        >
          <textarea
            name="body"
            required
            rows={9}
            defaultValue={policy?.body}
            className={`${fieldClass} resize-y leading-7`}
          />
        </Field>
      </ActionDialog>

      <ActionDialog
        open={action === "meeting"}
        onClose={() => closeAction("meeting")}
        onSubmit={async (form) => {
          const data = Object.fromEntries(form) as Record<string, string>;
          await api("/api/admin/meetings", {
            method: "POST",
            json: { ...data, scheduledAt: new Date(data.scheduledAt).toISOString() },
          });
          showToast(t("admin.toast.meetingAdded"));
          load();
        }}
        icon="6953e"
        iconBg="bg-rose-100/70"
        iconSize="h-[15px] w-[22px]"
        title={t("admin.meeting.title")}
        subtitle={
          staleActive.length
            ? t("admin.meeting.subtitleStale", { n: staleActive.length })
            : t("admin.meeting.subtitle")
        }
        submitLabel={t("admin.meeting.submit")}
      >
        <Field label={t("admin.meeting.titleLabel")}>
          <input name="title" required defaultValue={t("admin.meeting.defaultTitle")} className={fieldClass} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("admin.meeting.when")}>
            <input
              name="scheduledAt"
              type="datetime-local"
              required
              min={toLocalInput(now)}
              defaultValue={toLocalInput(Math.ceil((now + HOUR) / HOUR) * HOUR)}
              className={fieldClass}
            />
          </Field>
          <Field label={t("admin.meeting.where")}>
            <input name="location" required placeholder={t("admin.meeting.wherePlaceholder")} className={fieldClass} />
          </Field>
        </div>
        <Field label={t("admin.meeting.agenda")} hint={t("admin.meeting.agendaHint")}>
          <textarea
            name="agenda"
            rows={5}
            defaultValue={
              staleActive.length
                ? `${t("admin.meeting.agendaHeader")}\n${staleActive
                    .map(
                      (row) =>
                        `- #${row.referenceCode} • ${labels.requestTypes[row.requestType]} • ${labels.departments[row.department]}`,
                    )
                    .join("\n")}`
                : ""
            }
            className={`${fieldClass} resize-y leading-6`}
          />
        </Field>
        <ItemList
          heading={t("admin.meeting.list")}
          items={meetings}
          onDelete={(m) => remove(`/api/admin/meetings/${m.id}`, t("admin.toast.meetingDeleted"))}
          render={(m) => (
            <>
              <p className="truncate font-bold text-[#0f172a]">{m.title}</p>
              <p className="text-[11px] text-[#64748b]">
                {fmt.dateTime(m.scheduledAt, MEETING_DATE)} • {m.location}
              </p>
            </>
          )}
        />
      </ActionDialog>

      <LiveChatModal isOpen={Boolean(chatTicket)} onClose={() => setChatTicket(null)} ticketId={chatTicket?.id ?? null} referenceCode={chatTicket?.referenceCode} participantName={chatTicket?.user?.fullName || "الطالب"} currentRole="ADMIN" />

      {toast && (
        <div
          role="status"
          className="fixed bottom-6 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2.5 rounded-2xl bg-[#0f172a] px-5 py-3 text-sm font-semibold text-white shadow-2xl"
        >
          <span className="flex size-5 items-center justify-center rounded-full bg-emerald-500/20">
            <Icon name="d9424" className="size-3.5" />
          </span>
          {toast}
        </div>
      )}
    </div>
  );
}




