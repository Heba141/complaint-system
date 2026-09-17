// Demo data for trying the project locally: an admin account, a few students and requests.
// Run after the backend is started (npm start):  npm run seed
require('dotenv').config();
const bcrypt = require('bcrypt');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();
const API = process.env.API_URL || `http://localhost:${process.env.PORT || 5000}`;

const ADMIN = { email: 'admin@bau.edu.jo', password: 'admin1234', fullName: 'د. خالد العتيبي' };
const STUDENT_PASSWORD = 'student123';
const STUDENTS = [
  { fullName: 'أحمد محمد السالم', email: 'ahmad@bau.edu.jo', universityId: '202109845', faculty: 'كلية الأمير عبدالله بن غازي لتكنولوجيا المعلومات' },
  { fullName: 'سارة إبراهيم الشمري', email: 'sara@bau.edu.jo', universityId: '202004411', faculty: 'كلية الهندسة التكنولوجية' },
  { fullName: 'ريان خالد القحطاني', email: 'rayan@bau.edu.jo', universityId: '202201234', faculty: 'كلية الطب' }
];
// [student index, type, department, details, admin decision]
const REQUESTS = [
  [0, 'ACADEMIC_COMPLAINT', 'ACADEMIC_SECTION', 'طلب معادلة مادة دراسية وتأخر رصد الدرجة للفصل الماضي', { priority: 'URGENT', status: 'UNDER_REVIEW' }],
  [1, 'FINANCIAL_COMPLAINT', 'FINANCIAL_SECTION', 'مشكلة في تأكيد السداد للرسوم الفصلية عبر إي فواتيركم', { priority: 'MID' }],
  [2, 'DEVELOPMENT_SUGGESTION', 'REGISTRATION_STUDENT_AFFAIRS', 'اقتراح تمديد ساعات عمل المكتبة المركزية خلال فترة الامتحانات', { status: 'CLOSED', note: 'تمت الموافقة على الاقتراح وسيُطبق من الفصل القادم' }],
  [0, 'ACADEMIC_COMPLAINT', 'ACADEMIC_SECTION', 'طلب إعادة تصحيح اختبار منتصف الفصل لمادة الخوارزميات', { priority: 'URGENT' }],
  [1, 'SERVICE_COMPLAINT', 'REGISTRATION_STUDENT_AFFAIRS', 'تأخر إصدار البطاقة الجامعية رغم مراجعة القسم عدة مرات', {}],
  [2, 'FINANCIAL_COMPLAINT', 'FINANCIAL_SECTION', 'عدم احتساب المنحة الدراسية في كشف الرسوم', { status: 'DECISION_MADE', note: 'تمت مراجعة كشف الرسوم وسيتم تعديل الرصيد' }]
];

async function call(path, { method, token, json, form, allowFailure = false } = {}) {
  const res = await fetch(API + path, {
    method: method || (json || form ? 'POST' : 'GET'),
    headers: { ...(json && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }) },
    body: json ? JSON.stringify(json) : form
  });
  const body = await res.json().catch(() => null);
  if (!res.ok && !allowFailure) throw new Error(`${path}: ${res.status} ${JSON.stringify(body)}`);
  return body;
}

const login = async (identifier, password) => (await call('/api/auth/login', { json: { identifier, password } })).token;

(async () => {
  try {
    await fetch(API);
  } catch {
    throw new Error(`الـ backend مش شغّال على ${API}. شغّله أولاً بـ npm start ثم أعد تشغيل npm run seed`);
  }

  // The admin can't sign up through the API (by design), so it's created directly in the database
  await prisma.user.upsert({
    where: { email: ADMIN.email },
    update: { role: 'SYSADMIN' },
    create: { fullName: ADMIN.fullName, email: ADMIN.email, universityId: 'ADMIN-1', faculty: 'عمادة القبول والتسجيل', role: 'SYSADMIN', passwordHash: await bcrypt.hash(ADMIN.password, 10) }
  });
  const adminToken = await login(ADMIN.email, ADMIN.password);

  const tokens = [];
  for (const student of STUDENTS) {
    await call('/api/auth/signup', { json: { ...student, password: STUDENT_PASSWORD }, allowFailure: true }); // fails if it already exists
    tokens.push(await login(student.email, STUDENT_PASSWORD));
  }

  const existing = await call('/api/admin/requests', { token: adminToken });
  if (existing.length) {
    console.log(`قاعدة البيانات فيها ${existing.length} طلب مسبقاً، تم تخطي إنشاء الطلبات التجريبية.`);
  } else {
    for (const [studentIndex, requestType, department, details, decision] of REQUESTS) {
      const form = new FormData();
      Object.entries({ requestType, department, details }).forEach(([k, v]) => form.append(k, v));
      const { request } = await call('/api/requests', { token: tokens[studentIndex], form });
      if (Object.keys(decision).length) {
        await call(`/api/admin/requests/${request.id}`, { method: 'PATCH', token: adminToken, json: decision });
      }
    }
    await call('/api/admin/announcements', {
      token: adminToken,
      json: { title: 'تمديد فترة تقديم طلبات الاعتراض', body: 'تم تمديد فترة تقديم طلبات الاعتراض على العلامات حتى نهاية الأسبوع القادم.' }
    });
    console.log(`تم إنشاء ${REQUESTS.length} طلبات تجريبية وتعميم واحد.`);
  }

  console.log('\nالحسابات الجاهزة:');
  console.log(`  مشرف: ${ADMIN.email} / ${ADMIN.password}`);
  STUDENTS.forEach((s) => console.log(`  طالب: ${s.email} / ${STUDENT_PASSWORD}`));
})()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
