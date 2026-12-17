require('dotenv').config();
const bcrypt = require('bcrypt');
const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();
const API = process.env.API_URL || `http://localhost:${process.env.PORT || 5000}`;

const ADMIN = { email: 'admin@bau.edu.jo', password: 'admin1234', fullName: 'د. خالد العتيبي' };
const STUDENT_PASSWORD = 'student123';
const SUPERVISOR_PASSWORD = 'supervisor123';

const STUDENTS = [
  { fullName: 'أحمد محمد السالم', email: 'ahmad@bau.edu.jo', universityId: '202109845', faculty: 'كلية الأمير عبدالله بن غازي لتكنولوجيا المعلومات' },
  { fullName: 'سارة إبراهيم الشمري', email: 'sara@bau.edu.jo', universityId: '202004411', faculty: 'كلية الهندسة التكنولوجية' },
  { fullName: 'ريان خالد القحطاني', email: 'rayan@bau.edu.jo', universityId: '202201234', faculty: 'كلية الطب' }
];

async function seedHierarchy() {
  console.log('Seeding BAU Hierarchy...');
  
  // 1. University Level
  const university = await prisma.orgUnit.upsert({
    where: { id: 1 },
    update: {},
    create: { name: 'جامعة البلقاء التطبيقية', type: 'UNIVERSITY' }
  });

  // 2. Vice Presidents
  const vpAcademic = await prisma.orgUnit.create({
    data: { name: 'نائب الرئيس للشؤون الأكاديمية', type: 'ADMIN_UNIT', parentId: university.id }
  });

  const vpAdmin = await prisma.orgUnit.create({
    data: { name: 'نائب الرئيس للشؤون الإدارية', type: 'ADMIN_UNIT', parentId: university.id }
  });

  // 3. Faculties
  const itFaculty = await prisma.orgUnit.create({
    data: { name: 'كلية الأمير عبدالله بن غازي لتكنولوجيا المعلومات', type: 'FACULTY', parentId: vpAcademic.id }
  });

  const engineeringFaculty = await prisma.orgUnit.create({
    data: { name: 'كلية الهندسة التكنولوجية', type: 'FACULTY', parentId: vpAcademic.id }
  });

  // 4. Departments
  const csDept = await prisma.orgUnit.create({
    data: { name: 'قسم علوم الحاسوب', type: 'DEPARTMENT', parentId: itFaculty.id }
  });

  const softwareDept = await prisma.orgUnit.create({
    data: { name: 'قسم هندسة البرمجيات', type: 'DEPARTMENT', parentId: itFaculty.id }
  });

  console.log('Hierarchy Seeded.');
  return { university, itFaculty, engineeringFaculty, csDept, softwareDept };
}

async function seedSupervisors(units) {
  console.log('Seeding Supervisors...');
  const { university, itFaculty, engineeringFaculty, csDept, softwareDept } = units;

  const supervisors = [
    { fullName: 'أ.د. أحمد الزعبي', email: 'president@bau.edu.jo', role: 'SUPERVISOR', positionTitle: 'رئيس الجامعة', hierarchyLevel: 1, orgUnitId: university.id },
    { fullName: 'د. ليلى السالم', email: 'dean.it@bau.edu.jo', role: 'SUPERVISOR', positionTitle: 'عميد كلية تكنولوجيا المعلومات', hierarchyLevel: 2, orgUnitId: itFaculty.id },
    { fullName: 'د. محمد القضاة', email: 'dean.eng@bau.edu.jo', role: 'SUPERVISOR', positionTitle: 'عميد كلية الهندسة', hierarchyLevel: 2, orgUnitId: engineeringFaculty.id },
    { fullName: 'د. سامي الرواشدة', email: 'head.cs@bau.edu.jo', role: 'SUPERVISOR', positionTitle: 'رئيس قسم علوم الحاسوب', hierarchyLevel: 3, orgUnitId: csDept.id },
    { fullName: 'د. ريما العبداللات', email: 'head.sw@bau.edu.jo', role: 'SUPERVISOR', positionTitle: 'رئيس قسم هندسة البرمجيات', hierarchyLevel: 3, orgUnitId: softwareDept.id }
  ];

  for (const s of supervisors) {
    await prisma.user.upsert({
      where: { email: s.email },
      update: s,
      create: { ...s, passwordHash: await bcrypt.hash(SUPERVISOR_PASSWORD, 10), universityId: `SUP-${Math.random().toString(36).substr(2, 5).toUpperCase()}` }
    });
  }
  console.log('Supervisors Seeded.');
}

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
    const units = await seedHierarchy();
    await seedSupervisors(units);

    // The admin can't sign up through the API (by design), so it's created directly in the database
    await prisma.user.upsert({
      where: { email: ADMIN.email },
      update: { role: 'SYSADMIN' },
      create: { fullName: ADMIN.fullName, email: ADMIN.email, universityId: 'ADMIN-1', faculty: 'عمادة القبول والتسجيل', role: 'SYSADMIN', passwordHash: await bcrypt.hash(ADMIN.password, 10) }
    });

    console.log('\nSeed process complete.');
    console.log('Accounts:');
    console.log(`  Admin: ${ADMIN.email} / ${ADMIN.password}`);
    console.log(`  Supervisor (Dean IT): dean.it@bau.edu.jo / ${SUPERVISOR_PASSWORD}`);
    console.log(`  Supervisor (Head CS): head.cs@bau.edu.jo / ${SUPERVISOR_PASSWORD}`);
  } catch (e) {
    console.error(e.message);
    process.exitCode = 1;
  } finally {
    await prisma.$disconnect();
  }
})();
