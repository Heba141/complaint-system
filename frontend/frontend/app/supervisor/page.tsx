"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { orgApi, type AppNotification, type ForwardingRecord, type Supervisor } from "@/lib/orgApi";

const STATUS_BADGE: Record<string, string> = {
  PENDING_ACCEPTANCE: "bg-amber-100 text-amber-800 border-amber-200",
  ACCEPTED: "bg-blue-100 text-blue-800 border-blue-200",
  REJECTED: "bg-slate-100 text-slate-700 border-slate-200",
  RESOLVED: "bg-emerald-100 text-emerald-800 border-emerald-200",
  OVERDUE: "bg-rose-100 text-rose-800 border-rose-200",
};

const STATUS_LABEL: Record<string, string> = {
  PENDING_ACCEPTANCE: "بانتظار القبول",
  ACCEPTED: "قيد المعالجة",
  REJECTED: "مرفوض",
  RESOLVED: "تم الحل",
  OVERDUE: "متجاوز للمهلة",
};

function formatDuration(start?: string | null, end?: string | null) {
  if (!start || !end) return null;
  const mins = Math.max(1, Math.round((new Date(end).getTime() - new Date(start).getTime()) / 60000));
  if (mins < 60) return `${mins} دقيقة`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem ? `${hrs} ساعة و ${rem} دقيقة` : `${hrs} ساعة`;
}

function formatCountdown(deadlineAt?: string | null, nowMs?: number) {
  if (!deadlineAt || !nowMs) return null;
  const diffSec = Math.floor((new Date(deadlineAt).getTime() - nowMs) / 1000);
  const isLate = diffSec < 0;
  const abs = Math.abs(diffSec);
  const h = String(Math.floor(abs / 3600)).padStart(2, "0");
  const m = String(Math.floor((abs % 3600) / 60)).padStart(2, "0");
  const s = String(abs % 60).padStart(2, "0");
  return { text: `${isLate ? "-" : ""}${h}:${m}:${s}`, isLate };
}

