"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5000";

export type Session = { token: string; role: string; fullName: string };

export type Step = {
  id: string;
  stepNumber: number;
  title: string;
  description: string;
  status: "done" | "active" | "pending";
  noteAuthor: string | null;
  noteBody: string | null;
};

export type Attachment = { id: string; fileUrl: string; fileName: string };

export type Ticket = {
  id: number;
  referenceCode: string;
  requestType: string;
  department: string;
  details: string;
  status: string;
  priority: string;
  createdAt: string;
  timeline?: Step[];
  attachments?: Attachment[];
  user?: { fullName: string; faculty: string | null; role?: string };
  _count?: { attachments: number };
};

export type Announcement = { id: number; title: string; body: string; author: string; createdAt: string };
export type Meeting = { id: number; title: string; scheduledAt: string; location: string; agenda: string };
export type Policy = { body: string; updatedAt: string | null };

export const REQUEST_TYPES: Record<string, string> = {
  ACADEMIC_COMPLAINT: "شكوى أكاديمية",
  FINANCIAL_COMPLAINT: "شكوى مالية",
  SERVICE_COMPLAINT: "شكوى خدمية",
  DEVELOPMENT_SUGGESTION: "اقتراح تطويري",
};

export const DEPARTMENTS: Record<string, string> = {
  ACADEMIC_SECTION: "القسم الأكاديمي",
  FINANCIAL_SECTION: "القسم المالي",
  REGISTRATION_STUDENT_AFFAIRS: "التسجيل وشؤون الطلاب",
};

export const STATUSES: Record<string, string> = {
  RECEIVED: "بانتظار الفحص",
  UNDER_REVIEW: "قيد المراجعة",
  DECISION_MADE: "تم اتخاذ القرار",
  CLOSED: "مغلق",
};

export const PRIORITIES: Record<string, string> = {
  URGENT: "عاجل",
  MID: "متوسط",
  NORMAL: "عادي",
};

export const ROLES: Record<string, string> = {
  STUDENT: "طالب",
  FACULTY: "عضو هيئة تدريسية",
  STAFF: "موظف إداري",
  SYSADMIN: "مشرف عام",
};

export const FACULTIES = [
  "كلية الأمير عبدالله بن غازي لتكنولوجيا المعلومات",
  "كلية الهندسة التكنولوجية",
  "كلية الهندسة",
  "كلية العلوم",
  "كلية الأعمال",
  "كلية الطب",
  "كلية الزراعة التكنولوجية",
  "كلية الحقوق",
  "كلية الآداب",
];

export function getSession(): Session | null {
  const raw = localStorage.getItem("session") ?? sessionStorage.getItem("session");
  return raw ? JSON.parse(raw) : null;
}

export function saveSession(session: Session, remember: boolean) {
  (remember ? localStorage : sessionStorage).setItem("session", JSON.stringify(session));
}

export function clearSession() {
  localStorage.removeItem("session");
  sessionStorage.removeItem("session");
}

export const homeFor = (role?: string) => (role === "SYSADMIN" ? "/admin" : "/requests");

/** fetch wrapper: adds the token, sends `json` as JSON, throws the server's Arabic error message */
export async function api<T>(path: string, { json, ...init }: RequestInit & { json?: unknown } = {}): Promise<T> {
  const token = getSession()?.token;
  let res: Response;
  try {
    res = await fetch(API_URL + path, {
      ...init,
      body: json === undefined ? init.body : JSON.stringify(json),
      headers: {
        ...(json !== undefined && { "Content-Type": "application/json" }),
        ...(token && { Authorization: `Bearer ${token}` }),
      },
    });
  } catch {
    throw new Error("تعذر الاتصال بالخادم، تأكد من تشغيل الـ backend");
  }
  const data = await res.json().catch(() => ({}));
  if (token && res.status === 403 && data.error === "Invalid or expired session token") {
    clearSession();
    location.href = "/login";
  }
  if (!res.ok) throw new Error(data.error || data.message || "حدث خطأ غير متوقع");
  return data as T;
}

/** Redirects to /login unless there's a session (with the given role, if any) */
export function useSession(role?: string) {
  const router = useRouter();
  const [session, setSession] = useState<Session | null>(null);
  useEffect(() => {
    const s = getSession();
    if (!s || (role && s.role !== role)) router.replace("/login");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- storage is only readable after mount
    else setSession(s);
  }, [router, role]);
  return session;
}

export const toArabicDigits = (value: number | string) =>
  String(value).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[+d]);

export function timeAgo(iso: string) {
  const minutes = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  const rtf = new Intl.RelativeTimeFormat("ar-u-nu-latn", { numeric: "auto" });
  if (minutes < 60) return rtf.format(-minutes, "minute");
  if (minutes < 1440) return rtf.format(-Math.round(minutes / 60), "hour");
  return rtf.format(-Math.round(minutes / 1440), "day");
}
