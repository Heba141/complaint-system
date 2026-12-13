"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, useSession } from "@/lib/api";
import { useI18n } from "@/lib/i18n";
import { ErrorBox, Icon, LangToggle } from "@/components/ui";

type FacultyStat = {
  faculty: string;
  total: number;
  complaints: number;
  suggestions: number;
};

type Analytics = {
  kpi: { totalRequests: number; complaintsCount: number; suggestionsCount: number };
  distribution: { academicCount: number; financialCount: number; registrationCount: number };
  faculties?: FacultyStat[];
  facultyHighlights?: {
    topOverallFaculty: FacultyStat | null;
    topComplaintsFaculty: FacultyStat | null;
    topSuggestionsFaculty: FacultyStat | null;
  };
};

const percent = (part: number, total: number) => (total ? ((part / total) * 100).toFixed(1) : "0");

export default function AnalyticsPage() {
  const session = useSession("SYSADMIN");
  const { t } = useI18n();
  const [data, setData] = useState<Analytics | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (session) api<Analytics>("/api/analytics").then(setData).catch((err) => setError(err.message));
  }, [session]);

  if (!session) return null;

  const { kpi, distribution: d, faculties = [], facultyHighlights } = data ?? {
    kpi: { totalRequests: 0, complaintsCount: 0, suggestionsCount: 0 },
    distribution: { academicCount: 0, financialCount: 0, registrationCount: 0 },
    faculties: [],
    facultyHighlights: { topOverallFaculty: null, topComplaintsFaculty: null, topSuggestionsFaculty: null },
  };

  const bars = [
    { name: t("analytics.dept.financial"), count: d.financialCount, office: t("analytics.office.financial") },
    { name: t("analytics.dept.registration"), count: d.registrationCount, office: t("analytics.office.registration") },
    { name: t("analytics.dept.academic"), count: d.academicCount, office: t("analytics.office.academic") },
  ];
  const sum = bars.reduce((s, b) => s + b.count, 0);
  const max = Math.max(...bars.map((b) => b.count), 1);
  const top = bars.reduce((a, b) => (b.count > a.count ? b : a));

  const maxFacultyTotal = Math.max(...faculties.map((f) => f.total), 1);
  const topComplaints = facultyHighlights?.topComplaintsFaculty;
  const topSuggestions = facultyHighlights?.topSuggestionsFaculty;
  const topOverall = facultyHighlights?.topOverallFaculty;

  return (
    <div
      className="flex min-h-screen flex-col"
      style={{ background: "radial-gradient(circle at 50% 0, #eef4ff, #f8f9ff 45%, #f4f6fb)" }}
    >
      <header className="sticky top-0 z-10 border-b border-white/10 bg-linear-to-r from-[#001d68] via-[#00288e] to-[#157eee] shadow-lg backdrop-blur-md">
        <div className="mx-auto flex h-20 max-w-[1280px] items-center justify-between gap-4 px-4 sm:px-8">
          <Link href="/admin" className="flex items-center gap-3">
            <span className="flex size-10 items-center justify-center rounded-xl border border-white/20 bg-white/10 backdrop-blur-md">
              <Icon name="d321a" className="size-5" />
            </span>
            <span className="hidden lg:block">
              <span className="flex items-center gap-2">
                <b className="text-sm tracking-wide whitespace-nowrap text-white">{t("portal.servicesPortal")}</b>
                <span className="flex items-center gap-0.5 rounded-full border border-emerald-400/30 bg-emerald-400/20 py-0.5 ps-3 pe-2 text-[10px] font-semibold text-[#6ee7b7]">
                  <span className="size-1.5 rounded-full bg-[#34d399]" />
                  {t("analytics.live")}
                </span>
              </span>
              <span className="block text-[11px] text-blue-200/80">
                {t("common.university")} • {t("common.universityEn")}
              </span>
            </span>
          </Link>
          <div className="text-center">
            <h1 className="text-lg leading-8 font-black tracking-tight text-white sm:text-2xl">
              {t("analytics.headerTitle")}
            </h1>
            <p className="hidden text-xs font-medium text-blue-200/90 sm:block">{t("analytics.headerSubtitle")}</p>
          </div>
          <div className="flex items-center gap-2.5">
            <span className="hidden items-center gap-2 rounded-xl border border-white/15 bg-white/10 px-4 py-1.5 text-xs whitespace-nowrap text-white shadow-sm 2xl:flex">
              <Icon name="ad8d4" className="h-[13px] w-3" />
              {t("analytics.term")}
            </span>
            <span className="hidden items-center gap-1.5 rounded-xl border border-amber-300/30 bg-amber-400/20 px-4 py-1.5 text-xs font-semibold whitespace-nowrap text-[#fde68a] shadow-sm xl:flex">
              <Icon name="c3d59" className="h-3 w-[11.7px]" />
              {t("analytics.badge")}
            </span>
            <LangToggle dark />
          </div>
        </div>
      </header>

      <main className="flex-1 px-4 py-12 sm:px-6">
        <div className="relative mx-auto flex max-w-[920px] flex-col gap-8 overflow-hidden rounded-3xl border border-slate-200/80 bg-white/95 p-6 shadow-[0_20px_40px_-15px_rgba(0,40,142,0.07),0_0_1px_1px_rgba(226,232,240,0.8)] backdrop-blur-md sm:px-10 sm:pt-[56px] sm:pb-10">
          <div className="pointer-events-none absolute -top-24 -right-24 size-80 rounded-full bg-blue-100/60 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-24 -left-24 size-80 rounded-full bg-indigo-100/50 blur-2xl" />

          {/* 1. توزيع الشكاوى والاقتراحات حسب القسم */}
          <div className="relative flex flex-wrap items-center justify-between gap-4 border-b border-[#f1f5f9] pb-6">
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center gap-2.5">
                <span className="h-7 w-2.5 rounded-full bg-linear-to-b from-[#3b82f6] to-[#00288e] shadow-sm" />
                <h2 className="text-2xl leading-8 font-black text-[#1e293b]">{t("analytics.chartTitle")}</h2>
              </div>
              <p className="ps-5 text-sm text-[#64748b]">{t("analytics.chartSubtitle")}</p>
            </div>
            <span className="flex items-center gap-1 rounded-xl border border-slate-200/60 bg-slate-100/90 p-1 text-xs font-semibold">
              <span className="rounded-lg bg-white px-3 py-1 text-[#1e293b] shadow-sm">{t("analytics.allCategories")}</span>
              <span className="px-2.5 py-1 text-[#64748b]">{t("analytics.liveUpdated")}</span>
            </span>
          </div>

          <ErrorBox message={error} />

          <section className="relative flex flex-col gap-6 rounded-2xl border border-slate-200/70 bg-linear-to-b from-slate-50/90 to-blue-50/30 p-5 shadow-[inset_0_2px_4px_rgba(0,0,0,0.05)] sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-4 text-xs">
                <span className="flex items-center gap-1.5 font-semibold text-[#334155]">
                  <span className="size-3 rounded-md bg-linear-to-t from-[#00288e] to-[#157eee] shadow-sm" />
                  {t("analytics.legendTop")}
                </span>
                <span className="flex items-center gap-1.5 font-medium text-[#64748b]">
                  <span className="size-3 rounded-md bg-linear-to-t from-[#cbd5e1] to-[#e2e8f0]" />
                  {t("analytics.legendNormal")}
                </span>
              </div>
              <span className="rounded-full border border-slate-200/60 bg-white px-3 py-1 text-[11px] text-[#94a3b8]">
                {t("analytics.range", { max })}
              </span>
            </div>

            <div>
              <div className="relative flex h-[210px] items-end justify-around border-b border-slate-300/80 px-4 sm:px-8">
                <div className="absolute inset-x-0 top-0 border-b border-dashed border-slate-300/80">
                  <span className="absolute -top-2.5 start-0 rounded bg-slate-50/80 px-1.5 text-[11px] text-[#94a3b8]">
                    {t("analytics.maxLine", { max })}
                  </span>
                </div>
                <div className="absolute inset-x-0 top-1/2 border-b border-dashed border-[#e2e8f0]">
                  <span className="absolute -top-2.5 start-0 rounded bg-slate-50/80 px-1.5 font-poppins text-[11px] text-[#94a3b8]">
                    {Math.round(max / 2)}
                  </span>
                </div>
                {bars.map((bar) => {
                  const highlight = bar === top && bar.count > 0;
                  return (
                    <div key={bar.name} className="group relative flex h-full w-24 flex-col items-center justify-end">
                      <div
                        className={`absolute top-0 h-full w-14 rounded-t-xl ${highlight ? "bg-blue-200/20" : "bg-slate-200/30"}`}
                      />
                      <div
                        style={{ height: `${(bar.count / max) * 100}%` }}
                        className={`relative w-14 rounded-t-xl border-x border-t transition-all duration-700 ${
                          highlight
                            ? "border-blue-300/50 bg-linear-to-t from-[#00288e] via-[#1056c7] to-[#157eee] shadow-[0_0_25px_-4px_rgba(21,126,238,0.35)]"
                            : "border-white/60 bg-linear-to-t from-[#cbd5e1] via-[#e2e8f0] to-[#f1f5f9] shadow-sm"
                        }`}
                      >
                        {highlight && (
                          <span className="absolute -top-8 left-1/2 flex -translate-x-1/2 items-center gap-1 rounded-full border border-blue-300/80 bg-blue-100/90 px-2.5 py-0.5 text-xs font-bold whitespace-nowrap text-[#00288e]">
                            <span className="size-1.5 rounded-full bg-[#157eee]" />
                            {t("analytics.highest")}
                          </span>
                        )}
                      </div>
                      <span
                        className={`pointer-events-none absolute bottom-full mb-10 flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs whitespace-nowrap text-white opacity-0 shadow-xl transition group-hover:opacity-100 ${
                          highlight ? "border border-blue-400/40 bg-[#00288e]" : "bg-[#0f172a]"
                        }`}
                      >
                        <span className={`size-1.5 rounded-full ${highlight ? "bg-[#fcd34d]" : "bg-[#cbd5e1]"}`} />
                        {bar.name}:{" "}
                        <b className={highlight ? "text-[#fcd34d]" : ""}>{t("analytics.requestsCount", { n: bar.count })}</b>
                        <span className="font-poppins text-[10px] text-blue-200">({percent(bar.count, sum)}%)</span>
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="flex justify-around px-4 pt-4 sm:px-8">
                {bars.map((bar) => {
                  const highlight = bar === top && bar.count > 0;
                  return (
                    <div key={bar.name} className="flex w-24 flex-col items-center">
                      <span
                        className={`font-poppins font-bold tracking-tight ${highlight ? "text-xl text-[#157eee]" : "text-lg text-[#475569]"}`}
                      >
                        {bar.count}
                      </span>
                      <span
                        className={`flex items-center gap-1 pt-0.5 text-xs ${highlight ? "font-extrabold text-[#00288e]" : "font-semibold text-[#64748b]"}`}
                      >
                        {bar.name}
                        {highlight && <Icon name="c12b4" className="h-[11px] w-[11.7px]" />}
                      </span>
                      <span className={`font-poppins text-[10px] ${highlight ? "font-bold text-[#2563eb]" : "text-[#94a3b8]"}`}>
                        {percent(bar.count, sum)}%
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            {top.count > 0 && (
              <div className="border-t border-slate-200/70 pt-4">
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-blue-200/60 bg-linear-to-r from-blue-50/90 via-indigo-50/70 to-blue-50/90 p-4 shadow-sm">
                  <div className="flex items-center gap-3">
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-[#2563eb] shadow-sm">
                      <Icon name="ed86d" className="h-[15px] w-[11.25px]" />
                    </span>
                    <div className="flex flex-col gap-0.5">
                      <span className="flex items-center gap-2 text-sm font-bold text-[#1e293b]">
                        {t("analytics.topDept")}
                        <span className="rounded-md border border-[#bfdbfe] bg-blue-100/80 px-2 py-0.5 text-[#00288e]">{top.name}</span>
                      </span>
                      <span className="text-xs text-[#64748b]">
                        {t("analytics.topDeptText", { percent: percent(top.count, sum), office: top.office })}
                      </span>
                    </div>
                  </div>
                  <Link
                    href="/admin"
                    className="flex items-center gap-1 rounded-lg border border-[#bfdbfe] bg-white px-3 py-1.5 text-[11px] font-bold text-[#157eee] hover:bg-blue-50"
                  >
                    <Icon name="1b02f" className="h-[10.8px] w-[12.8px]" />
                    {t("analytics.report")}
                  </Link>
                </div>
              </div>
            )}
          </section>

          {/* 2. إحصائيات الكليات التفصيلية (القسم الجديد) */}
          <section className="relative flex flex-col gap-5 border-t border-[#f1f5f9] pt-8">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2.5">
                  <span className="h-7 w-2.5 rounded-full bg-linear-to-b from-[#6366f1] to-[#00288e] shadow-sm" />
                  <h2 className="text-xl font-black text-[#1e293b] sm:text-2xl">
                    إحصائيات الشكاوى والاقتراحات حسب الكلية
                  </h2>
                </div>
                <p className="ps-5 text-sm text-[#64748b]">
                  تحليل تفصيلي لحجم الشكاوى والاقتراحات المقدمة من طلبة كل كلية وتحديد الكليات الأعلى نشاطاً
                </p>
              </div>
              <span className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-bold text-[#00288e]">
                {faculties.length} كليات مسجلة
              </span>
            </div>

            {/* بطاقات أبرز الكليات */}
            {faculties.length > 0 && (
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="flex flex-col justify-between gap-2 rounded-2xl border border-rose-200/80 bg-linear-to-br from-rose-50/90 to-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-rose-700">أكثر كلية فيها شكاوى</span>
                    <span className="rounded-lg bg-rose-100 px-2 py-0.5 text-xs font-black text-rose-700">⚠️ شكاوى</span>
                  </div>
                  <div className="text-base font-black text-[#0f172a]">
                    {topComplaints ? topComplaints.faculty : "لا يوجد شكاوى"}
                  </div>
                  {topComplaints && (
                    <div className="flex items-center justify-between border-t border-rose-100 pt-2 text-xs text-rose-700">
                      <span>
                        <b className="font-poppins text-sm">{topComplaints.complaints}</b> شكوى
                      </span>
                      <span className="font-poppins font-bold">
                        ({percent(topComplaints.complaints, kpi.complaintsCount)}% من الشكاوى)
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex flex-col justify-between gap-2 rounded-2xl border border-sky-200/80 bg-linear-to-br from-sky-50/90 to-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-sky-700">أكثر كلية فيها اقتراحات</span>
                    <span className="rounded-lg bg-sky-100 px-2 py-0.5 text-xs font-black text-sky-700">💡 اقتراحات</span>
                  </div>
                  <div className="text-base font-black text-[#0f172a]">
                    {topSuggestions ? topSuggestions.faculty : "لا يوجد اقتراحات"}
                  </div>
                  {topSuggestions && (
                    <div className="flex items-center justify-between border-t border-sky-100 pt-2 text-xs text-sky-700">
                      <span>
                        <b className="font-poppins text-sm">{topSuggestions.suggestions}</b> اقتراح
                      </span>
                      <span className="font-poppins font-bold">
                        ({percent(topSuggestions.suggestions, kpi.suggestionsCount)}% من الاقتراحات)
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex flex-col justify-between gap-2 rounded-2xl border border-indigo-200/80 bg-linear-to-br from-indigo-50/90 to-white p-5 shadow-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-indigo-800">الكلية الأعلى إجمالاً</span>
                    <span className="rounded-lg bg-indigo-100 px-2 py-0.5 text-xs font-black text-indigo-800">🏆 الإجمالي</span>
                  </div>
                  <div className="text-base font-black text-[#0f172a]">
                    {topOverall ? topOverall.faculty : "لا يوجد بيانات"}
                  </div>
                  {topOverall && (
                    <div className="flex items-center justify-between border-t border-indigo-100 pt-2 text-xs text-indigo-800">
                      <span>
                        <b className="font-poppins text-sm">{topOverall.total}</b> طلب كلي
                      </span>
                      <span className="font-poppins font-bold">
                        ({percent(topOverall.total, kpi.totalRequests)}% من الكل)
                      </span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* جدول وأشرطة التقدم لكل كلية */}
            <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
              {faculties.length === 0 ? (
                <div className="p-8 text-center text-sm text-[#64748b]">لا توجد طلبات مسجلة للكليات حتى الآن.</div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {faculties.map((item, idx) => {
                    const isTopComplaints = topComplaints && item.faculty === topComplaints.faculty;
                    const isTopSuggestions = topSuggestions && item.faculty === topSuggestions.faculty;
                    return (
                      <div key={item.faculty} className="flex flex-col gap-3 p-4 transition hover:bg-slate-50/80 sm:p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="flex size-6 items-center justify-center rounded-lg bg-[#eff6ff] font-poppins text-xs font-bold text-[#00288e]">
                              {idx + 1}
                            </span>
                            <span className="text-sm font-extrabold text-[#1e293b]">{item.faculty}</span>
                            {isTopComplaints && (
                              <span className="rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-[11px] font-bold text-rose-700">
                                الأكثر شكاوى
                              </span>
                            )}
                            {isTopSuggestions && (
                              <span className="rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11px] font-bold text-sky-700">
                                الأكثر اقتراحات
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-3 text-xs">
                            <span className="rounded-lg bg-rose-50 px-2.5 py-1 font-semibold text-rose-700">
                              شكاوى: <b className="font-poppins">{item.complaints}</b>
                            </span>
                            <span className="rounded-lg bg-sky-50 px-2.5 py-1 font-semibold text-sky-700">
                              اقتراحات: <b className="font-poppins">{item.suggestions}</b>
                            </span>
                            <span className="rounded-lg bg-[#00288e] px-2.5 py-1 font-bold text-white">
                              المجموع: <b className="font-poppins">{item.total}</b> ({percent(item.total, kpi.totalRequests)}%)
                            </span>
                          </div>
                        </div>

                        {/* شريط التوزيع النسبي للكلية (شكاوى بالوردي + اقتراحات بالأزرق) */}
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="flex h-full transition-all duration-700"
                            style={{ width: `${(item.total / maxFacultyTotal) * 100}%` }}
                          >
                            {item.complaints > 0 && (
                              <div
                                style={{ width: `${(item.complaints / item.total) * 100}%` }}
                                className="h-full bg-linear-to-r from-rose-500 to-rose-400"
                                title={`شكاوى: ${item.complaints}`}
                              />
                            )}
                            {item.suggestions > 0 && (
                              <div
                                style={{ width: `${(item.suggestions / item.total) * 100}%` }}
                                className="h-full bg-linear-to-r from-[#157eee] to-[#3b82f6]"
                                title={`اقتراحات: ${item.suggestions}`}
                              />
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </section>

          {/* 3. الملخص الإحصائي الشامل */}
          <section className="relative flex flex-col gap-3.5 border-t border-[#f1f5f9] pt-6">
            <div className="flex items-center justify-between text-xs text-[#94a3b8]">
              <h3 className="font-extrabold tracking-wide">{t("analytics.summary")}</h3>
              <span>{t("analytics.updatedToday")}</span>
            </div>
            <div className="grid gap-5 sm:grid-cols-3">
              <KpiCard
                icon="05bae"
                iconBg="bg-[#eff6ff]"
                iconSize="size-[13.5px]"
                label={t("analytics.kpi.total")}
                value={kpi.totalRequests}
              >
                <span className="flex items-center gap-1.5">
                  <span className="size-2 rounded-full bg-[#10b981]" />
                  {t("analytics.kpi.totalFoot")}
                </span>
              </KpiCard>
              <KpiCard
                icon="8c9a5"
                iconBg="bg-[#fff1f2]"
                iconSize="h-[14.25px] w-[16.5px]"
                label={t("analytics.kpi.complaints")}
                value={kpi.complaintsCount}
                badge={
                  <span className="rounded-md border border-[#fecdd3] bg-[#fff1f2] px-2 py-0.5 font-poppins text-xs font-bold text-[#e11d48]">
                    ({percent(kpi.complaintsCount, kpi.totalRequests)}%)
                  </span>
                }
              >
                <span>{t("analytics.kpi.complaintsFoot")}</span>
                <span className="text-[10px] text-[#f43f5e]">{t("analytics.kpi.complaintsBadge")}</span>
              </KpiCard>
              <KpiCard
                icon="56e7b"
                iconBg="bg-[#eff6ff]"
                iconSize="h-[16.5px] w-[16.9px]"
                label={t("analytics.kpi.suggestions")}
                value={kpi.suggestionsCount}
                valueClass="text-[#157eee]"
                badge={
                  <span className="rounded-md border border-[#bfdbfe] bg-[#eff6ff] px-2 py-0.5 font-poppins text-xs font-bold text-[#157eee]">
                    ({percent(kpi.suggestionsCount, kpi.totalRequests)}%)
                  </span>
                }
              >
                <span>{t("analytics.kpi.suggestionsFoot")}</span>
              </KpiCard>
            </div>
          </section>

          <div className="relative flex flex-wrap items-center justify-between gap-3 border-t border-[#f1f5f9] pt-6">
            <Link
              href="/requests/new"
              className="flex items-center gap-2 rounded-xl bg-linear-to-r from-[#00288e] to-[#157eee] px-6 py-3 text-base font-bold text-white shadow-md hover:brightness-110"
            >
              <Icon name="9b661" className="size-[15px]" />
              {t("analytics.newRequest")}
            </Link>
            <Link href="/" className="flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-[#475569] hover:bg-slate-100">
              {t("analytics.backHome")}
              <Icon name="9b5fa" className="size-[10.7px] ltr:rotate-180" />
            </Link>
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200/80 bg-white/70 px-4 py-6 backdrop-blur-[2px]">
        <div className="mx-auto flex max-w-[1152px] flex-wrap items-center justify-center gap-4 text-xs">
          <b className="text-[#334155]">
            {t("common.university")} • {t("common.universityEn")}
          </b>
          <span className="text-[#cbd5e1]">•</span>
          <span className="text-[#64748b]">{t("analytics.footerSystem")}</span>
          <span className="text-[#cbd5e1]">•</span>
          <span className="text-[#64748b]">
            {t("common.rights")} <span className="font-poppins">2026</span>
          </span>
        </div>
      </footer>
    </div>
  );
}

function KpiCard({ icon, iconBg, iconSize, label, value, valueClass = "text-[#1e293b]", badge, children }: {
  icon: string;
  iconBg: string;
  iconSize: string;
  label: string;
  value: number;
  valueClass?: string;
  badge?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-slate-200/80 bg-white p-6">
      <div className="flex items-center justify-between">
        <span className="text-sm font-semibold text-[#64748b]">{label}</span>
        <span className={`flex size-9 items-center justify-center rounded-xl ${iconBg}`}>
          <Icon name={icon} className={iconSize} />
        </span>
      </div>
      <div className="flex h-10 items-end gap-2">
        <span className={`font-poppins text-4xl leading-10 font-bold tracking-tight ${valueClass}`}>{value}</span>
        {badge}
      </div>
      <div className="flex items-center justify-between border-t border-[#f1f5f9] pt-3 text-[11px] text-[#94a3b8]">{children}</div>
    </div>
  );
}
