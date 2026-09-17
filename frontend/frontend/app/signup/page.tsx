"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FACULTIES, api, homeFor, saveSession, type Session } from "@/lib/api";
import { AuthShell, ErrorBox, Icon, PanelCard, fieldBoxClass, inputClass } from "@/components/ui";

// Role icons are two stacked vectors each, positioned as in the Figma file
const ACCOUNT_TYPES = [
  {
    role: "STUDENT",
    title: "طالب جامعي",
    subtitle: "بكالوريوس / دراسات",
    vectors: [
      { name: "20d25", box: "inset-[62.5%_20.83%_12.5%_20.83%]", inner: "inset-[-16.67%_-7.14%]" },
      { name: "2e3a2", box: "inset-[12.5%_33.33%_54.17%_33.33%]", inner: "inset-[-12.5%]" },
    ],
  },
  {
    role: "FACULTY",
    title: "هيئة تدريسية",
    subtitle: "أكاديمي / محاضر",
    vectors: [
      { name: "9268a", box: "top-[20.83%] right-1/2 bottom-[12.5%] left-1/2", inner: "inset-[-6.25%_-0.83px]" },
      { name: "9ca6c", box: "inset-[12.5%_8.33%]", inner: "inset-[-5.56%_-5%]" },
    ],
  },
  {
    role: "STAFF",
    title: "موظف إداري",
    subtitle: "عمادات وأقسام",
    vectors: [
      { name: "4044a", box: "inset-[8.33%_33.33%_16.67%_33.33%]", inner: "inset-[-5.56%_-12.5%]" },
      { name: "e9d57", box: "top-1/4 right-[8.33%] bottom-[16.67%] left-[8.33%]", inner: "inset-[-7.14%_-5%]" },
    ],
  },
];

const PASSWORD_RULE = /^(?=.*[A-Za-z\u0600-\u06FF])(?=.*\d).{8,}$/;

function TextField({ label, icon, ...props }: { label: string; icon: string } & React.ComponentProps<"input">) {
  return (
    <label className="flex flex-1 flex-col gap-1.5">
      <span className="text-xs font-bold text-[#334155]">{label}</span>
      <span className={fieldBoxClass}>
        <Icon name={icon} className="ms-3.5" />
        <input required className={`${inputClass} text-xs`} {...props} />
      </span>
    </label>
  );
}

