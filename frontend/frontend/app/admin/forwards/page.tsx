"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { orgApi, type ForwardingRecord, type Supervisor } from "@/lib/orgApi";

type SimpleRequest = {
  id: number;
  referenceCode: string;
  details: string;
  status: string;
  user?: { fullName: string };
};

const STATUS_LABEL: Record<string, string> = {
  PENDING_ACCEPTANCE: "بانتظار القبول",
  ACCEPTED: "قيد المعالجة",
  REJECTED: "مرفوض",
  RESOLVED: "تم الحل",
  OVERDUE: "متجاوز للمهلة",
};

const STATUS_BADGE: Record<string, string> = {
  PENDING_ACCEPTANCE: "bg-amber-100 text-amber-800 border-amber-200",
  ACCEPTED: "bg-blue-100 text-blue-800 border-blue-200",
  REJECTED: "bg-slate-100 text-slate-700 border-slate-200",
  RESOLVED: "bg-emerald-100 text-emerald-800 border-emerald-200",
  OVERDUE: "bg-rose-100 text-rose-800 border-rose-200",
};

function formatDuration(start?: string | null, end?: string | null) {
  if (!start || !end) return "—";
  const mins = Math.max(1, Math.round((new Date(end).getTime() - new Date(start).getTime()) / 60000));
  if (mins < 60) return `${mins} دقيقة`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem ? `${hrs} س ${rem} د` : `${hrs} ساعة`;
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

export default function AdminForwardsPage() {
  const [requests, setRequests] = useState<SimpleRequest[]>([]);
  const [supervisors, setSupervisors] = useState<Supervisor[]>([]);
  const [forwards, setForwards] = useState<ForwardingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState("");
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const [requestId, setRequestId] = useState("");
  const [toSupervisorId, setToSupervisorId] = useState("");
  const [durationValue, setDurationValue] = useState("");
  const [durationUnit, setDurationUnit] = useState<"minutes" | "hours" | "days">("hours");
  const [note, setNote] = useState("");

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3500);
  };

  const load = useCallback(async () => {
    try {
      const [reqs, sups, fwds] = await Promise.all([
        api<SimpleRequest[]>("/api/admin/requests"),
        orgApi.getSupervisors(),
        orgApi.getMyForwards(),
      ]);
      setRequests(reqs);
      setSupervisors(sups);
      setForwards(fwds);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    const clock = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(clock);
  }, [load]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!requestId || !toSupervisorId || !durationValue || Number(durationValue) <= 0) {
      notify("يرجى تحديد الطلب والمشرف والمدة المطلوبة لحل المشكلة");
      return;
    }
    const mult = durationUnit === "days" ? 1440 : durationUnit === "hours" ? 60 : 1;
    const computedMinutes = Math.round(Number(durationValue) * mult);
    try {
      await orgApi.forwardRequest(Number(requestId), {
        toSupervisorId: Number(toSupervisorId),
        durationMinutes: computedMinutes,
        note,
      });
      setNote("");
      setRequestId(""); setDurationValue("");
      notify("تم تحويل الطلب للمشرف بنجاح");
      await load();
    } catch (err) {
      notify((err as Error).message);
    }
  }

  async function handleRespondExtension(id: number, approve: boolean) {
    try {
      await orgApi.respondExtension(id, approve);
      notify(approve ? "تمت الموافقة على تمديد الوقت وتحديث العداد" : "تم رفض طلب تمديد الوقت");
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
          <div>
            <h1 className="text-lg font-extrabold text-[#072454]">إدارة التحويلات وسجل المسؤولية</h1>
            <p className="text-xs text-[#64748b]">تحويل الطلبات للمشرفين ومتابعة العدادات وطلبات تعديل الوقت</p>
          </div>
          <Link
            href="/admin"
            className="rounded-2xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-[#0c3b84] hover:bg-slate-50"
          >
            العودة للوحة الإدارة
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-[1360px] space-y-6 px-4 py-8 sm:px-8">
        <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-base font-bold text-slate-900">تحويل طلب إلى مشرف</h2>
          <form onSubmit={handleSend} className="grid gap-3 md:grid-cols-4">
            <select
              value={requestId}
              onChange={(e) => setRequestId(e.target.value)}
              required
              className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm"
            >
              <option value="">اختر الطلب...</option>
              {requests.map((r) => (
                <option key={r.id} value={r.id}>
                  #{r.referenceCode} — {r.details.slice(0, 40)}
                </option>
              ))}
            </select>

            <select
              value={toSupervisorId}
              onChange={(e) => setToSupervisorId(e.target.value)}
              required
              className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm"
            >
              <option value="">اختر المشرف المسؤول...</option>
              {supervisors.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} ({s.positionTitle || s.email})
                </option>
              ))}
            </select>

            <div className="flex gap-2">
              <input
                type="number"
                min={1}
                required
                value={durationValue}
                onChange={(e) => setDurationValue(e.target.value)}
                placeholder="المدة المطلوبة..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm"
              />
              <select
                value={durationUnit}
                onChange={(e) => setDurationUnit(e.target.value as "minutes" | "hours" | "days")}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm font-semibold text-slate-700"
              >
                <option value="minutes">دقيقة</option>
                <option value="hours">ساعة</option>
                <option value="days">يوم</option>
              </select>
            </div>

            <button
              type="submit"
              className="rounded-xl bg-[#0c3b84] px-5 py-3 text-sm font-bold text-white shadow hover:brightness-110"
            >
              إرسال للمشرف
            </button>

            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="ملاحظة للمشرف (اختياري)..."
              className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm md:col-span-4"
            />
          </form>
        </section>

        <section className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">سجل التحويلات والحلول ({forwards.length})</h2>
            <button
              type="button"
              onClick={load}
              className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-50"
            >
              تحديث
            </button>
          </div>

          {loading ? (
            <p className="py-10 text-center text-sm text-slate-400">جاري التحميل...</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-right text-sm">
                <thead className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-600">
                  <tr>
                    <th className="p-3">الطلب</th>
                    <th className="p-3">المشرف المسؤول</th>
                    <th className="p-3">الحالة</th>
                    <th className="p-3">العداد / المهلة</th>
                    <th className="p-3">الوقت المستغرق</th>
                    <th className="p-3">اعتراضات الوقت / الملاحظات</th>
                  </tr>
                </thead>
                <tbody>
                  {forwards.map((f) => {
                    const countdown =
                      f.status === "ACCEPTED" || f.status === "OVERDUE"
                        ? formatCountdown(f.deadlineAt, nowMs)
                        : null;
                    return (
                      <tr key={f.id} className="border-b border-slate-100 hover:bg-slate-50/70">
                        <td className="p-3 font-mono text-xs font-bold text-[#0c3b84]">
                          #{f.request?.referenceCode ?? f.requestId}
                        </td>
                        <td className="p-3">
                          <p className="font-bold text-slate-900">{f.toSupervisor?.fullName ?? "-"}</p>
                          <p className="text-xs text-slate-500">{f.toSupervisor?.positionTitle ?? ""}</p>
                        </td>
                        <td className="p-3">
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-bold ${
                              STATUS_BADGE[f.status] ?? "bg-slate-100 text-slate-700"
                            }`}
                          >
                            {STATUS_LABEL[f.status] ?? f.status}
                          </span>
                        </td>
                        <td className="p-3 text-xs">
                          {countdown ? (
                            <span
                              className={`rounded-full border px-2.5 py-0.5 font-mono font-bold ${
                                countdown.isLate
                                  ? "border-rose-200 bg-rose-100 text-rose-800"
                                  : "border-blue-200 bg-blue-50 text-[#0c3b84]"
                              }`}
                            >
                              ⏱ {countdown.text}
                            </span>
                          ) : (
                            <span className="text-slate-500">{f.durationMinutes} دقيقة</span>
                          )}
                        </td>
                        <td className="p-3 text-xs font-bold text-emerald-700">
                          {formatDuration(f.acceptedAt || f.forwardedAt, f.resolvedAt)}
                        </td>
                        <td className="p-3 text-xs text-slate-700">
                          {f.timeObjectionStatus === "PENDING" ? (
                            <div className="space-y-1.5 rounded-xl border border-amber-200 bg-amber-50 p-2">
                              <p className="font-bold text-amber-900">
                                طلب تمديد إلى {f.requestedDurationMinutes} دقيقة
                              </p>
                              {f.timeObjectionReason && (
                                <p className="text-amber-800">{f.timeObjectionReason}</p>
                              )}
                              <div className="flex gap-2 pt-1">
                                <button
                                  type="button"
                                  onClick={() => handleRespondExtension(f.id, true)}
                                  className="rounded-lg bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-500"
                                >
                                  موافقة على التمديد
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleRespondExtension(f.id, false)}
                                  className="rounded-lg bg-rose-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-rose-500"
                                >
                                  رفض التمديد
                                </button>
                              </div>
                            </div>
                          ) : (
                            f.resolutionNote || f.rejectionReason || f.note || "—"
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {forwards.length === 0 && (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-sm text-slate-400">
                        لا توجد تحويلات مسجلة بعد
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>

      {toast && (
        <div className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-2xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
}
