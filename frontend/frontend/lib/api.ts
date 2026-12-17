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

/**
 * The values the backend stores, in the order they are shown. Their labels live
 * in `lib/dictionary.ts` and are read through `useI18n().labels`.
 */
export const REQUEST_TYPE_KEYS = [
  "ACADEMIC_COMPLAINT",
  "FINANCIAL_COMPLAINT",
  "SERVICE_COMPLAINT",
  "DEVELOPMENT_SUGGESTION",
] as const;

export const DEPARTMENT_KEYS = ["ACADEMIC_SECTION", "FINANCIAL_SECTION", "REGISTRATION_STUDENT_AFFAIRS"] as const;

export const STATUS_KEYS = ["RECEIVED", "UNDER_REVIEW", "DECISION_MADE", "CLOSED"] as const;

export const PRIORITY_KEYS = ["URGENT", "MID", "NORMAL"] as const;

export const ROLE_KEYS = ["STUDENT", "FACULTY", "STAFF", "SYSADMIN"] as const;

/** Stored as-is on the user record; English names come from the dictionary */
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
  const raw = sessionStorage.getItem("session") ?? sessionStorage.getItem("session");
  return raw ? JSON.parse(raw) : null;
}

export function saveSession(session: Session, remember: boolean) {
  (remember ? sessionStorage : sessionStorage).setItem("session", JSON.stringify(session));
}

export function clearSession() {
  sessionStorage.removeItem("session");
  sessionStorage.removeItem("session");
}

export const homeFor = (role?: string) => (role === "SYSADMIN" ? "/admin" : "/requests");

/**
 * fetch wrapper: adds the token, sends `json` as JSON, throws the server's
 * error message. Messages raised here are "@" keys translated by
 * `useI18n().tError`, which passes the backend's own wording through.
 */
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
    throw new Error("@network");
  }
  const data = await res.json().catch(() => ({}));
  if (token && res.status === 403 && data.error === "Invalid or expired session token") {
    clearSession();
    location.href = "/login";
  }
  if (!res.ok) throw new Error(data.error || data.message || "@unexpected");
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