export default function SupervisorPage() {
  
  const [profileOpen, setProfileOpen] = useState(false);
const router = useRouter();
  const [forwards, setForwards] = useState<ForwardingRecord[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [supervisors, setSupervisors] = useState<Supervisor[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [showNotifs, setShowNotifs] = useState(false);
  const [tab, setTab] = useState<string>("ALL");
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const [rejectId, setRejectId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [resolveId, setResolveId] = useState<number | null>(null);
  const [resolveNote, setResolveNote] = useState("");
  const [forwardReqId, setForwardReqId] = useState<number | null>(null);
  const [toSupervisorId, setToSupervisorId] = useState("");
  const [durationMinutes, setDurationMinutes] = useState("1440");
  const [forwardNote, setForwardNote] = useState("");

  // Time objection state
  const [extId, setExtId] = useState<number | null>(null);
  const [extMinutes, setExtMinutes] = useState("180");
  const [extReason, setExtReason] = useState("");

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  };

  const load = useCallback(async () => {
    try {
      const [fwd, notifs, sups] = await Promise.all([
        orgApi.getMyForwards(),
        orgApi.getNotifications(),
        orgApi.getSupervisors(),
      ]);
      setForwards(fwd);
      setNotifications(notifs);
      setSupervisors(sups);
      setError("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const token = sessionStorage.getItem("token");
    if (!token) {
      router.replace("/login");
      return;
    }
    load();
    const timer = setInterval(load, 30000);
    const clock = setInterval(() => setNowMs(Date.now()), 1000);
    return () => {
      clearInterval(timer);
      clearInterval(clock);
    };
  }, [load, router]);

  const unreadCount = notifications.filter((n) => !n.isRead).length;
  const counts = {
    ALL: forwards.length,
    PENDING_ACCEPTANCE: forwards.filter((f) => f.status === "PENDING_ACCEPTANCE").length,
    ACCEPTED: forwards.filter((f) => f.status === "ACCEPTED").length,
    RESOLVED: forwards.filter((f) => f.status === "RESOLVED").length,
    REJECTED: forwards.filter((f) => f.status === "REJECTED").length,
    OVERDUE: forwards.filter((f) => f.status === "OVERDUE").length,
  };
  const visible = tab === "ALL" ? forwards : forwards.filter((f) => f.status === tab);

  async function handleAccept(id: number) {
    try {
      await orgApi.acceptForward(id);
      notify("تم قبول التحويل بنجاح");
      await load();
    } catch (err) {
      notify((err as Error).message);
    }
  }

  async function handleReject() {
    if (!rejectId) return;
    try {
      await orgApi.rejectForward(rejectId, rejectReason);
      setRejectId(null);
      setRejectReason("");
      notify("تم رفض التحويل وتوثيق السبب");
      await load();
    } catch (err) {
      notify((err as Error).message);
    }
  }

  async function handleResolve() {
    if (!resolveId) return;
    try {
      await orgApi.resolveForward(resolveId, resolveNote);
      setResolveId(null);
      setResolveNote("");
      notify("تم حل الطلب وتوثيقه بنجاح");
      await load();
    } catch (err) {
      notify((err as Error).message);
    }
  }

  async function handleForward() {
    if (!forwardReqId || !toSupervisorId) return;
    try {
      await orgApi.forwardRequest(forwardReqId, {
        toSupervisorId: Number(toSupervisorId),
        durationMinutes: Number(durationMinutes) || 1440,
        note: forwardNote,
      });
      setForwardReqId(null);
      setToSupervisorId("");
      setForwardNote("");
      notify("تم تحويل الطلب بنجاح");
      await load();
    } catch (err) {
      notify((err as Error).message);
    }
  }

  async function handleRequestExtension() {
    if (!extId) return;
    try {
      await orgApi.requestExtension(extId, {
        requestedDurationMinutes: Number(extMinutes) || 180,
        reason: extReason,
      });
      setExtId(null);
      setExtReason("");
      notify("تم إرسال طلب تعديل الوقت إلى د. خالد");
      await load();
    } catch (err) {
      notify((err as Error).message);
    }
  }

  return (
    <div
      dir="rtl"
      className="min-h-screen"
      style={{ background: "radial-gradient(circle at 10% 0, #edf4ff, #f7f9fd 45%, #f1f5fa)" }}
    >
      <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-white/90 shadow-sm backdrop-blur-lg">
        <div className="mx-auto flex h-20 max-w-[1360px] items-center justify-between px-4 sm:px-8">
          <div className="flex items-center gap-4">
            <div className="flex size-11 items-center justify-center rounded-2xl bg-[#0c3b84] font-bold text-white shadow">
              BAU
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-[#072454]">لوحة المشرف وسجل الإنجاز</h1>
              <p className="text-xs text-[#64748b]">توثيق الطلبات المقبولة والمرفوضة والمحلولة والوقت المستغرق</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="relative">
                <button
                  type="button"
                  onClick={() => setProfileOpen((v) => !v)}
                  className="flex items-center gap-3 rounded-full border border-slate-200/80 bg-white py-1.5 pl-4 pr-1.5 shadow-sm transition hover:bg-slate-50"
                >
                  <div className="relative flex size-10 items-center justify-center rounded-2xl bg-[#0c3b84] text-white">
                    <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.5 20.1a7.5 7.5 0 0 1 15 0" />
                    </svg>
                    <span className="absolute -bottom-0.5 -left-0.5 size-3 rounded-full border-2 border-white bg-emerald-500" />
                  </div>
                  <div className="text-right leading-tight">
                    <p className="text-sm font-bold text-slate-900">
                      {typeof window !== "undefined"
                        ? (JSON.parse(sessionStorage.getItem("user") || "{}")?.fullName || "المشرف")
                        : "المشرف"}
                    </p>
                    <p className="text-[11px] font-medium text-slate-500">
                      {typeof window !== "undefined"
                        ? (JSON.parse(sessionStorage.getItem("user") || "{}")?.positionTitle || "مشرف")
                        : "مشرف"}
                    </p>
                  </div>
                  <svg className="size-3 text-slate-400" viewBox="0 0 20 20" fill="currentColor">
                    <path d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.168l3.71-3.938a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06Z" />
                  </svg>
                </button>

                {profileOpen && (
                  <div className="absolute left-0 z-50 mt-2 w-44 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-lg">
                    <button
                      type="button"
                      onClick={() => {
                        sessionStorage.removeItem("token");
                        sessionStorage.removeItem("user");
                        window.location.href = "/login";
                      }}
                      className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50"
                    >
                      <span>تسجيل الخروج</span>
                    </button>
                  </div>
                )}
              </div>
        </div>
          </div>
      </header>

      <main className="mx-auto max-w-[1360px] space-y-6 px-4 py-8 sm:px-8">

        <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {[
                { key: "ALL", label: "الكل" },
                { key: "PENDING_ACCEPTANCE", label: "بانتظار القبول" },
                { key: "ACCEPTED", label: "مقبول" },
                { key: "RESOLVED", label: "تم الحل" },
                { key: "REJECTED", label: "مرفوض" },
                { key: "OVERDUE", label: "متجاوز للمهلة" },
              ].map((tItem) => (
                <button
                  key={tItem.key}
                  type="button"
                  onClick={() => setTab(tItem.key)}
                  className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
                    tab === tItem.key
                      ? "bg-[#0c3b84] text-white"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {tItem.label} ({counts[tItem.key as keyof typeof counts]})
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={load}
              className="rounded-2xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              تحديث
            </button>
          </div>

          {loading ? (
            <p className="py-12 text-center text-sm text-slate-400">جاري التحميل...</p>
          ) : visible.length === 0 ? (
            <p className="py-12 text-center text-sm text-slate-400">لا توجد سجلات في هذا القسم</p>
          ) : (
            <div className="space-y-4">
              {visible.map((f) => {
                const timeTaken = formatDuration(f.acceptedAt || f.forwardedAt, f.resolvedAt);
                const countdown =
                  f.status === "ACCEPTED" || f.status === "OVERDUE"
                    ? formatCountdown(f.deadlineAt, nowMs)
                    : null;
                return (
                  <div
                    key={f.id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/80 bg-slate-50/50 p-5 md:flex-row md:items-center"
                  >
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-[#0c3b84]">
                          #{f.request?.referenceCode ?? f.requestId}
                        </span>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                            STATUS_BADGE[f.status] ?? "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {STATUS_LABEL[f.status] ?? f.status}
                        </span>
                        {countdown && (
                          <span
                            className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-bold ${
                              countdown.isLate
                                ? "border-rose-200 bg-rose-100 text-rose-800"
                                : "border-blue-200 bg-blue-50 text-[#0c3b84]"
                            }`}
                          >
                            ⏱ {countdown.text}
                          </span>
                        )}
                        {f.timeObjectionStatus === "PENDING" && (
                          <span className="rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                            طلب تمديد ({f.requestedDurationMinutes} د) بانتظار د. خالد
                          </span>
                        )}
                        {f.timeObjectionStatus === "APPROVED" && (
                          <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                            تمت الموافقة على التمديد
                          </span>
                        )}
                        {f.timeObjectionStatus === "REJECTED" && (
                          <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700">
                            رُفض طلب التمديد
                          </span>
                        )}
                        {timeTaken && (
                          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-bold text-emerald-700">
                            الوقت المستغرق: {timeTaken}
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-semibold text-slate-900">{f.request?.details}</p>
                      <p className="text-xs text-slate-500">
                        من: {f.fromSupervisor?.fullName ?? "-"} • إلى: {f.toSupervisor?.fullName ?? "-"}
                        {f.durationMinutes ? ` • المهلة: ${f.durationMinutes} دقيقة` : ""}
                        {f.note ? ` • ملاحظة: ${f.note}` : ""}
                      </p>
                      {f.rejectionReason && (
                        <p className="text-xs font-semibold text-rose-700">
                          سبب الرفض: {f.rejectionReason}
                        </p>
                      )}
                      {f.resolutionNote && (
                        <p className="text-xs font-semibold text-emerald-700">
                          ملاحظة الحل: {f.resolutionNote}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {f.status === "PENDING_ACCEPTANCE" && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleAccept(f.id)}
                            className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-500"
                          >
                            قبول
                          </button>
                          <button
                            type="button"
                            onClick={() => setRejectId(f.id)}
                            className="rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-rose-500"
                          >
                            رفض
                          </button>
                        </>
                      )}
                      {(f.status === "ACCEPTED" || f.status === "OVERDUE") && (
                        <>
                                                    <Link
                            href={`/supervisor/requests/${f.requestId}`}
                            className="rounded-xl bg-[#0c3b84] px-3.5 py-2 text-xs font-bold text-white hover:brightness-110"
                          >
                            إدارة الطلب والمحادثة
                          </Link>
                          <button
                            type="button"
                            onClick={() => setResolveId(f.id)}
                            className="rounded-xl bg-[#0c3b84] px-3.5 py-2 text-xs font-bold text-white hover:brightness-110"
                          >
                            حل وإغلاق
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setExtId(f.id);
                              setExtMinutes(String((f.durationMinutes || 60) * 2));
                            }}
                            className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-bold text-amber-800 hover:bg-amber-100"
                          >
                            اعتراض على الوقت
                          </button>
                          <button
                            type="button"
                            onClick={() => setForwardReqId(f.requestId)}
                            className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
                          >
                            تحويل لمشرف آخر
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {extId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md space-y-4 rounded-3xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">اعتراض على الوقت / طلب تمديد</h3>
            <label className="block space-y-1 text-xs font-bold text-slate-600">
              <span>المدة المناسبة لك (بالدقائق)</span>
              <input
                type="number"
                value={extMinutes}
                onChange={(e) => setExtMinutes(e.target.value)}
                placeholder="مثال: 180 (3 ساعات)"
                className="w-full rounded-xl border border-slate-200 p-3 text-sm font-normal"
              />
            </label>
            <textarea
              value={extReason}
              onChange={(e) => setExtReason(e.target.value)}
              rows={3}
              placeholder="سبب الاعتراض على الوقت..."
              className="w-full rounded-xl border border-slate-200 p-3 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setExtId(null)} className="rounded-xl px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100">
                إلغاء
              </button>
              <button type="button" onClick={handleRequestExtension} className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-bold text-white">
                إرسال الطلب لد. خالد
              </button>
            </div>
          </div>
        </div>
      )}

      {rejectId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md space-y-4 rounded-3xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">رفض التحويل</h3>
            <textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              rows={3}
              placeholder="اكتب سبب الرفض..."
              className="w-full rounded-xl border border-slate-200 p-3 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setRejectId(null)} className="rounded-xl px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100">
                إلغاء
              </button>
              <button type="button" onClick={handleReject} className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white">
                تأكيد الرفض
              </button>
            </div>
          </div>
        </div>
      )}

      {resolveId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md space-y-4 rounded-3xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">حل وإغلاق الطلب</h3>
            <textarea
              value={resolveNote}
              onChange={(e) => setResolveNote(e.target.value)}
              rows={3}
              placeholder="ملاحظة الحل..."
              className="w-full rounded-xl border border-slate-200 p-3 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setResolveId(null)} className="rounded-xl px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100">
                إلغاء
              </button>
              <button type="button" onClick={handleResolve} className="rounded-xl bg-[#0c3b84] px-4 py-2 text-xs font-bold text-white">
                تأكيد الحل
              </button>
            </div>
          </div>
        </div>
      )}

      {forwardReqId !== null && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-md space-y-4 rounded-3xl bg-white p-6 shadow-xl">
            <h3 className="text-lg font-bold text-slate-900">تحويل الطلب</h3>
            <select
              value={toSupervisorId}
              onChange={(e) => setToSupervisorId(e.target.value)}
              className="w-full rounded-xl border border-slate-200 p-3 text-sm"
            >
              <option value="">اختر المشرف...</option>
              {supervisors.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} — {s.positionTitle || s.email}
                </option>
              ))}
            </select>
            <input
              type="number"
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(e.target.value)}
              placeholder="المهلة بالدقائق (مثال: 1440 = يوم)"
              className="w-full rounded-xl border border-slate-200 p-3 text-sm"
            />
            <textarea
              value={forwardNote}
              onChange={(e) => setForwardNote(e.target.value)}
              rows={2}
              placeholder="ملاحظة اختيارية..."
              className="w-full rounded-xl border border-slate-200 p-3 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setForwardReqId(null)} className="rounded-xl px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100">
                إلغاء
              </button>
              <button type="button" onClick={handleForward} className="rounded-xl bg-[#0c3b84] px-4 py-2 text-xs font-bold text-white">
                إرسال التحويل
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-2xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}
