require('dotenv').config();
const express = require('express');
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const crypto = require('crypto');
const path = require('path');
const multer = require('multer');
const { JWT_SECRET, authenticateToken, authorizeRoles } = require('./src/middleware/authMiddleware');

const prisma = new PrismaClient();
const app = express();

// ==========================================
// CRITICAL MIDDLEWARES (Must be at the top)
// ==========================================
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cors());
app.use('/uploads', express.static('uploads'));

app.use((req, res, next) => {
  console.log(`[INCOMING REQUEST] Method: ${req.method} | URL: ${req.url}`);
  next();
});

const upload = multer({
  storage: multer.diskStorage({
    destination: 'uploads/',
    filename: (req, file, cb) => cb(null, crypto.randomUUID() + path.extname(file.originalname))
  }),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => cb(null, /^image\/|^application\/pdf$/.test(file.mimetype))
});

const SIGNUP_ROLES = ['STUDENT', 'FACULTY', 'STAFF'];
const STATUSES = ['RECEIVED', 'UNDER_REVIEW', 'DECISION_MADE', 'CLOSED'];
const PRIORITIES = ['URGENT', 'MID', 'NORMAL'];
// Timeline step that is "active" for each status (5 = all steps done)
const ACTIVE_STEP = { RECEIVED: 2, UNDER_REVIEW: 2, DECISION_MADE: 4, CLOSED: 5 };

const text = value => String(value ?? '').trim();
// Forwards async errors to the JSON error handler at the bottom
const route = handler => (req, res, next) => handler(req, res).catch(next);
const adminOnly = [authenticateToken, authorizeRoles('SYSADMIN')];
const notFound = res => res.status(404).json({ error: 'العنصر غير موجود' });

// ==========================================
// 1. AUTHENTICATION ROUTES
// ==========================================

app.post('/api/auth/signup', async (req, res) => {
  try {
    const fullName = req.body.fullName || req.body.name;
    const { email, phone, password, role } = req.body;
    let { universityId, faculty } = req.body;

    if (!fullName || !email || !password) {
      return res.status(400).json({ error: 'الاسم والبريد الإلكتروني وكلمة المرور حقول مطلوبة' });
    }
    if (role && !SIGNUP_ROLES.includes(role)) {
      return res.status(400).json({ error: 'نوع الحساب غير صالح' });
    }

    // Fallback if universityId is missing
    if (!universityId) {
      universityId = email.split('@')[0] + '-' + Date.now();
    }

    // Fallback if faculty is missing from frontend form
    if (!faculty) {
      faculty = 'كلية تكنولوجيا المعلومات'; // Default fallback value
    }

    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [
          { email },
          { universityId }
        ]
      }
    });

    if (existingUser) {
      return res.status(400).json({ error: 'البريد الإلكتروني أو الرقم الجامعي مسجل مسبقاً' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const newUser = await prisma.user.create({
      data: {
        fullName,
        universityId,
        faculty,
        email,
        phone: phone || null,
        passwordHash,
        role: role || 'STUDENT'
      }
    });

    return res.status(201).json({ message: 'تم إنشاء الحساب بنجاح', userId: newUser.id });
  } catch (error) {
    console.error("Signup Error:", error);
    return res.status(500).json({ error: 'حدث خطأ أثناء إنشاء الحساب الخادم الداخلي' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, identifier, password } = req.body;
    const loginKey = email || identifier;

    if (!loginKey || !password) {
      return res.status(400).json({ error: 'يرجى إدخال بيانات تسجيل الدخول' });
    }

    const user = await prisma.user.findFirst({
      where: { OR: [{ email: loginKey }, { universityId: loginKey }] }
    });

    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ error: 'بيانات تسجيل الدخول غير صحيحة' });
    }

    const token = jwt.sign({ userId: user.id, role: user.role }, JWT_SECRET, { expiresIn: '1d' });
    return res.json({ message: 'تم تسجيل الدخول بنجاح', token, role: user.role, fullName: user.fullName });
  } catch (error) {
    console.error("Login Error:", error);
    return res.status(500).json({ error: 'خطأ في عملية تسجيل الدخول' });
  }
});

