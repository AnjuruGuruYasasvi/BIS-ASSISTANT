import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApiApp } from '../server/app.ts';
import { getDb, resetDbForTests } from '../server/db.ts';
import { retrieveRegulatoryContext } from '../server/rag.ts';

let server: http.Server;
let baseUrl = '';
const originalGeminiKey = process.env.GEMINI_API_KEY;

async function reqJson(urlPath: string, options: RequestInit = {}) {
  const res = await fetch(`${baseUrl}${urlPath}`, options);
  const data = await res.json();
  return { status: res.status, data };
}

beforeAll(async () => {
  process.env.DB_PATH = ':memory:';
  delete process.env.GEMINI_API_KEY;
  resetDbForTests();
  getDb(':memory:');
  const app = createApiApp();
  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      if (addr && typeof addr === 'object') {
        baseUrl = `http://127.0.0.1:${addr.port}`;
      }
      resolve();
    });
  });
});

afterAll(async () => {
  if (originalGeminiKey !== undefined) {
    process.env.GEMINI_API_KEY = originalGeminiKey;
  }
  server.closeAllConnections?.();
  await new Promise<void>((resolve) => {
    server.close(() => resolve());
  });
  resetDbForTests();
});

describe('BIS MITRA Full-Stack API & Compliance Flow', () => {
  it('supports signup, login, duplicate guard, password reset, and guest session', async () => {
    // 1. Signup
    const signupRes = await reqJson('/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Test Engineer',
        email: 'engineer@example.com',
        password: 'password123',
        confirmPassword: 'password123',
      }),
    });
    expect(signupRes.status).toBe(201);
    expect(signupRes.data.user.name).toBe('Test Engineer');
    expect(typeof signupRes.data.token).toBe('string');

    // 2. Duplicate signup rejected
    const dupRes = await reqJson('/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Test Engineer',
        email: 'engineer@example.com',
        password: 'password123',
        confirmPassword: 'password123',
      }),
    });
    expect(dupRes.status).toBe(409);

    // 3. Forgot password & reset password
    const forgotRes = await reqJson('/api/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'engineer@example.com' }),
    });
    expect(forgotRes.status).toBe(200);
    expect(typeof forgotRes.data.resetToken).toBe('string');

    const resetRes = await reqJson('/api/auth/reset-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        resetToken: forgotRes.data.resetToken,
        newPassword: 'updatedPassword123',
        confirmPassword: 'updatedPassword123',
      }),
    });
    expect(resetRes.status).toBe(200);
    expect(resetRes.data.message).toContain('Password Updated Successfully');

    // 4. Login with new password
    const loginRes = await reqJson('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'engineer@example.com',
        password: 'updatedPassword123',
      }),
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.data.user.email).toBe('engineer@example.com');

    // 5. Guest login
    const guestRes = await reqJson('/api/auth/guest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    expect(guestRes.status).toBe(200);
    expect(guestRes.data.user.name).toBe('Guest User');
    expect(guestRes.data.user.isGuest).toBe(true);
  });

  it('finds Mobile Phone BIS CRS standards accurately', async () => {
    const res = await reqJson('/api/standards/search?q=Mobile%20Phone');
    expect(res.status).toBe(200);
    const isNumbers = res.data.results.map((r: { isNumber: string }) => r.isNumber);
    expect(isNumbers).toContain('IS 13252 (Part 1) : 2010');
    expect(isNumbers).toContain('IS 16333 (Part 3) : 2022');
  });

  it('retrieves Mobile Phone standards in RAG context', () => {
    const ctx = retrieveRegulatoryContext('what is the BIS compliance of a mobile phone?');
    expect(ctx.standards.length).toBeGreaterThanOrEqual(2);
    expect(ctx.citations.some((c) => c.includes('13252'))).toBe(true);
    expect(ctx.citations.some((c) => c.includes('16333'))).toBe(true);
  });

  it('runs sample Mobile Phone compliance audit returning 78 / 100 and 2 PASS + 2 GAP findings', async () => {
    const auditRes = await reqJson('/api/compliance/audit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        productName: 'Mobile Phone',
        useSample: true,
        standardIds: [1, 2],
      }),
    });
    expect(auditRes.status).toBe(200);
    expect(auditRes.data.readinessScore).toBe(78);
    expect(auditRes.data.statusLabel).toBe('Readiness Score — Minor Gaps Found');
    expect(auditRes.data.findings).toHaveLength(4);
    expect(auditRes.data.findings.filter((f: { status: string }) => f.status === 'PASS')).toHaveLength(2);
    expect(auditRes.data.findings.filter((f: { status: string }) => f.status === 'GAP')).toHaveLength(2);
  });

  it('evaluates uploaded custom test report files via multipart/form-data', async () => {
    const form = new FormData();
    form.append('productName', 'Mobile Phone');
    form.append(
      'file',
      new Blob(
        [
          'IS 13252 (Part 1) Clause 2.9 & 4.5 thermal safety PASS. SAR 1.15 W/kg PASS. IS 16333 (Part 3) 22 languages verified. NABL valid R-Number standard mark e-label ready.',
        ],
        { type: 'text/plain' }
      ),
      'custom_mobile_report.txt'
    );

    const res = await fetch(`${baseUrl}/api/compliance/audit`, {
      method: 'POST',
      body: form,
    });
    const data = await res.json();
    expect(res.status).toBe(200);
    expect(data.fileName).toBe('custom_mobile_report.txt');
    expect(data.readinessScore).toBeGreaterThanOrEqual(70);
  });

  it('returns filtered QCO updates including Mobile Phone dual-standard alert', async () => {
    const res = await reqJson('/api/updates/qco?scheme=CRS');
    expect(res.status).toBe(200);
    expect(res.data.updates.length).toBeGreaterThan(0);
    expect(
      res.data.updates.some((u: { summary: string }) =>
        u.summary.includes('IS 13252 (Part 1) & IS 16333 (Part 3)')
      )
    ).toBe(true);
  });

  it('enforces UI invariants: zero pre-filled credentials, hero-only ticker, and no slide numbers', () => {
    const authSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/AuthView.tsx'), 'utf8');
    expect(authSrc).not.toContain('A.Guru Yasasvi');
    expect(authSrc).not.toContain('ssv.anjuru@gmail.com');
    expect(authSrc).not.toContain('ssv@123');

    const landingSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/LandingView.tsx'), 'utf8');
    expect(landingSrc).toContain('SMART COMPLIANCE { } BETTER QUALITY { } FASTER CERTIFICATION');

    const workspaceSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/WorkspaceView.tsx'), 'utf8');
    expect(workspaceSrc).not.toContain('SMART COMPLIANCE { } BETTER QUALITY');
    expect(workspaceSrc).not.toMatch(/Slide\s*0?\d/i);
  });
});
