"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getSession, homeFor } from "@/lib/api";

export default function Home() {
  const router = useRouter();
  useEffect(() => {
    const session = getSession();
    router.replace(session ? homeFor(session.role) : "/login");
  }, [router]);
  return null;
}