app.get('/api/auth/me', authenticateToken, async (req, res) => {
  try {
    const userId = req.user.userId || req.user.id;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        fullName: true,
        email: true,
        universityId: true,
        faculty: true,
        phone: true,
        role: true,
        createdAt: true
      }
    });

    if (!user) {
      return res.status(404).json({ error: 'المستخدم غير موجود في النظام' });
    }

    return res.status(200).json({
      success: true,
      user
    });
  } catch (error) {
    console.error("Profile Fetch Error:", error);
    return res.status(500).json({ error: 'خطأ في جلب بيانات الملف الشخصي' });
  }
});

// ==========================================
// 2. REQUEST ROUTES
// ==========================================
app.post('/api/requests', authenticateToken, upload.array('attachments', 5), async (req, res) => {
  try {
    const { requestType, department, details } = req.body;
    if (!requestType || !department || !details) {
      return res.status(400).json({ error: 'نوع الطلب والقسم والتفاصيل حقول مطلوبة' });
    }

    const data = {
      userId: req.user.userId || req.user.id,
      requestType,
      department,
      details,
      status: 'RECEIVED',
      timeline: {
        create: [
          { stepNumber: 1, title: 'تم استلام الطلب', description: 'تم تسجيل الطلب في قاعدة البيانات الأكاديمية بنجاح.', status: 'done' },
          { stepNumber: 2, title: 'قيد المراجعة والتدقيق', description: 'يتم مراجعة الطلب حالياً من قبل القسم المختص.', status: 'active', noteAuthor: 'مسجل الكلية • وحدة القبول', noteBody: 'تم تحويل الملف وجار التحقق من البيانات الأكاديمية.' },
          { stepNumber: 3, title: 'اتخاذ القرار والحل', description: 'صدور التقرير النهائي للطلب.', status: 'pending' },
          { stepNumber: 4, title: 'اعتماد عمادة القبول والتسجيل والإغلاق', description: 'إصدار وثيقة الإجراء النهائية.', status: 'pending' }
        ]
      },
      attachments: {
        create: (req.files || []).map(f => ({ fileUrl: `/uploads/${f.filename}`, fileName: f.originalname }))
      }
    };

    // Random reference code; retry on the rare unique-constraint collision
    for (let attempt = 1; ; attempt++) {
      try {
        const newRequest = await prisma.request.create({
          data: { ...data, referenceCode: `DEMO-${crypto.randomInt(1000, 100000)}` },
          include: { timeline: true, attachments: true }
        });
        return res.status(201).json({ message: 'تم إرسال الطلب بنجاح', request: newRequest });
      } catch (error) {
        if (error.code !== 'P2002' || attempt === 5) throw error;
      }
    }
  } catch (error) {
    console.error("Request Creation Error:", error);
    return res.status(500).json({ error: 'تعذر حفظ الطلب في النظام' });
  }
});

// Requests submitted by the logged-in user ("طلباتي")
app.get('/api/requests/mine', authenticateToken, route(async (req, res) => {
  const requests = await prisma.request.findMany({
    where: { userId: req.user.userId },
    include: {
      timeline: { orderBy: { stepNumber: 'asc' } },
      _count: { select: { attachments: true } }
    },
    orderBy: { createdAt: 'desc' }
  });
  res.json(requests);
}));

app.get('/api/requests/track/:refCode', async (req, res) => {
  try {
    const request = await prisma.request.findUnique({
      where: { referenceCode: req.params.refCode },
      include: {
        timeline: { orderBy: { stepNumber: 'asc' } },
        attachments: true,
        user: { select: { fullName: true, faculty: true } }
      }
    });

    if (!request) return res.status(404).json({ error: 'الرمز المرجعي غير موجود في النظام' });
    return res.json(request);
  } catch (error) {
    console.error("Tracking Error:", error);
    return res.status(500).json({ error: 'خطأ في جلب بيانات التتبع' });
  }
});

