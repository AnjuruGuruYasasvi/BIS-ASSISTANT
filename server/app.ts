import crypto from 'node:crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import multer from 'multer';
import {
  type AuthenticatedRequest,
  hashPassword,
  hashResetToken,
  isValidEmail,
  optionalAuth,
  requireAuth,
  signToken,
  verifyPassword,
} from './auth.ts';
import { runComplianceAudit, SAMPLE_MOBILE_REPORT_TEXT } from './audit.ts';
import { getDb, type QcoUpdateRecord, type StandardRecord } from './db.ts';
import { generateCopilotReply } from './rag.ts';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB cap
  },
});

function formatStandardRow(row: StandardRecord) {
  return {
    id: row.id,
    isNumber: row.is_number,
    iecEquivalent: row.iec_equivalent,
    title: row.title,
    productCategory: row.product_category,
    scheme: row.scheme,
    qcoStatus: row.qco_status,
    qcoNumber: row.qco_number,
    ministry: row.ministry,
    effectiveDate: row.effective_date,
    scopeSummary: row.scope_summary,
    keyClauses: JSON.parse(row.key_clauses_json) as Array<{ clause: string; title: string; detail: string }>,
    testingParameters: JSON.parse(row.testing_parameters_json) as string[],
    labRequirements: row.lab_requirements,
    timelineDays: row.timeline_days,
  };
}

