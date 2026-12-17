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

export default function SupervisorRequestDetailPage() {
  const params = useParams();
  const requestId = Number(params.id);

  const [tracking, setTracking] = useState<StudentTrackingView | null>(null);
  const [messages, setMessages] = useState<SupervisorChatMessage[]>([]);
  const [stage, setStage] = useState<StageCode>("UNDER_REVIEW");
  const [stageNote, setStageNote] = useState("");
  const [chatText, setChatText] = useState("");
  const [toast, setToast] = useState("");

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  };

  const load = useCallback(async () => {
    if (!requestId) return;
    const [trk, msgs] = await Promise.all([
      orgApi.getRequestTracking(requestId),
      orgApi.getSupervisorChat(requestId).catch(() => []),
    ]);
    setTracking(trk);
    setMessages(msgs);
    await orgApi.markSupervisorChatRead(requestId).catch(() => {});
  }, [requestId]);

  useEffect(() => {
    load();
    const t = setInterval(load, 8000);
    return () => clearInterval(t);
  }, [load]);

  async function handleUpdateStage(e: React.FormEvent) {
    e.preventDefault();
    try {
      await orgApi.updateRequestStage(requestId, stage, stageNote);
      setStageNote("");
      notify("تم تحديث مرحلة الطلب وتوثيق الوقت");
      await load();
    } catch (err) {
      notify((err as Error).message);
    }
  }

  async function handleSendMessage(e: React.FormEvent) {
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

  if (!tracking) {
    return <div dir="rtl" className="p-10 text-center text-sm text-slate-500">جاري تحميل تفاصيل الطلب...</div>;
  }

  return (
    <div dir="rtl" className="min-h-screen bg-[#f4f7fb] p-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex items-center justify-between rounded-3xl bg-white p-5 shadow-sm">
          <div>
            <p className="font-mono text-xs font-bold text-[#0c3b84]">#{tracking.referenceCode}</p>
            <h1 className="text-lg font-extrabold text-slate-900">{tracking.details}</h1>
            <p className="text-xs text-slate-500">
              المشرف المسؤول: <span className="font-bold text-slate-900">{tracking.responsibleSupervisor ? `${tracking.responsibleSupervisor.fullName}${tracking.responsibleSupervisor.positionTitle ? ` — ${tracking.responsibleSupervisor.positionTitle}` : ""}` : "لم يتم التعيين بعد"}</span> • مقدم الطلب: {tracking.student?.fullName ?? "-"} • المرحلة الحالية:{" "}
              <span className="font-bold text-[#0c3b84]">{STAGE_LABEL[tracking.currentStage]}</span>
            </p>
          </div>
          <Link href="/supervisor" className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50">
            العودة للوحة المشرف
          </Link>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-6">
            <form onSubmit={handleUpdateStage} className="space-y-3 rounded-3xl bg-white p-5 shadow-sm">
              <h2 className="text-base font-bold text-slate-900">تحديث مرحلة الطلب</h2>
              <select
                value={stage}
                onChange={(e) => setStage(e.target.value as StageCode)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm"
              >
                {Object.entries(STAGE_LABEL).map(([code, label]) => (
                  <option key={code} value={code}>{label}</option>
                ))}
              </select>
              <textarea
                value={stageNote}
                onChange={(e) => setStageNote(e.target.value)}
                rows={2}
                placeholder="ملاحظة للطالب وسجل المراحل..."
                className="w-full rounded-xl border border-slate-200 p-3 text-sm"
              />
              <button type="submit" className="rounded-xl bg-[#0c3b84] px-5 py-2.5 text-xs font-bold text-white">
                حفظ التحديث
              </button>
            </form>

            <div className="rounded-3xl bg-white p-5 shadow-sm">
              <h2 className="mb-4 text-base font-bold text-slate-900">الخط الزمني للمراحل</h2>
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
                    {item.note && <p className="text-xs text-slate-700">{item.note}</p>}
                  </li>
                ))}
              </ol>
            </div>
          </div>

          <div className="flex h-[560px] flex-col rounded-3xl bg-white p-5 shadow-sm">
            <h2 className="mb-3 text-base font-bold text-slate-900">المحادثة مع الطالب</h2>
            <div className="flex-1 space-y-2 overflow-y-auto rounded-2xl bg-slate-50 p-3">
              {messages.length === 0 && (
                <p className="py-8 text-center text-xs text-slate-400">لا توجد رسائل بعد</p>
              )}
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`max-w-[85%] rounded-2xl p-3 text-xs ${
                    m.senderRole === "STUDENT"
                      ? "mr-auto bg-white border border-slate-200 text-slate-800"
                      : "ml-auto bg-[#0c3b84] text-white"
                  }`}
                >
                  <p className="mb-1 text-[10px] opacity-80">{m.sender.fullName}</p>
                  <p>{m.body}</p>
                  <p className="mt-1 text-[10px] opacity-70">
                    {new Date(m.createdAt).toLocaleTimeString("ar-JO")} {m.isRead ? "✓✓" : "✓"}
                  </p>
                </div>
              ))}
            </div>
            <form onSubmit={handleSendMessage} className="mt-3 flex gap-2">
              <input
                value={chatText}
                onChange={(e) => setChatText(e.target.value)}
                placeholder="اكتب ردك للطالب..."
                className="flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm"
              />
              <button type="submit" className="rounded-xl bg-[#0c3b84] px-4 py-2 text-xs font-bold text-white">
                إرسال
              </button>
            </form>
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
