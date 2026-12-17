"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  orgApi,
  type StageCode,
  type StudentTrackingView,
  type SupervisorChatMessage,
} from "@/lib/orgApi";

const STAGE_ORDER: StageCode[] = [
  "SUBMITTED",
  "FORWARDED",
  "ACCEPTED",
  "UNDER_REVIEW",
  "IN_PROGRESS",
  "WAITING_INFO",
  "RESOLVED",
  "CLOSED",
];

const STAGE_LABEL: Record<StageCode, string> = {
  SUBMITTED: "تم التقديم",
  FORWARDED: "تم التحويل للمشرف",
  ACCEPTED: "تم قبول المسؤولية",
  UNDER_REVIEW: "قيد المراجعة",
  IN_PROGRESS: "قيد التنفيذ",
  WAITING_INFO: "بانتظار معلومات إضافية",
  RESOLVED: "تم الحل",
  CLOSED: "مغلق",
};

function fmtStageDuration(seconds?: number | null) {
  if (seconds == null) return "المرحلة الحالية";
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return `${Math.max(1, mins)} دقيقة`;
  const hrs = Math.floor(mins / 60);
  const rem = mins % 60;
  return rem ? `${hrs} س ${rem} د` : `${hrs} ساعة`;
}

export default function StudentRequestTrackingPage() {
  const params = useParams();
  const requestId = Number(params.id);

  const [tracking, setTracking] = useState<StudentTrackingView | null>(null);
  const [messages, setMessages] = useState<SupervisorChatMessage[]>([]);
  const [chatText, setChatText] = useState("");
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  };

  const load = useCallback(async () => {
    if (!requestId) return;
    try {
      const trk = await orgApi.getRequestTracking(requestId);
      setTracking(trk);
      setError("");
      if (trk.chatUnlocked) {
        const msgs = await orgApi.getSupervisorChat(requestId).catch(() => []);
        setMessages(msgs);
        await orgApi.markSupervisorChatRead(requestId).catch(() => {});
      }
    } catch (err) {
      setError((err as Error).message);
    }
  }, [requestId]);

  useEffect(() => {
    load();
    const t = setInterval(load, 8000);
    return () => clearInterval(t);
  }, [load]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!chatText.trim()) return;
    try {
      await orgApi.sendSupervisorChat(requestId, chatText.trim());
      setChatText("");
      await load();
    } catch (err) {
      notify((err as Error).message);
    }
  }

  if (error) {
    return (
      <div dir="rtl" className="min-h-screen bg-[#f4f7fb] p-10 text-center">
        <div className="mx-auto max-w-md rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm font-semibold text-rose-700">
          {error}
        </div>
        <Link href="/requests" className="mt-4 inline-block rounded-xl bg-[#0c3b84] px-4 py-2 text-xs font-bold text-white">
          العودة لطلباتي
        </Link>
      </div>
    );
  }

  if (!tracking) {
    return <div dir="rtl" className="p-10 text-center text-sm text-slate-500">جاري تحميل حالة الطلب...</div>;
  }

  const currentIdx = STAGE_ORDER.indexOf(tracking.currentStage);

  return (
    <div dir="rtl" className="min-h-screen bg-[#f4f7fb] p-4 sm:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-[#0c3b84]">#{tracking.referenceCode}</span>
              <span className="rounded-full bg-blue-50 px-3 py-0.5 text-xs font-bold text-[#0c3b84]">
                {STAGE_LABEL[tracking.currentStage] ?? tracking.currentStage}
              </span>
            </div>
            <h1 className="text-lg font-extrabold text-slate-900">{tracking.details}</h1>
          </div>
          <Link
            href="/requests"
            className="rounded-2xl border border-slate-200 bg-white px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"
          >
            العودة لطلباتي
          </Link>
        </div>

        {/* Responsible Supervisor Banner (only shown after acceptance) */}
        {tracking.responsibleSupervisor ? (
          <div className="rounded-3xl border border-emerald-200 bg-emerald-50 p-5 shadow-sm">
            <p className="text-sm font-extrabold text-emerald-900">
              تتم معالجة طلبك حالياً من قبل {tracking.responsibleSupervisor.fullName}
              {tracking.responsibleSupervisor.positionTitle
                ? ` — ${tracking.responsibleSupervisor.positionTitle}`
                : ""}
            </p>
            {tracking.responsibleAcceptedAt && (
              <p className="mt-1 text-xs text-emerald-700">
                تاريخ استلام الطلب وقبول المسؤولية:{" "}
                {new Date(tracking.responsibleAcceptedAt).toLocaleString("ar-JO")}
              </p>
            )}
          </div>
        ) : (
          <div className="rounded-3xl border border-amber-200 bg-amber-50 p-5 shadow-sm">
            <p className="text-sm font-bold text-amber-900">
              طلبك قيد التوجيه حالياً — سيظهر اسم المشرف المسؤول وتُفتح المحادثة المباشرة فور قبول المسؤولية عن الطلب.
            </p>
          </div>
        )}

        {/* Horizontal Progress Bar */}
        <div className="overflow-x-auto rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-sm font-bold text-slate-900">مراحل معالجة الطلب</h2>
          <div className="flex min-w-[700px] items-center justify-between gap-2">
            {STAGE_ORDER.map((code, idx) => {
              const done = currentIdx >= idx;
              const active = currentIdx === idx;
              return (
                <div key={code} className="flex flex-1 flex-col items-center text-center">
                  <div
                    className={`flex size-8 items-center justify-center rounded-full text-xs font-bold ${
                      active
                        ? "bg-[#0c3b84] text-white ring-4 ring-blue-100"
                        : done
                        ? "bg-emerald-600 text-white"
                        : "bg-slate-200 text-slate-500"
                    }`}
                  >
                    {idx + 1}
                  </div>
                  <span
                    className={`mt-2 text-[11px] font-bold ${
                      active ? "text-[#0c3b84]" : done ? "text-emerald-700" : "text-slate-400"
                    }`}
                  >
                    {STAGE_LABEL[code]}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          {/* Detailed Stage History */}
          <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
            <h2 className="mb-4 text-base font-bold text-slate-900">سجل التحديثات والخط الزمني</h2>
            {tracking.stageHistory.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">
                لا توجد تحديثات مسجلة بعد
              </p>
            ) : (
              <ol className="space-y-4 border-r-2 border-blue-200 pr-4">
                {tracking.stageHistory.map((item) => (
                  <li key={item.id} className="relative space-y-0.5">
                    <span className="absolute -right-[21px] top-1 size-3 rounded-full bg-[#0c3b84]" />
                    <p className="text-sm font-bold text-slate-900">
                      {STAGE_LABEL[item.stage] ?? item.stage}
                      <span className="mr-2 rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        {fmtStageDuration(item.durationSeconds)}
                      </span>
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {new Date(item.enteredAt).toLocaleString("ar-JO")}
                      {item.changedBy ? ` • ${item.changedBy.fullName}` : ""}
                    </p>
                    {item.note && (
                      <p className="mt-1 rounded-xl bg-slate-50 p-2 text-xs text-slate-700">
                        {item.note}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
            )}
          </div>

          {/* Real-Time Supervisor–Student Chat */}
          <div className="flex h-[520px] flex-col rounded-3xl border border-slate-200/80 bg-white p-6 shadow-sm">
            <h2 className="mb-3 text-base font-bold text-slate-900">
              المحادثة المباشرة مع المشرف المسؤول
            </h2>

            {!tracking.chatUnlocked ? (
              <div className="flex flex-1 items-center justify-center rounded-2xl bg-slate-50 p-6 text-center text-sm text-slate-500">
                المحادثة المباشرة ستُفتح تلقائياً بمجرد قبول المشرف المسؤول لطلبك.
              </div>
            ) : (
              <>
                <div className="flex-1 space-y-2 overflow-y-auto rounded-2xl bg-slate-50 p-3">
                  {messages.length === 0 && (
                    <p className="py-8 text-center text-xs text-slate-400">
                      لا توجد رسائل بعد — يمكنك إرسال استفسارك للمشرف المسؤول الآن.
                    </p>
                  )}
                  {messages.map((m) => (
                    <div
                      key={m.id}
                      className={`max-w-[85%] rounded-2xl p-3 text-xs ${
                        m.senderRole === "STUDENT"
                          ? "ml-auto bg-[#0c3b84] text-white"
                          : "mr-auto border border-slate-200 bg-white text-slate-800"
                      }`}
                    >
                      <p className="mb-1 text-[10px] opacity-80">
                        {m.sender.fullName}
                        {m.sender.positionTitle ? ` — ${m.sender.positionTitle}` : ""}
                      </p>
                      <p>{m.body}</p>
                      <p className="mt-1 text-[10px] opacity-70">
                        {new Date(m.createdAt).toLocaleTimeString("ar-JO")} {m.isRead ? "✓✓" : "✓"}
                      </p>
                    </div>
                  ))}
                </div>
                <form onSubmit={handleSend} className="mt-3 flex gap-2">
                  <input
                    value={chatText}
                    onChange={(e) => setChatText(e.target.value)}
                    placeholder="اكتب رسالتك للمشرف..."
                    className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-[#0c3b84] px-4 py-2 text-xs font-bold text-white hover:brightness-110"
                  >
                    إرسال
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </div>

      {toast && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white">
          {toast}
        </div>
      )}
    </div>
  );
}