export function createApiApp(): express.Express {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const db = getDb();
    const standardsCount = db.prepare('SELECT COUNT(*) as c FROM standards').get() as { c: number };
    res.json({ ok: true, standardsCount: standardsCount.c });
  });

  // --- AUTHENTICATION ROUTES ---

  app.post('/api/auth/signup', (req: Request, res: Response) => {
    const { name, email, password, confirmPassword } = req.body ?? {};
    if (typeof name !== 'string' || name.trim().length < 2) {
      res.status(400).json({ error: 'Please enter your full name (minimum 2 characters).' });
      return;
    }
    if (typeof email !== 'string' || !isValidEmail(email.trim())) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (typeof password !== 'string' || password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters long.' });
      return;
    }
    if (confirmPassword !== undefined && password !== confirmPassword) {
      res.status(400).json({ error: 'Passwords do not match.' });
      return;
    }

    const db = getDb();
    const normalizedEmail = email.trim().toLowerCase();
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(normalizedEmail) as { id: number } | undefined;
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists. Please log in.' });
      return;
    }

    const passwordHash = hashPassword(password);
    const insert = db.prepare('INSERT INTO users (name, email, password_hash, role, is_guest) VALUES (?, ?, ?, ?, 0)');
    const result = insert.run(name.trim(), normalizedEmail, passwordHash, 'user');
    const user = {
      id: Number(result.lastInsertRowid),
      name: name.trim(),
      email: normalizedEmail,
      role: 'user',
      isGuest: false,
    };
    const token = signToken(user);
    res.status(201).json({ token, user });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const { email, password } = req.body ?? {};
    if (typeof email !== 'string' || !isValidEmail(email.trim())) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (typeof password !== 'string' || password.length === 0) {
      res.status(400).json({ error: 'Please enter your password.' });
      return;
    }

    const db = getDb();
    const normalizedEmail = email.trim().toLowerCase();
    const row = db
      .prepare('SELECT id, name, email, password_hash, role, is_guest FROM users WHERE email = ?')
      .get(normalizedEmail) as
      | { id: number; name: string; email: string; password_hash: string; role: string; is_guest: number }
      | undefined;

    if (!row || !verifyPassword(password, row.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const user = {
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role,
      isGuest: row.is_guest === 1,
    };
    const token = signToken(user);
    res.json({ token, user });
  });

  app.post('/api/auth/guest', (_req: Request, res: Response) => {
    const db = getDb();
    const guestEmail = 'guest@bismitra.local';
    let row = db
      .prepare('SELECT id, name, email, role, is_guest FROM users WHERE email = ?')
      .get(guestEmail) as
      | { id: number; name: string; email: string; role: string; is_guest: number }
      | undefined;

    if (!row) {
      const randomPass = hashPassword(crypto.randomBytes(24).toString('hex'));
      const insert = db.prepare('INSERT INTO users (name, email, password_hash, role, is_guest) VALUES (?, ?, ?, ?, 1)');
      const result = insert.run('Guest User', guestEmail, randomPass, 'guest');
      row = {
        id: Number(result.lastInsertRowid),
        name: 'Guest User',
        email: guestEmail,
        role: 'guest',
        is_guest: 1,
      };
    }

    const user = {
      id: row.id,
      name: row.name,
      email: row.email,
      role: row.role,
      isGuest: true,
    };
    const token = signToken(user);
    res.json({ token, user });
  });

  app.post('/api/auth/logout', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({ user: req.user });
  });

  app.post('/api/auth/forgot-password', (req: Request, res: Response) => {
    const { email } = req.body ?? {};
    if (typeof email !== 'string' || !isValidEmail(email.trim())) {
      res.status(400).json({ error: 'Please enter a valid registered email address.' });
      return;
    }

    const db = getDb();
    const normalizedEmail = email.trim().toLowerCase();
    const userRow = db
      .prepare('SELECT id, email, is_guest FROM users WHERE email = ? AND is_guest = 0')
      .get(normalizedEmail) as { id: number; email: string; is_guest: number } | undefined;

    if (!userRow) {
      res.status(404).json({ error: 'No registered account found for this email address.' });
      return;
    }

    const rawToken = crypto.randomBytes(24).toString('hex');
    const tokenHash = hashResetToken(rawToken);
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

    db.prepare('UPDATE password_resets SET used = 1 WHERE user_id = ? AND used = 0').run(userRow.id);
    db.prepare('INSERT INTO password_resets (user_id, token_hash, expires_at, used) VALUES (?, ?, ?, 0)').run(
      userRow.id,
      tokenHash,
      expiresAt
    );

    res.json({
      ok: true,
      message: `Password reset verification issued for ${userRow.email}.`,
      resetToken: rawToken,
      expiresAt,
    });
  });

  app.post('/api/auth/reset-password', (req: Request, res: Response) => {
    const { resetToken, newPassword, confirmPassword } = req.body ?? {};
    if (typeof resetToken !== 'string' || resetToken.trim().length < 16) {
      res.status(400).json({ error: 'Invalid or missing reset token.' });
      return;
    }
    if (typeof newPassword !== 'string' || newPassword.length < 6) {
      res.status(400).json({ error: 'New password must be at least 6 characters long.' });
      return;
    }
    if (newPassword !== confirmPassword) {
      res.status(400).json({ error: 'New password and confirmation do not match.' });
      return;
    }

    const db = getDb();
    const tokenHash = hashResetToken(resetToken.trim());
    const resetRow = db
      .prepare('SELECT id, user_id, expires_at, used FROM password_resets WHERE token_hash = ?')
      .get(tokenHash) as { id: number; user_id: number; expires_at: string; used: number } | undefined;

    if (!resetRow || resetRow.used === 1 || new Date(resetRow.expires_at).getTime() < Date.now()) {
      res.status(400).json({ error: 'Reset link has expired or already been used. Please request a new one.' });
      return;
    }

    const passwordHash = hashPassword(newPassword);
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(passwordHash, resetRow.user_id);
    db.prepare('UPDATE password_resets SET used = 1 WHERE id = ?').run(resetRow.id);

    const userRow = db
      .prepare('SELECT id, name, email, role, is_guest FROM users WHERE id = ?')
      .get(resetRow.user_id) as { id: number; name: string; email: string; role: string; is_guest: number };

    const user = {
      id: userRow.id,
      name: userRow.name,
      email: userRow.email,
      role: userRow.role,
      isGuest: userRow.is_guest === 1,
    };
    const token = signToken(user);

    res.json({
      ok: true,
      message: 'Password Updated Successfully',
      token,
      user,
    });
  });

  // --- STANDARDS SEARCH & DETAIL ---

  app.get('/api/standards/search', (req: Request, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    const db = getDb();
    const all = db.prepare('SELECT * FROM standards ORDER BY id ASC').all() as unknown as StandardRecord[];

    if (!q) {
      res.json({ query: q, results: all.map(formatStandardRow) });
      return;
    }

    const tokens = q
      .toLowerCase()
      .split(/\s+/)
      .filter((t) => t.length >= 2);

    const ranked = all
      .map((row) => {
        const text = `${row.is_number} ${row.iec_equivalent} ${row.title} ${row.product_category} ${row.keywords} ${row.scheme} ${row.scope_summary}`.toLowerCase();
        let score = 0;
        if (row.product_category.toLowerCase().includes(q.toLowerCase())) score += 20;
        for (const t of tokens) {
          if (row.product_category.toLowerCase().includes(t)) score += 10;
          if (row.is_number.toLowerCase().includes(t)) score += 10;
          if (row.keywords.toLowerCase().includes(t)) score += 6;
          if (text.includes(t)) score += 3;
        }
        return { row, score };
      })
      .filter((item) => item.score > 0)
      .sort((a, b) => b.score - a.score)
      .map((item) => formatStandardRow(item.row));

    res.json({ query: q, results: ranked });
  });

  app.get('/api/standards/:id', (req: Request, res: Response) => {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid standard ID.' });
      return;
    }
    const db = getDb();
    const row = db.prepare('SELECT * FROM standards WHERE id = ?').get(id) as unknown as StandardRecord | undefined;
    if (!row) {
      res.status(404).json({ error: 'Standard not found.' });
      return;
    }
    res.json({ standard: formatStandardRow(row) });
  });

  // --- COMPLIANCE AUDIT ---

  app.get('/api/compliance/sample-report', (_req: Request, res: Response) => {
    res.json({
      fileName: 'Mobile_Phone_Test_Report_2026.pdf',
      productName: 'Mobile Phone',
      previewText: SAMPLE_MOBILE_REPORT_TEXT,
    });
  });

  app.post('/api/compliance/audit', optionalAuth, upload.single('file'), async (req: AuthenticatedRequest, res: Response) => {
    try {
      const body = req.body ?? {};
      const productName = typeof body.productName === 'string' && body.productName.trim() ? body.productName.trim() : 'Mobile Phone';
      const useSample = body.useSample === true || body.useSample === 'true';
      const specText = typeof body.specText === 'string' ? body.specText : '';

      let standardIds: number[] = [];
      if (Array.isArray(body.standardIds)) {
        standardIds = body.standardIds.map((v: unknown) => Number(v)).filter((n: number) => Number.isInteger(n) && n > 0);
      } else if (typeof body.standardIds === 'string' && body.standardIds.trim()) {
        try {
          const parsed = JSON.parse(body.standardIds);
          if (Array.isArray(parsed)) {
            standardIds = parsed.map((v: unknown) => Number(v)).filter((n: number) => Number.isInteger(n) && n > 0);
          }
        } catch {
          standardIds = body.standardIds
            .split(',')
            .map((v: string) => Number(v.trim()))
            .filter((n: number) => Number.isInteger(n) && n > 0);
        }
      }

      if (!useSample && !req.file && !specText.trim()) {
        res.status(400).json({
          error: 'Please upload a test report file, load the sample report, or enter product compliance specifications.',
        });
        return;
      }

      const result = await runComplianceAudit({
        userId: req.user?.id ?? null,
        productName,
        standardIds,
        useSample,
        file: req.file
          ? {
              buffer: req.file.buffer,
              originalname: req.file.originalname,
              mimetype: req.file.mimetype,
            }
          : undefined,
        specText,
      });

      res.json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to evaluate compliance report.';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/compliance/audits', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const db = getDb();
    const audits = db
      .prepare('SELECT * FROM compliance_audits WHERE user_id = ? ORDER BY created_at DESC LIMIT 20')
      .all(req.user!.id) as Array<{
      id: number;
      product_name: string;
      standard_ids_json: string;
      file_name: string;
      readiness_score: number;
      status_label: string;
      summary: string;
      remediation_json: string;
      created_at: string;
    }>;

    const findStmt = db.prepare('SELECT clause_ref, title, status, detail, remediation_step FROM audit_findings WHERE audit_id = ?');
    const formatted = audits.map((a) => ({
      auditId: a.id,
      productName: a.product_name,
      fileName: a.file_name,
      readinessScore: a.readiness_score,
      statusLabel: a.status_label,
      summary: a.summary,
      remediationChecklist: JSON.parse(a.remediation_json) as string[],
      findings: (findStmt.all(a.id) as Array<{
        clause_ref: string;
        title: string;
        status: 'PASS' | 'GAP';
        detail: string;
        remediation_step: string;
      }>).map((f) => ({
        clauseRef: f.clause_ref,
        title: f.title,
        status: f.status,
        detail: f.detail,
        remediationStep: f.remediation_step,
      })),
      createdAt: a.created_at,
    }));

    res.json({ audits: formatted });
  });

  // --- BIS COPILOT CHAT (RAG + GEMINI) ---

  app.post('/api/copilot/chat', optionalAuth, async (req: AuthenticatedRequest, res: Response) => {
    const { message, sessionId, history } = req.body ?? {};
    if (typeof message !== 'string' || message.trim().length === 0) {
      res.status(400).json({ error: 'Please enter a compliance question for BIS Copilot.' });
      return;
    }

    const cleanMessage = message.trim();
    const activeSessionId =
      typeof sessionId === 'string' && sessionId.trim().length > 0 ? sessionId.trim() : crypto.randomUUID();
    const safeHistory = Array.isArray(history)
      ? history
          .filter(
            (m: unknown): m is { role: 'user' | 'assistant'; content: string } =>
              Boolean(m) &&
              typeof m === 'object' &&
              ((m as { role?: string }).role === 'user' || (m as { role?: string }).role === 'assistant') &&
              typeof (m as { content?: string }).content === 'string'
          )
          .slice(-8)
      : [];

    try {
      const reply = await generateCopilotReply(cleanMessage, safeHistory);

      const db = getDb();
      const insertMsg = db.prepare(
        'INSERT INTO copilot_messages (user_id, session_id, role, content, citations_json) VALUES (?, ?, ?, ?, ?)'
      );
      insertMsg.run(req.user?.id ?? null, activeSessionId, 'user', cleanMessage, '[]');
      insertMsg.run(req.user?.id ?? null, activeSessionId, 'assistant', reply.answer, JSON.stringify(reply.citations));

      res.json({
        sessionId: activeSessionId,
        answer: reply.answer,
        citations: reply.citations,
      });
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Unable to reach Gemini regulatory model.';
      if (errMsg.includes('GEMINI_API_KEY_MISSING')) {
        res.status(503).json({
          error:
            'Gemini API key is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets (or .env locally) to enable live BIS Copilot responses.',
        });
        return;
      }
      if (errMsg.includes('403') || errMsg.includes('API_KEY_INVALID') || errMsg.includes('PERMISSION_DENIED')) {
        res.status(502).json({
          error: 'Gemini API authentication failed. Please verify GEMINI_API_KEY in Settings > Secrets.',
        });
        return;
      }
      res.status(502).json({ error: `BIS Copilot service error: ${errMsg}` });
    }
  });

  // --- QCO & STANDARD UPDATES ---

  app.get('/api/updates/qco', (req: Request, res: Response) => {
    const scheme = typeof req.query.scheme === 'string' ? req.query.scheme.trim().toUpperCase() : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';
    const db = getDb();
    const rows = db
      .prepare('SELECT * FROM qco_updates ORDER BY effective_date ASC')
      .all() as unknown as QcoUpdateRecord[];

    const filtered = rows
      .filter((r) => {
        if (scheme && scheme !== 'ALL') {
          if (scheme === 'MANDATORY QCO') {
            if (!r.severity.toLowerCase().includes('mandatory')) return false;
          } else if (r.scheme.toUpperCase() !== scheme) {
            return false;
          }
        }
        if (q) {
          const text = `${r.title} ${r.is_number} ${r.ministry} ${r.summary} ${r.notification_ref}`.toLowerCase();
          if (!text.includes(q)) return false;
        }
        return true;
      })
      .map((r) => ({
        id: r.id,
        title: r.title,
        standardId: r.standard_id,
        isNumber: r.is_number,
        scheme: r.scheme,
        ministry: r.ministry,
        notificationRef: r.notification_ref,
        effectiveDate: r.effective_date,
        severity: r.severity,
        summary: r.summary,
      }));

    res.json({ updates: filtered });
  });

  // Handle multer file size errors cleanly
  app.use((err: Error, _req: Request, res: Response, next: NextFunction) => {
    if (err instanceof multer.MulterError) {
      res.status(400).json({ error: `Upload error: ${err.message}` });
      return;
    }
    next(err);
  });

  return app;
}