export default function SignupPage() {
  const router = useRouter();
  const [role, setRole] = useState("STUDENT");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    if (!PASSWORD_RULE.test(form.password)) {
      return setError("يجب أن تحتوي كلمة المرور على 8 خانات على الأقل تتضمن أحرفاً وأرقاماً.");
    }
    setError("");
    setLoading(true);
    try {
      await api("/api/auth/signup", { method: "POST", json: { ...form, role } });
      const session = await api<Session>("/api/auth/login", {
        method: "POST",
        json: { identifier: form.email, password: form.password },
      });
      saveSession(session, true);
      router.push(homeFor(session.role));
    } catch (err) {
      setError((err as Error).message);
      setLoading(false);
    }
  }

  return (
    <AuthShell
      copyright="© 2026 جميع الحقوق محفوظة — جامعة البلقاء التطبيقية | Al-Balqa Applied University"
      footerLinks={["مساعدة الدخول", "الأسئلة المتكررة", "الاتصال بالدعم الفني"]}
      headerEnd={
        <>
          <span className="flex items-center gap-1.5 text-xs font-semibold text-[#475569]">
            <Icon name="d0772" />
            الاستفسارات الشائعة
          </span>
          <span className="size-1 rounded-full bg-[#cbd5e1]" />
          <span className="flex items-center gap-2 text-xs">
            <span className="text-[#64748b]">لديك حساب بالفعل؟</span>
            <Link href="/login" className="font-bold text-[#0284c7] underline">
              تسجيل الدخول
            </Link>
          </span>
        </>
      }
      panel={
        <>
          <div className="absolute -top-16 -right-16 size-64 rounded-full bg-emerald-500/15 blur-2xl" />
          <div className="absolute -bottom-16 -left-16 size-64 rounded-full bg-[#157eee]/20 blur-2xl" />
          <div className="relative flex flex-col gap-3">
            <span className="w-fit rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-[#6ee7b7] backdrop-blur-sm">
              بيئة أكاديمية تشاركية عادلة
            </span>
            <h3 className="pt-3 text-2xl leading-[33px] font-bold text-white">
              حسابك هو بوابتك المباشرة
              <br />
              لصوتك الجامعي
            </h3>
            <p className="text-xs leading-[19.5px] text-[#cbd5e1]">
              بإنشاء حسابك ستتمكن من تقديم المقترحات البناءة، الشكاوى الأكاديمية والخدمية، ومتابعة ردود عمادات الكليات
              واللجان في بيئة رقمية مؤتمتة 100%.
            </p>
            <div className="flex flex-col gap-3.5 pt-5">
              <PanelCard
                icon="b03c8"
                iconBg="bg-emerald-500/20"
                title="تنبيهات فورية عبر الـ SMS والبريد"
                text="إشعار فوري عند إحالة الشكوى أو صدور قرار رسمي بالحل"
              />
              <PanelCard
                icon="58ca1"
                iconBg="bg-blue-400/20"
                title="إرفاق الوثائق والمستندات بمرونة"
                text="إمكانية رفع إثباتات ووصولات الرسوم وخطط المواد"
              />
              <PanelCard
                icon="222b8"
                iconBg="bg-amber-400/20"
                title="دعم تكريم المقترحات المتميزة"
                text="الأفكار الإبداعية تحال مباشرة لمجلس عمداء الجامعة"
              />
            </div>
          </div>
          <div className="relative mt-8 flex items-center justify-between border-t border-white/10 pt-8">
            <p className="font-poppins text-xs font-medium text-[#cbd5e1]">Al-Balqa Applied University</p>
            <p className="text-[11px] text-[#94a3b8]">بوابة شؤون المستفيدين الموحدة</p>
          </div>
        </>
      }
    >
      <div className="flex flex-col gap-2">
        <h2 className="pt-3 text-3xl leading-9 font-extrabold text-[#0f172a]">انضم إلى مجتمع البلقاء</h2>
        <p className="text-sm leading-[22.75px] text-[#64748b]">
          أنشئ حسابك الجامعي الموحد للمشاركة في تطوير البيئة التعليمية وتقديم مقترحاتك وتتبع شكواك بكل مرونة.
        </p>

        <fieldset className="flex flex-col gap-2 pt-4">
          <legend className="pb-2 text-xs font-bold text-[#334155]">نوع الحساب في الجامعة</legend>
          <div className="flex gap-2">
            {ACCOUNT_TYPES.map((type) => {
              const active = role === type.role;
              return (
                <label
                  key={type.role}
                  className={`flex flex-1 cursor-pointer flex-col items-center justify-center rounded-2xl px-3 py-3.5 text-center transition ${
                    active ? "border-2 border-[#0284c7] bg-blue-50/50" : "border border-[#e2e8f0] bg-white hover:border-slate-300"
                  }`}
                >
                  <input
                    type="radio"
                    name="accountType"
                    aria-label={type.title}
                    className="sr-only"
                    checked={active}
                    onChange={() => setRole(type.role)}
                  />
                  <span className="relative mb-1 size-5 overflow-hidden">
                    {type.vectors.map((v) => (
                      <span key={v.name} className={`absolute ${v.box}`}>
                        <span className={`absolute ${v.inner}`}>
                          <Icon name={v.name} className="size-full" />
                        </span>
                      </span>
                    ))}
                  </span>
                  <span className={`text-xs font-bold ${active ? "text-[#0d3880]" : "text-[#334155]"}`}>{type.title}</span>
                  <span className={`text-[10px] ${active ? "text-[#64748b]" : "text-[#94a3b8]"}`}>{type.subtitle}</span>
                </label>
              );
            })}
          </div>
        </fieldset>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4 pt-4">
          <div className="flex flex-col gap-4 sm:flex-row">
            <TextField label="الاسم الرباعي الكامل" icon="da845" name="fullName" placeholder="الاسم كما في الهوية الجامعية" />
            <TextField label="الرقم الجامعي / الوظيفي" icon="7d35f" name="universityId" placeholder="مثال: 202109845" dir="auto" />
          </div>
          <div className="flex flex-col gap-4 sm:flex-row">
            <label className="flex flex-1 flex-col gap-1.5">
              <span className="text-xs font-bold text-[#334155]">الكلية / الفرع</span>
              <span className={`${fieldBoxClass} relative`}>
                <Icon name="aeb65" className="ms-3.5" />
                <select name="faculty" required defaultValue="" className={`${inputClass} appearance-none text-xs`}>
                  <option value="" disabled>
                    اختر الكلية المعنية
                  </option>
                  {FACULTIES.map((f) => (
                    <option key={f}>{f}</option>
                  ))}
                </select>
                <Icon name="a762f" className="pointer-events-none me-3.5" />
              </span>
            </label>
            <TextField
              label="البريد الإلكتروني الجامعي"
              icon="16ac7"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="student@bau.edu.jo"
              dir="ltr"
            />
          </div>
          <div className="flex flex-col gap-4 sm:flex-row">
            <TextField label="رقم الهاتف المحمول" icon="c7298" name="phone" type="tel" placeholder="079 XXXXXXX" dir="ltr" required={false} />
            <TextField
              label="كلمة المرور"
              icon="a4206"
              name="password"
              type="password"
              autoComplete="new-password"
              placeholder="••••••••••••"
            />
          </div>

          <p className="flex items-center gap-2 rounded-xl bg-slate-100/60 p-2.5 text-[11px] text-[#64748b]">
            <Icon name="3a5f9" className="size-3.5" />
            يجب أن تحتوي كلمة المرور على 8 خانات على الأقل تتضمن أحرفاً وأرقاماً.
          </p>

          <label className="flex items-start gap-2.5 pt-1 text-xs leading-[16.5px] text-[#475569]">
            <input type="checkbox" required className="mt-0.5 size-3.5 accent-[#0284c7]" />
            <span>
              أوافق على <b className="text-[#0284c7]">ميثاق شرف الطالب</b> و
              <b className="text-[#0284c7]">سياسة الخصوصية واستخدام نظام الشكاوى</b> في جامعة البلقاء التطبيقية.
            </span>
          </label>

          <ErrorBox message={error} />

          <button
            type="submit"
            disabled={loading}
            className="flex w-full items-center justify-center gap-2 rounded-2xl bg-linear-to-l from-[#0d3880] to-[#157eee] px-6 py-3.5 text-sm font-bold text-white shadow-[0_10px_15px_-3px_rgba(21,126,238,0.25),0_4px_6px_-4px_rgba(21,126,238,0.25)] transition hover:brightness-110 disabled:opacity-70"
          >
            <Icon name="90a7c" />
            {loading ? "جارٍ إنشاء الحساب..." : "تأكيد وإنشاء الحساب الأكاديمي"}
          </button>
        </form>
      </div>

      <div className="mt-7 flex items-center justify-between border-t border-[#f1f5f9] pt-5 text-xs">
        <span className="text-[#475569]">مسجل بالفعل في النظام؟</span>
        <Link href="/login" className="flex items-center gap-1 font-bold text-[#0284c7] hover:underline">
          الانتقال لتسجيل الدخول
          <Icon name="6e3e1" className="size-3.5" />
        </Link>
      </div>
    </AuthShell>
  );
}
