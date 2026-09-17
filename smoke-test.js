// End-to-end API check. Needs the server running (npm start) and a SYSADMIN account:
//   ADMIN_EMAIL=... ADMIN_PASSWORD=... node smoke-test.js
const assert = require('assert');
const API = process.env.API_URL || 'http://localhost:5000';

async function call(path, { token, ...init } = {}) {
  const res = await fetch(API + path, {
    ...init,
    headers: { ...(typeof init.body === 'string' && { 'Content-Type': 'application/json' }), ...(token && { Authorization: `Bearer ${token}` }) }
  });
  return { status: res.status, body: await res.json().catch(() => null) };
}

(async () => {
  const email = `smoke${Date.now()}@bau.edu.jo`;
  const password = 'test1234';

  // Signup: SYSADMIN self-registration must be refused
  let r = await call('/api/auth/signup', { method: 'POST', body: JSON.stringify({ fullName: 'Smoke', email, password, role: 'SYSADMIN' }) });
  assert.equal(r.status, 400);
  r = await call('/api/auth/signup', { method: 'POST', body: JSON.stringify({ fullName: 'Smoke Test', email, password, universityId: `U${Date.now()}` }) });
  assert.equal(r.status, 201, JSON.stringify(r.body));

  r = await call('/api/auth/login', { method: 'POST', body: JSON.stringify({ identifier: email, password }) });
  assert.equal(r.status, 200);
  const student = r.body.token;

  // Create a request with an attachment (multipart)
  const form = new FormData();
  form.append('requestType', 'ACADEMIC_COMPLAINT');
  form.append('department', 'ACADEMIC_SECTION');
  form.append('details', 'smoke test details');
  form.append('attachments', new Blob(['%PDF-1.4'], { type: 'application/pdf' }), 'proof.pdf');
  r = await call('/api/requests', { method: 'POST', body: form, token: student });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const { id, referenceCode } = r.body.request;
  assert.equal(r.body.request.attachments.length, 1);

  r = await call(`/api/requests/track/${referenceCode}`);
  assert.deepEqual(r.body.timeline.map(s => s.status), ['done', 'active', 'pending', 'pending']);

  // Owner can add attachments later; unknown codes are rejected
  const more = new FormData();
  more.append('attachments', new Blob(['img'], { type: 'image/png' }), 'receipt.png');
  assert.equal((await call(`/api/requests/${referenceCode}/attachments`, { method: 'POST', body: more, token: student })).status, 201);
  assert.equal((await call(`/api/requests/NOPE-1/attachments`, { method: 'POST', body: more, token: student })).status, 404);
  r = await call(`/api/requests/track/${referenceCode}`);
  assert.equal(r.body.attachments.length, 2);

  // "My requests" lists only the caller's own requests
  r = await call('/api/requests/mine', { token: student });
  assert.deepEqual(r.body.map(x => x.id), [id]);
  assert.equal(r.body[0]._count.attachments, 2);
  assert.equal((await call('/api/requests/mine')).status, 401);

  // Students can't reach admin routes
  assert.equal((await call('/api/admin/requests', { token: student })).status, 403);
  assert.equal((await call('/api/admin/requests')).status, 401);

  if (!process.env.ADMIN_EMAIL) return console.log('✔ student flow OK (set ADMIN_EMAIL/ADMIN_PASSWORD to test admin flow)');

  r = await call('/api/auth/login', { method: 'POST', body: JSON.stringify({ identifier: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD }) });
  const admin = r.body.token;
  r = await call('/api/admin/requests', { token: admin });
  assert.ok(r.body.some(x => x.id === id));

  r = await call(`/api/admin/requests/${id}`, { method: 'PATCH', token: admin, body: JSON.stringify({ status: 'DECISION_MADE', priority: 'URGENT', note: 'تمت الموافقة' }) });
  assert.equal(r.status, 200, JSON.stringify(r.body));
  r = await call(`/api/requests/track/${referenceCode}`);
  assert.equal(r.body.priority, 'URGENT');
  assert.deepEqual(r.body.timeline.map(s => s.status), ['done', 'done', 'done', 'active']);
  assert.equal(r.body.timeline[3].noteBody, 'تمت الموافقة');

  await call(`/api/admin/requests/${id}`, { method: 'PATCH', token: admin, body: JSON.stringify({ status: 'CLOSED' }) });
  r = await call(`/api/requests/track/${referenceCode}`);
  assert.ok(r.body.timeline.every(s => s.status === 'done'));

  assert.equal((await call('/api/admin/requests/999999', { method: 'PATCH', token: admin, body: '{}' })).status, 404);

  // Quick actions: admin-only writes, public reads; test data is removed/restored afterwards
  const json = (method, body) => ({ method, token: admin, body: JSON.stringify(body) });
  assert.equal((await call('/api/admin/announcements', { ...json('POST', { title: 'x', body: 'y' }), token: student })).status, 403);
  assert.equal((await call('/api/admin/announcements', json('POST', { title: ' ', body: 'y' }))).status, 400);
  r = await call('/api/admin/announcements', json('POST', { title: 'تعميم تجريبي', body: 'نص التعميم' }));
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.ok((await call('/api/announcements')).body.some(a => a.id === r.body.id));
  assert.equal((await call(`/api/admin/announcements/${r.body.id}`, json('DELETE'))).status, 204);
  assert.equal((await call(`/api/admin/announcements/${r.body.id}`, json('DELETE'))).status, 404);

  const originalPolicy = (await call('/api/policy')).body.body;
  assert.equal((await call('/api/admin/policy', json('PUT', { body: 'سياسة تجريبية' }))).status, 200);
  assert.equal((await call('/api/policy')).body.body, 'سياسة تجريبية');
  await call('/api/admin/policy', json('PUT', { body: originalPolicy }));

  assert.equal((await call('/api/admin/meetings', json('POST', { title: 'اجتماع', location: 'قاعة', scheduledAt: '2000-01-01T10:00:00Z' }))).status, 400);
  r = await call('/api/admin/meetings', json('POST', { title: 'اجتماع', location: 'قاعة', scheduledAt: new Date(Date.now() + 86400000).toISOString() }));
  assert.equal(r.status, 201, JSON.stringify(r.body));
  assert.ok((await call('/api/admin/meetings', { token: admin })).body.some(m => m.id === r.body.id));
  assert.equal((await call(`/api/admin/meetings/${r.body.id}`, json('DELETE'))).status, 204);
  console.log('✔ student + admin flows OK');
})().catch(e => { console.error(e); process.exit(1); });