// Owner adds more attachments to an existing request
app.post('/api/requests/:refCode/attachments', authenticateToken, upload.array('attachments', 5), async (req, res) => {
  try {
    const request = await prisma.request.findUnique({ where: { referenceCode: req.params.refCode } });
    if (!request || request.userId !== req.user.userId) {
      return res.status(404).json({ error: 'الرمز المرجعي غير موجود في النظام' });
    }
    if (!req.files?.length) return res.status(400).json({ error: 'يرجى اختيار ملف واحد على الأقل' });

    await prisma.attachment.createMany({
      data: req.files.map(f => ({ requestId: request.id, fileUrl: `/uploads/${f.filename}`, fileName: f.originalname }))
    });
    return res.status(201).json({ message: 'تم رفع المرفقات بنجاح' });
  } catch (error) {
    console.error("Attachment Upload Error:", error);
    return res.status(500).json({ error: 'تعذر رفع المرفقات' });
  }
});

app.get('/api/analytics', authenticateToken, async (req, res) => {
  try {
    const totalRequests = await prisma.request.count();
    const complaintsCount = await prisma.request.count({
      where: { requestType: { in: ['ACADEMIC_COMPLAINT', 'FINANCIAL_COMPLAINT', 'SERVICE_COMPLAINT'] } }
    });
    const suggestionsCount = await prisma.request.count({
      where: { requestType: 'DEVELOPMENT_SUGGESTION' }
    });

    const academicCount = await prisma.request.count({ where: { department: 'ACADEMIC_SECTION' } });
    const financialCount = await prisma.request.count({ where: { department: 'FINANCIAL_SECTION' } });
    const registrationCount = await prisma.request.count({ where: { department: 'REGISTRATION_STUDENT_AFFAIRS' } });

    return res.json({
      kpi: { totalRequests, complaintsCount, suggestionsCount },
      distribution: { academicCount, financialCount, registrationCount }
    });
  } catch (error) {
    console.error("Analytics Error:", error);
    return res.status(500).json({ error: 'فشل استرجاع الإحصائيات' });
  }
});

app.get('/api/admin/requests', authenticateToken, authorizeRoles('SYSADMIN'), async (req, res) => {
  try {
    // ponytail: returns every request, dashboard filters/paginates client-side; add server paging if volume grows
    const requests = await prisma.request.findMany({
      include: {
        user: { select: { fullName: true, faculty: true, role: true } },
        attachments: true
      },
      orderBy: { createdAt: 'desc' }
    });
    return res.json(requests);
  } catch (error) {
    console.error("Admin Fetch Error:", error);
    return res.status(500).json({ error: 'فشل تحميل الطلبات الإدارية' });
  }
});

app.patch('/api/admin/requests/:id', authenticateToken, authorizeRoles('SYSADMIN'), async (req, res) => {
  try {
    const id = Number(req.params.id);
    const { status, priority, note } = req.body;
    if ((status && !STATUSES.includes(status)) || (priority && !PRIORITIES.includes(priority))) {
      return res.status(400).json({ error: 'قيمة الحالة أو الأولوية غير صالحة' });
    }

    const existing = Number.isInteger(id) && await prisma.request.findUnique({ where: { id } });
    if (!existing) return res.status(404).json({ error: 'الطلب غير موجود' });

    const active = ACTIVE_STEP[status || existing.status] || 2;
    const ops = [prisma.request.update({ where: { id }, data: { status, priority } })];
    if (status) {
      ops.push(
        prisma.timelineStep.updateMany({ where: { requestId: id, stepNumber: { lt: active } }, data: { status: 'done' } }),
        prisma.timelineStep.updateMany({ where: { requestId: id, stepNumber: active }, data: { status: 'active' } }),
        prisma.timelineStep.updateMany({ where: { requestId: id, stepNumber: { gt: active } }, data: { status: 'pending' } })
      );
    }
    if (note) {
      const admin = await prisma.user.findUnique({ where: { id: req.user.userId } });
      ops.push(prisma.timelineStep.updateMany({
        where: { requestId: id, stepNumber: Math.min(active, 4) },
        data: { noteAuthor: admin?.fullName || 'الإدارة', noteBody: note }
      }));
    }

    const [updated] = await prisma.$transaction(ops);
    return res.json({ message: 'تم تحديث الطلب بنجاح', request: updated });
  } catch (error) {
    console.error("Admin Update Error:", error);
    return res.status(500).json({ error: 'تعذر تحديث الطلب' });
  }
});

