"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  API_URL,
  DEPARTMENTS,
  PRIORITIES,
  REQUEST_TYPES,
  ROLES,
  STATUSES,
  api,
  timeAgo,
  useSession,
  type Announcement,
  type Meeting,
  type Policy,
  type Ticket,
} from "@/lib/api";
import { Badge, ErrorBox, Icon, STATUS_STYLE, UserMenu } from "@/components/ui";

const PAGE_SIZE = 8;
const REFRESH_MS = 30_000;
const HOUR = 60 * 60 * 1000;
const OVERDUE_MS = 48 * HOUR;

const cardClass =
  "rounded-[28px] border border-slate-200/80 bg-white/95 shadow-[0_10px_30px_-8px_rgba(12,59,132,0.07),0_4px_12px_-4px_rgba(0,0,0,0.03)] backdrop-blur-md";
const controlClass =
  "h-[42px] w-full rounded-[21.6px] border border-[#e2e8f0] bg-[#f8fafc] px-4 text-sm font-medium text-[#334155] outline-none transition focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-100";

const DEPT_STYLE: Record<string, { badge: string; dot: string; bar: string; label: string }> = {
  ACADEMIC_SECTION: {
    badge: "border-blue-200/60 bg-[#eff6ff] text-[#1e40af]",
    dot: "bg-[#0c3b84]",
    bar: "from-[#0c3b84] to-[#3b82f6]",
    label: "القسم الأكاديمي والخطط",
  },
  FINANCIAL_SECTION: {
    badge: "border-amber-200/60 bg-[#fffbeb] text-[#b45309]",
    dot: "bg-[#f59e0b]",
    bar: "from-[#fbbf24] to-[#f59e0b]",
    label: "القسم المالي والمستحقات",
  },
  REGISTRATION_STUDENT_AFFAIRS: {
    badge: "border-violet-200/60 bg-violet-50 text-violet-700",
    dot: "bg-[#10b981]",
    bar: "from-[#34d399] to-[#10b981]",
    label: "التسجيل وشؤون الطلاب",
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
const VIEWS: { key: string; label: string; alert?: boolean; match: (t: Ticket, now: number) => boolean }[] = [
  { key: "ALL", label: "الكل", match: () => true },
  { key: "URGENT", label: "عاجلة", alert: true, match: (t) => t.status !== "CLOSED" && t.priority === "URGENT" },
  { key: "ACTIVE", label: "قيد المعالجة", match: isActive },
  { key: "OVERDUE", label: "متأخرة +48 ساعة", alert: true, match: isOverdue },
  { key: "DECISION_MADE", label: "بانتظار الإغلاق", match: (t) => t.status === "DECISION_MADE" },
  { key: "CLOSED", label: "مغلقة", match: (t) => t.status === "CLOSED" },
];

const DEFAULT_FILTERS = { view: "ALL", search: "", department: "", type: "", priority: "", sort: "newest" };
type Filters = typeof DEFAULT_FILTERS;

const fieldClass =
  "w-full rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] px-3.5 py-2.5 text-sm text-[#334155] outline-none transition focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-100";

const formatMeetingDate = (iso: string) =>
  new Date(iso).toLocaleString("ar-JO-u-nu-latn", { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" });

/** Value for <input type="datetime-local"> in the browser's timezone */
const toLocalInput = (ms: number) => new Date(ms - new Date(ms).getTimezoneOffset() * 60_000).toISOString().slice(0, 16);

function formatDuration(ms: number) {
  const hours = ms / HOUR;
  return hours < 24 ? `${Math.max(1, Math.round(hours))} ساعة` : `${(hours / 24).toFixed(1)} يوم`;
}

function pageList(page: number, total: number): (number | "…")[] {
  const pages = [...new Set([1, 2, 3, page - 1, page, page + 1, total])]
    .filter((p) => p >= 1 && p <= total)
    .sort((a, b) => a - b);
  return pages.flatMap((p, i) => (i > 0 && p - pages[i - 1] > 1 ? (["…", p] as const) : [p]));
}

function exportCsv(rows: Ticket[]) {
  const header = ["رقم التذكرة", "مقدم الطلب", "النوع", "القسم", "الأولوية", "الحالة", "تاريخ التقديم", "التفاصيل"];
  const lines = rows.map((t) => [
    t.referenceCode,
    t.user?.fullName,
    REQUEST_TYPES[t.requestType],
    DEPARTMENTS[t.department],
    PRIORITIES[t.priority],
    STATUSES[t.status],
    new Date(t.createdAt).toLocaleString("en-GB"),
    t.details,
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
  const size = small ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs";
  if (ticket.requestType === "DEVELOPMENT_SUGGESTION") {
    return (
      <span className={`inline-flex items-center gap-1 rounded-2xl border border-emerald-200/60 bg-[#ecfdf5] font-bold whitespace-nowrap text-[#047857] ${size}`}>
        <Icon name="b156b" className="size-3" />
        اقتراح تطويري
      </span>
    );
  }
  return (
    <span className={`inline-block rounded-2xl border font-bold whitespace-nowrap ${size} ${DEPT_STYLE[ticket.department]?.badge ?? ""}`}>
      {DEPARTMENTS[ticket.department] ?? ticket.department}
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
                <h2 className="text-xl font-bold text-[#0f172a]">{REQUEST_TYPES[ticket.requestType] ?? ticket.requestType}</h2>
                <p className="text-xs text-[#64748b]">
                  <b className="text-[#334155]">{ticket.user?.fullName}</b> • {ticket.user?.faculty} • {timeAgo(ticket.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={close}
                aria-label="إغلاق"
                className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#f1f5f9] text-sm font-bold text-[#475569] hover:bg-slate-200"
              >
                ✕
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-5 overflow-y-auto px-7 py-5">
            <section className="flex flex-col gap-2">
              <h3 className="text-xs font-bold text-[#94a3b8]">تفاصيل الطلب</h3>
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
              <legend className="pb-2 text-xs font-bold text-[#94a3b8]">مرحلة الطلب</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {Object.entries(STATUSES).map(([value, label], i) => (
                  <label
                    key={value}
                    className={`${chipClass} has-checked:border-[#0c3b84] has-checked:bg-[#0c3b84] has-checked:text-white has-checked:shadow-md`}
                  >
                    <input type="radio" name="status" value={value} defaultChecked={ticket.status === value} className="sr-only" />
                    <span className="font-poppins text-[11px] opacity-60">{i + 1}</span>
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>

            <fieldset className="flex flex-col gap-2">
              <legend className="pb-2 text-xs font-bold text-[#94a3b8]">الأولوية</legend>
              <div className="grid grid-cols-3 gap-2">
                {Object.entries(PRIORITIES).map(([value, label]) => (
                  <label key={value} className={`${chipClass} ${PRIORITY_STYLE[value].chip}`}>
                    <input type="radio" name="priority" value={value} defaultChecked={ticket.priority === value} className="sr-only" />
                    <span className={`size-2 rounded-full ${PRIORITY_STYLE[value].dot}`} />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>

            <label className="flex flex-col gap-2">
              <span className="text-xs font-bold text-[#94a3b8]">ملاحظة التدقيق الرسمية (اختياري)</span>
              <textarea
                name="note"
                rows={3}
                placeholder="مثال: تم التواصل مع القسم المختص وسيتم الرد خلال يومي عمل..."
                className="resize-none rounded-2xl border border-[#e2e8f0] bg-[#f8fafc] p-3.5 text-sm text-[#334155] outline-none focus:border-blue-400 focus:bg-white focus:ring-4 focus:ring-blue-100"
              />
              <span className="text-[11px] text-[#94a3b8]">تظهر للطالب في صفحة تتبع الطلب ضمن المرحلة الحالية.</span>
            </label>

            <ErrorBox message={error} />
          </div>

          <div className="flex items-center justify-between gap-3 border-t border-[#f1f5f9] bg-slate-50/60 px-7 py-4">
            <Link
              href={`/track?ref=${ticket.referenceCode}`}
              target="_blank"
              className="text-xs font-semibold text-[#0284c7] hover:underline"
            >
              معاينة صفحة الطالب ↗
            </Link>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={close}
                className="rounded-[21.6px] border border-[#e2e8f0] bg-white px-5 py-2.5 text-sm font-semibold text-[#334155] hover:bg-slate-50"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-[21.6px] bg-linear-to-r from-[#0c3b84] to-[#1a56b8] px-6 py-2.5 text-sm font-bold text-white shadow-[0_8px_24px_-4px_rgba(12,59,132,0.28)] hover:brightness-110 disabled:opacity-70"
              >
                {saving ? "جارٍ الحفظ..." : "اعتماد القرار"}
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
              aria-label="إغلاق"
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
              إلغاء
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-[21.6px] bg-linear-to-r from-[#0c3b84] to-[#1a56b8] px-6 py-2.5 text-sm font-bold text-white shadow-[0_8px_24px_-4px_rgba(12,59,132,0.28)] hover:brightness-110 disabled:opacity-70"
            >
              {saving ? "جارٍ الحفظ..." : submitLabel}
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
              {deleting === item.id ? "..." : "حذف"}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function AdminPage() {
  const session = useSession("SYSADMIN");
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [syncedAt, setSyncedAt] = useState<Date | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<Ticket | null>(null);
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
      showToast((err as Error).message);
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
  const hijri = today.toLocaleDateString("ar-SA-u-ca-islamic-umalqura-nu-latn", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const gregorian = today.toLocaleDateString("ar-JO-u-nu-latn", { day: "numeric", month: "long", year: "numeric" });
  const syncTime = syncedAt?.toLocaleTimeString("ar-JO-u-nu-latn", { hour: "numeric", minute: "2-digit" });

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
                  <span className="text-lg leading-7 font-extrabold tracking-tight text-[#072454]">جامعة البلقاء التطبيقية</span>
                  <span className="rounded-full border border-amber-200/60 bg-[#fffbeb] px-2 py-0.5 font-poppins text-[11px] font-semibold tracking-wide text-[#c59a3f]">
                    BAU
                  </span>
                </span>
                <span className="block text-xs font-medium text-[#58677c]">بوابة الخدمات والرقابة الإدارية الموحدة</span>
              </span>
            </Link>
            <nav className="hidden items-center gap-1 rounded-[21.6px] border border-slate-200/60 bg-slate-100/90 p-1.5 text-sm whitespace-nowrap xl:flex">
              <span aria-current="page" className="rounded-2xl bg-[#0c3b84] px-4 py-2 font-bold text-white shadow-sm">
                نظرة عامة والداشبورد
              </span>
              <a href="#queue" className="rounded-2xl px-4 py-2 font-medium text-[#475569] transition hover:bg-white">
                إدارة الطلبات والشكاوى
              </a>
              <Link href="/analytics" className="rounded-2xl px-4 py-2 font-medium text-[#475569] transition hover:bg-white">
                التقارير والإحصائيات
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              title={urgentCount ? `${urgentCount} تذاكر عاجلة مفتوحة` : "لا توجد تذاكر عاجلة"}
              aria-label="عرض التذاكر العاجلة"
              onClick={() => openView("URGENT")}
              className="relative flex size-11 items-center justify-center rounded-[21.6px] border border-slate-200/80 bg-white shadow-sm transition hover:bg-slate-50"
            >
              <Icon name="7350f" className="h-[18.3px] w-[14.7px]" />
              {urgentCount > 0 && (
                <span className="absolute -top-1.5 -left-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-[#e11d48] px-1.5 font-poppins text-[11px] font-bold text-white shadow-[0_0_0_2px_white]">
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
                الرئيسية
              </span>
              <span className="text-[#cbd5e1]">/</span>
              <span className="text-[#0c3b84]">لوحة التحكم الإدارية للمشرف العام</span>
            </nav>
            <h1 className="text-2xl leading-9 font-extrabold tracking-tight text-[#0f172a] sm:text-[28px]">
              مرحباً {session.fullName}
            </h1>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <span className="flex items-center gap-1.5 font-medium text-[#64748b]">
                <Icon name="15d27" className="h-[15px] w-[13.5px]" />
                {syncedAt ? `${hijri} | الموافق ${gregorian} م` : "..."}
              </span>
              <span className="flex items-center gap-2 rounded-full border border-emerald-200/60 bg-[#ecfdf5] px-3 py-0.5 text-xs font-bold text-[#047857]">
                <span className="relative flex size-2">
                  <span className="absolute inset-0 animate-ping rounded-full bg-[#34d399] opacity-75" />
                  <span className="size-2 rounded-full bg-[#10b981]" />
                </span>
                مزامنة تلقائية • آخر تحديث {syncTime ?? "..."}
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
              {refreshing ? "جارٍ التحديث..." : "تحديث البيانات"}
            </button>
            <button
              type="button"
              onClick={() => exportCsv(filtered)}
              disabled={!filtered.length}
              className="flex items-center gap-2.5 rounded-[21.6px] bg-linear-to-r from-[#0c3b84] via-[#0c3b84] to-[#1a56b8] px-5 py-2.5 text-sm font-bold text-white shadow-[0_8px_24px_-4px_rgba(12,59,132,0.28)] transition hover:brightness-110 disabled:opacity-60"
            >
              <Icon name="08b6a" className="size-[12.7px]" />
              تصدير تقرير <span className="font-poppins text-xs opacity-90">(Excel)</span>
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
            title="إجمالي الطلبات الواردة"
            subtitle="Total Inbound"
            value={tickets.length}
            unit="طلباً مسجلاً"
          >
            <span className="flex items-center gap-1 rounded-full border border-emerald-200/40 bg-emerald-50/80 px-2.5 py-1 text-xs font-bold text-[#059669]">
              <Icon name="d026c" className="h-[7.5px] w-[12.5px]" />
              <bdi className="font-poppins">+{thisWeek}</bdi> هذا الأسبوع
            </span>
            <span className="text-[11px] font-medium text-[#94a3b8]">كافة الكليات</span>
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
                تذاكر عاجلة / تتطلب إجراء
                {urgentCount > 0 && <span className="size-2.5 animate-pulse rounded-full bg-[#e11d48]" />}
              </span>
            }
            subtitle="Critical SLA Alert"
            value={urgentCount}
            unit="تذكرة حرجة"
          >
            {urgentCount ? (
              <>
                <span className="flex items-center gap-1.5 text-xs font-bold text-[#be123c]">
                  <Icon name="74dbf" className="size-[13.3px]" />
                  الاستجابة خلال 24 ساعة
                </span>
                <span className="rounded-full bg-rose-200/70 px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap text-[#be123c]">
                  أولوية عليا
                </span>
              </>
            ) : (
              <span className="text-xs font-bold text-[#059669]">لا توجد تذاكر حرجة حالياً</span>
            )}
          </KpiCard>
          <KpiCard
            active={filters.view === "ACTIVE"}
            onClick={() => openView("ACTIVE")}
            icon="1f957"
            iconBg="bg-[#eef2ff]"
            iconSize="h-[22.75px] w-[20.6px]"
            title="قيد المراجعة والتدقيق"
            subtitle="Under Assessment"
            value={active.length}
            unit="تذكرة نشطة"
          >
            <span className="flex items-center gap-1.5 text-xs font-semibold text-[#475569]">
              <Icon name="23b81" className="h-[13.3px] w-[10.7px]" />
              في <b className="font-poppins">{activeDepartments}</b> أقسام
            </span>
            <span className="rounded-full bg-[#f1f5f9] px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap text-[#64748b]">
              متوسط الانتظار {active.length ? formatDuration(avgWait) : "—"}
            </span>
          </KpiCard>
          <KpiCard
            active={filters.view === "CLOSED"}
            onClick={() => openView("CLOSED")}
            icon="d9424"
            iconBg="bg-[#ecfdf5]"
            iconSize="size-[21.7px]"
            title="تم إغلاقها والحل بنجاح"
            subtitle="Successfully Resolved"
            value={closedCount}
            unit="حالة مغلقة"
          >
            <span className="flex items-center gap-1.5 rounded-full border border-emerald-200/40 bg-[#ecfdf5] px-3 py-1 text-xs font-bold text-[#047857]">
              <Icon name="986ef" className="size-[13.3px]" />
              نسبة الإنجاز <bdi className="font-poppins">{completion}%</bdi>
            </span>
          </KpiCard>
        </section>

        <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
          <section id="queue" className={`${cardClass} flex min-w-0 scroll-mt-28 flex-col gap-5 p-5 sm:p-7`}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="size-3.5 rounded-full bg-[#0c3b84] shadow-[0_0_0_4px_rgba(12,59,132,0.15)]" />
                <div>
                  <h2 className="text-xl leading-7 font-bold text-[#0f172a]">إدارة وتدقيق الطلبات</h2>
                  <p className="text-xs text-[#94a3b8]">اضغط على أي طلب لمراجعته واتخاذ القرار</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                {hasFilters && (
                  <button
                    type="button"
                    onClick={() => openView("ALL")}
                    className="rounded-full px-3 py-1.5 text-xs font-bold text-[#0284c7] transition hover:bg-sky-50"
                  >
                    مسح الفلاتر ✕
                  </button>
                )}
                <span className="rounded-full border border-slate-200/60 bg-[#f1f5f9] px-4 py-1.5 text-xs font-semibold text-[#475569]">
                  <b className="font-poppins">{filtered.length}</b> من <b className="font-poppins">{tickets.length}</b> طلب
                </span>
              </div>
            </div>

            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [scrollbar-width:none]" role="tablist" aria-label="تصنيف الطلبات">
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
                    {v.label}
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
                <Icon name="80415" className="pointer-events-none absolute top-1/2 right-3.5 size-[15px] -translate-y-1/2" />
                <input
                  type="search"
                  value={filters.search}
                  onChange={(e) => updateFilters({ search: e.target.value })}
                  placeholder="ابحث بالاسم، رقم التذكرة أو كلمة..."
                  aria-label="بحث في الطلبات"
                  className={`${controlClass} ps-10 placeholder:text-[#94a3b8]`}
                />
              </label>
              <select
                value={filters.department}
                onChange={(e) => updateFilters({ department: e.target.value })}
                aria-label="القسم"
                className={`${controlClass} lg:col-span-3 2xl:col-span-2`}
              >
                <option value="">كل الأقسام</option>
                {Object.entries(DEPARTMENTS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              <select
                value={filters.type}
                onChange={(e) => updateFilters({ type: e.target.value })}
                aria-label="التصنيف"
                className={`${controlClass} lg:col-span-3 2xl:col-span-2`}
              >
                <option value="">كل التصنيفات</option>
                {Object.entries(REQUEST_TYPES).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              <select
                value={filters.priority}
                onChange={(e) => updateFilters({ priority: e.target.value })}
                aria-label="الأولوية"
                className={`${controlClass} lg:col-span-3 2xl:col-span-2`}
              >
                <option value="">كل الأولويات</option>
                {Object.entries(PRIORITIES).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
              <select
                value={filters.sort}
                onChange={(e) => updateFilters({ sort: e.target.value })}
                aria-label="الترتيب"
                className={`${controlClass} lg:col-span-3 2xl:col-span-2`}
              >
                <option value="newest">الأحدث أولاً</option>
                <option value="oldest">الأقدم أولاً</option>
                <option value="priority">حسب الأولوية</option>
              </select>
            </div>

            <div className="relative overflow-x-auto rounded-[21.6px] border border-[#f1f5f9] bg-white">
              <table className="w-full min-w-[760px] table-fixed text-right">
                <thead className="border-b border-slate-200/80 bg-slate-50 text-xs font-bold whitespace-nowrap text-[#64748b]">
                  <tr>
                    <th className="w-[130px] px-4 py-3.5">التذكرة</th>
                    <th className="w-[20%] px-4 py-3.5">مقدم الطلب</th>
                    <th className="px-4 py-3.5">الموضوع</th>
                    <th className="w-[100px] px-4 py-3.5">الأولوية</th>
                    <th className="w-[140px] px-4 py-3.5">الحالة</th>
                    <th className="w-[96px] px-4 py-3.5">
                      <span className="sr-only">الإجراء</span>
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

                  {rows.map((t) => {
                    const urgentOpen = t.priority === "URGENT" && t.status !== "CLOSED";
                    const attachments = t.attachments?.length ?? 0;
                    return (
                      <tr
                        key={t.id}
                        onClick={() => setSelected(t)}
                        className={`group cursor-pointer border-t border-[#f1f5f9] align-middle transition hover:bg-blue-50/40 ${
                          selected?.id === t.id ? "bg-blue-50/60" : ""
                        }`}
                      >
                        <td className="relative px-4 py-4 whitespace-nowrap">
                          {urgentOpen && <span className="absolute inset-y-3 right-0 w-1 rounded-l-full bg-[#e11d48]" />}
                          <bdi className="block font-poppins text-xs font-bold text-[#0c3b84]">#{t.referenceCode}</bdi>
                          <span className="flex items-center gap-1.5 pt-1 text-[11px] text-[#94a3b8]">
                            {timeAgo(t.createdAt)}
                            {isOverdue(t, now) && (
                              <span className="rounded bg-rose-50 px-1.5 text-[10px] font-bold text-rose-600">متأخر</span>
                            )}
                          </span>
                        </td>
                        <td className="px-4 py-4">
                          <p className="truncate text-sm font-bold text-[#0f172a]">{t.user?.fullName}</p>
                          <p className="truncate text-[11px] text-[#64748b]" title={t.user?.faculty ?? ""}>
                            {ROLES[t.user?.role ?? ""] ?? "مستفيد"} • {t.user?.faculty}
                          </p>
                        </td>
                        <td className="px-4 py-4">
                          <p className="truncate text-sm font-semibold text-[#1e293b]" title={t.details}>
                            {t.details}
                          </p>
                          <div className="flex items-center gap-2 overflow-hidden pt-1.5 text-[11px] text-[#94a3b8]">
                            <DeptBadge ticket={t} small />
                            {attachments > 0 && <span className="whitespace-nowrap">مرفقات: {attachments}</span>}
                          </div>
                        </td>
                        <td className="px-4 py-4">
                          <Badge className={PRIORITY_STYLE[t.priority]?.badge ?? ""} dot={PRIORITY_STYLE[t.priority]?.dot}>
                            {PRIORITIES[t.priority] ?? t.priority}
                          </Badge>
                        </td>
                        <td className="px-4 py-4">
                          <Badge className={STATUS_STYLE[t.status]?.badge ?? ""} dot={STATUS_STYLE[t.status]?.dot}>
                            {STATUSES[t.status] ?? t.status}
                          </Badge>
                        </td>
                        <td className="px-4 py-4 text-left">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelected(t);
                            }}
                            className={`rounded-2xl px-3.5 py-1.5 text-xs font-bold whitespace-nowrap transition ${
                              t.status === "CLOSED"
                                ? "bg-[#f1f5f9] text-[#1e293b] hover:bg-slate-200"
                                : "bg-[#0c3b84] text-white shadow-sm group-hover:brightness-110"
                            }`}
                          >
                            {t.status === "CLOSED" ? "عرض" : "مراجعة"}
                          </button>
                        </td>
                      </tr>
                    );
                  })}

                  {!loading && rows.length === 0 && (
                    <tr>
                      <td colSpan={6} className="px-4 py-16 text-center">
                        <p className="text-sm font-bold text-[#334155]">
                          {tickets.length ? "لا توجد طلبات مطابقة" : "لا توجد طلبات بعد"}
                        </p>
                        <p className="pt-1 text-xs text-[#94a3b8]">
                          {tickets.length ? "جرّب تغيير الفلاتر أو كلمة البحث" : "ستظهر الطلبات هنا فور تقديمها من الطلبة"}
                        </p>
                        {hasFilters && (
                          <button
                            type="button"
                            onClick={() => openView("ALL")}
                            className="mt-4 rounded-[21.6px] border border-[#e2e8f0] px-4 py-2 text-xs font-bold text-[#0c3b84] hover:bg-slate-50"
                          >
                            مسح الفلاتر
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
                  عرض <bdi className="font-poppins font-bold">{rangeStart}–{rangeEnd}</bdi> من{" "}
                  <b className="font-poppins">{filtered.length}</b> طلب
                </p>
                <nav className="flex items-center gap-1.5" aria-label="التنقل بين الصفحات">
                  <button
                    type="button"
                    disabled={currentPage === 1}
                    onClick={() => setPage(currentPage - 1)}
                    aria-label="الصفحة السابقة"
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
                    aria-label="الصفحة التالية"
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
                  ضغط العمل على الأقسام
                </h3>
                <span className="font-poppins text-xs font-bold text-[#94a3b8]">{openTickets.length} مفتوح</span>
              </div>
              <p className="text-xs leading-5 text-[#64748b]">توزيع الطلبات المفتوحة. اضغط على قسم لعرض طلباته.</p>
              <div className="flex flex-col gap-1">
                {Object.keys(DEPT_STYLE).map((dept) => {
                  const count = openTickets.filter((t) => t.department === dept).length;
                  const share = openTickets.length ? (count / openTickets.length) * 100 : 0;
                  const level =
                    share > 40
                      ? { label: "ضغط مرتفع", text: "text-[#e11d48]" }
                      : share > 25
                        ? { label: "معتدل", text: "text-[#b45309]" }
                        : { label: "مستقر", text: "text-[#047857]" };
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
                          {DEPT_STYLE[dept].label}
                        </span>
                        <span className="text-xs whitespace-nowrap">
                          <b className="font-poppins text-[#334155]">{count}</b>{" "}
                          <span className={`text-[11px] font-semibold ${level.text}`}>• {level.label}</span>
                        </span>
                      </span>
                      <span className="relative block h-2 w-full overflow-hidden rounded-full bg-[#f1f5f9]">
                        <span
                          style={{ width: `${share}%` }}
                          className={`absolute inset-y-0 right-0 rounded-full bg-linear-to-r transition-all duration-700 ${DEPT_STYLE[dept].bar}`}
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
                الإجراءات السريعة للمدير
              </h3>
              {[
                {
                  title: "إصدار تعميم أو تنبيه عام",
                  text: announcements[0]
                    ? `آخر تعميم ${timeAgo(announcements[0].createdAt)}: ${announcements[0].title}`
                    : "إرسال إشعار فوري لكافة بوابات الطلبة",
                  icon: "6e19a",
                  size: "h-[13.3px] w-[16.7px]",
                  bg: "bg-blue-100/70",
                  onClick: () => setAction("announcement"),
                },
                {
                  title: "تحديث شروط وسياسات الشكاوى",
                  text: policy?.updatedAt ? `آخر تحديث ${timeAgo(policy.updatedAt)}` : "تعديل اللوائح الأكاديمية والاعتراضات",
                  icon: "1ba9f",
                  size: "h-[16.7px] w-[13.3px]",
                  bg: "bg-indigo-100/70",
                  onClick: () => setAction("policy"),
                },
                {
                  title: "جدولة اجتماع لجنة طارئة",
                  text: nextMeeting
                    ? `الاجتماع القادم: ${formatMeetingDate(nextMeeting.scheduledAt)}`
                    : staleActive.length
                      ? `للنظر في ${staleActive.length} طلب مفتوح منذ أكثر من 24 ساعة`
                      : "لا توجد طلبات متأخرة حالياً",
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
                  <Icon name="38201" className="size-3 rotate-180 transition group-hover:-translate-x-1" />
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
            بوابة رعاية شؤون المستفيدين ومتابعة الشكاوى والاقتراحات • نظام جامعة البلقاء التطبيقية
            <b className="font-poppins text-[#334155]">(Al-Balqa Applied University)</b>
          </span>
          <span className="text-[#475569]">الإصدار التنفيذي v4.2.0</span>
        </div>
      </footer>

      <DecisionDialog
        ticket={selected}
        onClose={() => setSelected(null)}
        onSaved={(t) => {
          showToast(`تم تحديث الطلب ${t.referenceCode} بنجاح`);
          load();
        }}
      />

      <ActionDialog
        open={action === "announcement"}
        onClose={() => closeAction("announcement")}
        onSubmit={async (form) => {
          await api("/api/admin/announcements", { method: "POST", json: Object.fromEntries(form) });
          showToast("تم نشر التعميم على بوابات الطلبة");
          load();
        }}
        icon="6e19a"
        iconBg="bg-blue-100/70"
        iconSize="h-[15px] w-[19px]"
        title="إصدار تعميم أو تنبيه عام"
        subtitle="يظهر أعلى صفحتي تقديم الطلب وتتبع الطلب لجميع الطلبة"
        submitLabel="نشر التعميم"
      >
        <Field label="عنوان التعميم">
          <input name="title" required maxLength={120} placeholder="مثال: تمديد فترة تقديم طلبات الاعتراض" className={fieldClass} />
        </Field>
        <Field label="نص التعميم">
          <textarea
            name="body"
            required
            rows={4}
            maxLength={1000}
            placeholder="اكتب تفاصيل التعميم هنا..."
            className={`${fieldClass} resize-none leading-6`}
          />
        </Field>
        <ItemList
          heading="التعميمات المنشورة حالياً"
          items={announcements}
          onDelete={(a) => remove(`/api/admin/announcements/${a.id}`, "تم حذف التعميم")}
          render={(a) => (
            <>
              <p className="truncate font-bold text-[#0f172a]">{a.title}</p>
              <p className="text-[11px] text-[#94a3b8]">
                {a.author} • {timeAgo(a.createdAt)}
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
          showToast("تم تحديث شروط وسياسات الشكاوى");
          load();
        }}
        icon="1ba9f"
        iconBg="bg-indigo-100/70"
        iconSize="h-[19px] w-[15px]"
        title="تحديث شروط وسياسات الشكاوى"
        subtitle="يطّلع عليها الطالب ويوافق عليها قبل إرسال أي طلب"
        submitLabel="حفظ التعديلات"
      >
        <Field
          label="نص الشروط والسياسات"
          hint={policy?.updatedAt ? `آخر تحديث ${timeAgo(policy.updatedAt)}` : "هذا هو النص الافتراضي للنظام"}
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
          showToast("تمت جدولة اجتماع اللجنة");
          load();
        }}
        icon="6953e"
        iconBg="bg-rose-100/70"
        iconSize="h-[15px] w-[22px]"
        title="جدولة اجتماع لجنة طارئة"
        subtitle={
          staleActive.length
            ? `${staleActive.length} طلب مفتوح منذ أكثر من 24 ساعة بانتظار القرار`
            : "للنظر في الشكاوى المفتوحة منذ أكثر من 24 ساعة"
        }
        submitLabel="جدولة الاجتماع"
      >
        <Field label="عنوان الاجتماع">
          <input name="title" required defaultValue="اجتماع لجنة طارئة لمراجعة الشكاوى المتأخرة" className={fieldClass} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="الموعد">
            <input
              name="scheduledAt"
              type="datetime-local"
              required
              min={toLocalInput(now)}
              defaultValue={toLocalInput(Math.ceil((now + HOUR) / HOUR) * HOUR)}
              className={fieldClass}
            />
          </Field>
          <Field label="المكان أو رابط الاجتماع">
            <input name="location" required placeholder="قاعة مجلس العمداء" className={fieldClass} />
          </Field>
        </div>
        <Field label="جدول الأعمال" hint="تمت تعبئته تلقائياً بالطلبات المفتوحة منذ أكثر من 24 ساعة، ويمكنك تعديله.">
          <textarea
            name="agenda"
            rows={5}
            defaultValue={
              staleActive.length
                ? `مراجعة الطلبات المفتوحة منذ أكثر من 24 ساعة:\n${staleActive
                    .map((t) => `- #${t.referenceCode} • ${REQUEST_TYPES[t.requestType]} • ${DEPARTMENTS[t.department]}`)
                    .join("\n")}`
                : ""
            }
            className={`${fieldClass} resize-y leading-6`}
          />
        </Field>
        <ItemList
          heading="الاجتماعات القادمة"
          items={meetings}
          onDelete={(m) => remove(`/api/admin/meetings/${m.id}`, "تم إلغاء الاجتماع")}
          render={(m) => (
            <>
              <p className="truncate font-bold text-[#0f172a]">{m.title}</p>
              <p className="text-[11px] text-[#64748b]">
                {formatMeetingDate(m.scheduledAt)} • {m.location}
              </p>
            </>
          )}
        />
      </ActionDialog>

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
