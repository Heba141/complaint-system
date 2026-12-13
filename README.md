# نظام الشكاوى والمقترحات — جامعة البلقاء التطبيقية

- **Backend**: Express + Prisma + PostgreSQL (`server.js`)
- **Frontend**: Next.js + Tailwind (`frontend/frontend`)، مبني على تصميم الـ Figma

## التشغيل السريع

**المتطلبات:** [Node.js 20 أو أحدث](https://nodejs.org). لا حاجة لتثبيت PostgreSQL.

افتح **ثلاث نوافذ Terminal** داخل مجلد المشروع:

**النافذة 1: قاعدة البيانات** (اتركها مفتوحة)
```bash
npx prisma dev
```

**النافذة 2: الـ Backend** على المنفذ 5000 (اتركها مفتوحة)
```bash
cp .env.example .env
npm install
npx prisma db push
npm start
```
> على Windows (CMD) استخدم `copy .env.example .env` بدل `cp`.

**النافذة 3: البيانات التجريبية ثم الـ Frontend** على المنفذ 3000
```bash
npm run seed
cd frontend/frontend
npm install
npm run dev
```

ثم افتح **http://localhost:3000**

### الحسابات التجريبية
| الدور | البريد | كلمة المرور |
|---|---|---|
| مشرف | `admin@bau.edu.jo` | `admin1234` |
| طالب | `ahmad@bau.edu.jo` | `student123` |
| طالب | `sara@bau.edu.jo` | `student123` |
| طالب | `rayan@bau.edu.jo` | `student123` |

### اللغة
الواجهة عربية وإنجليزية. زر التبديل `عربي | English` موجود في هيدر كل صفحة، وبيقلب الاتجاه (RTL ⇄ LTR) والخط كمان. الاختيار بينحفظ في cookie فبيضل محفوظ بعد إعادة التحميل.

كل النصوص في ملف واحد: [`frontend/frontend/lib/dictionary.ts`](frontend/frontend/lib/dictionary.ts) — لتعديل أي صياغة عدّل من هناك. المحتوى اللي بيكتبه المستخدمون (تفاصيل الطلبات، التعميمات، نص السياسات) بيظهر كما أُدخل ولا يُترجم.

### ملاحظات
- **PostgreSQL مثبت على جهازك؟** ضع رابطه في `DATABASE_URL` داخل `.env` بدل `prisma dev`.
- **حساب مشرف إضافي:** التسجيل من الواجهة يسمح فقط بطالب / هيئة تدريسية / موظف. سجّل حساباً ثم غيّر `role` إلى `SYSADMIN` عبر `npx prisma studio`.
- **الـ backend على عنوان آخر؟** شغّل الـ frontend مع `NEXT_PUBLIC_API_URL=http://host:5000`.
- **قاعدة بيانات قديمة من النسخة السابقة:** أمر `npx prisma db push` سيطلب تأكيد حذف جدول `Complaint` القديم.

### Docker
> لم يتم تجربته بعد؛ الطريقة المجرّبة هي التشغيل السريع أعلاه.
```bash
docker compose up --build
```

## الصفحات
| المسار | الوصف |
|---|---|
| `/login`, `/signup` | الدخول وإنشاء الحساب |
| `/requests` | طلباتي: الصفحة الرئيسية للطالب بعد الدخول |
| `/requests/new` → `/requests/new/details` | تقديم طلب (النوع والقسم، ثم التفاصيل والمرفقات) |
| `/track?ref=DEMO-12345` | تتبع مسار الطلب |
| `/admin` | لوحة المشرف (SYSADMIN): الطلبات، التعميمات، الشروط، اجتماعات اللجنة |
| `/analytics` | الإحصائيات (SYSADMIN) |

## الـ API
| Method | Path | Auth |
|---|---|---|
| POST | `/api/auth/signup` · `/api/auth/login` | — |
| GET | `/api/auth/me` | token |
| POST | `/api/requests` (multipart: `requestType`, `department`, `details`, `attachments[]`) | token |
| GET | `/api/requests/mine` | token |
| POST | `/api/requests/:refCode/attachments` | صاحب الطلب |
| GET | `/api/requests/track/:refCode` | — |
| GET | `/api/analytics` | token |
| GET | `/api/admin/requests` | SYSADMIN |
| PATCH | `/api/admin/requests/:id` (`status`, `priority`, `note`) | SYSADMIN |
| GET | `/api/announcements` · `/api/policy` | — |
| POST / DELETE | `/api/admin/announcements` · `/api/admin/announcements/:id` | SYSADMIN |
| PUT | `/api/admin/policy` | SYSADMIN |
| GET / POST / DELETE | `/api/admin/meetings` · `/api/admin/meetings/:id` | SYSADMIN |

## اختبار
مع تشغيل الـ backend:
```bash
ADMIN_EMAIL=... ADMIN_PASSWORD=... node smoke-test.js
```