// ==========================================
// 3. ANNOUNCEMENTS, POLICY & MEETINGS (admin quick actions)
// ==========================================
const DEFAULT_POLICY = [
  '1. تُقدَّم الشكوى باسم مقدمها الحقيقي وتتعلق بمصلحة مباشرة له.',
  '2. يجب أن تتضمن الشكوى وقائع محددة، مع إرفاق المستندات الداعمة إن وجدت.',
  '3. تتم مراجعة الطلبات خلال 48 ساعة عمل من تاريخ تقديمها.',
  '4. تُعامل جميع الشكاوى بسرية تامة، ولا يترتب على تقديمها أي ضرر لمقدمها.',
  '5. يحق للجامعة رفض الشكاوى الكيدية أو المكررة.'
].join('\n');


app.get('/api/announcements', route(async (req, res) => {
  res.json(await prisma.announcement.findMany({ orderBy: { createdAt: 'desc' }, take: 5 }));
}));

app.post('/api/admin/announcements', ...adminOnly, route(async (req, res) => {
  const title = text(req.body.title);
  const body = text(req.body.body);
  if (!title || !body) return res.status(400).json({ error: 'عنوان التعميم ونصه مطلوبان' });

  const admin = await prisma.user.findUnique({ where: { id: req.user.userId } });
  const announcement = await prisma.announcement.create({ data: { title, body, author: admin?.fullName || 'الإدارة' } });
  res.status(201).json(announcement);
}));

app.delete('/api/admin/announcements/:id', ...adminOnly, route(async (req, res) => {
  const { count } = await prisma.announcement.deleteMany({ where: { id: Number(req.params.id) || 0 } });
  count ? res.status(204).end() : notFound(res);
}));

app.get('/api/policy', route(async (req, res) => {
  const policy = await prisma.setting.findUnique({ where: { key: 'complaints_policy' } });
  res.json({ body: policy?.value ?? DEFAULT_POLICY, updatedAt: policy?.updatedAt ?? null });
}));

app.put('/api/admin/policy', ...adminOnly, route(async (req, res) => {
  const body = text(req.body.body);
  if (!body) return res.status(400).json({ error: 'نص الشروط والسياسات مطلوب' });

  const policy = await prisma.setting.upsert({
    where: { key: 'complaints_policy' },
    update: { value: body },
    create: { key: 'complaints_policy', value: body }
  });
  res.json({ body: policy.value, updatedAt: policy.updatedAt });
}));

app.get('/api/admin/meetings', ...adminOnly, route(async (req, res) => {
  const meetings = await prisma.meeting.findMany({
    where: { scheduledAt: { gte: new Date(Date.now() - 2 * 60 * 60 * 1000) } },
    orderBy: { scheduledAt: 'asc' }
  });
  res.json(meetings);
}));

app.post('/api/admin/meetings', ...adminOnly, route(async (req, res) => {
  const title = text(req.body.title);
  const location = text(req.body.location);
  const scheduledAt = new Date(req.body.scheduledAt);
  if (!title || !location || isNaN(scheduledAt)) {
    return res.status(400).json({ error: 'عنوان الاجتماع وموعده ومكانه مطلوبة' });
  }
  if (scheduledAt < new Date()) return res.status(400).json({ error: 'لا يمكن جدولة اجتماع في وقت سابق' });

  const meeting = await prisma.meeting.create({ data: { title, location, scheduledAt, agenda: text(req.body.agenda) } });
  res.status(201).json(meeting);
}));

app.delete('/api/admin/meetings/:id', ...adminOnly, route(async (req, res) => {
  const { count } = await prisma.meeting.deleteMany({ where: { id: Number(req.params.id) || 0 } });
  count ? res.status(204).end() : notFound(res);
}));

// Errors as JSON instead of an HTML page; internal details stay in the server log
app.use((err, req, res, next) => {
  console.error(err);
  const badRequest = err instanceof multer.MulterError || err.status === 400;
  res.status(badRequest ? 400 : 500).json({ error: badRequest ? err.message : 'حدث خطأ في الخادم' });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server is running successfully on port ${PORT}`);
});
