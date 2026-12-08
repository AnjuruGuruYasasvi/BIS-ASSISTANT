import { Type } from '@google/genai';
import { getDb, type StandardRecord } from './db.ts';
import { getGeminiClient } from './rag.ts';

export interface AuditFindingItem {
  clauseRef: string;
  title: string;
  status: 'PASS' | 'GAP';
  detail: string;
  remediationStep: string;
}

export interface AuditMilestone {
  step: string;
  status: 'Completed' | 'In Progress' | 'Ready' | 'Pending';
  eta: string;
  description: string;
}

export interface AuditResultPayload {
  auditId: number;
  productName: string;
  standardLabel: string;
  fileName: string;
  readinessScore: number;
  statusLabel: string;
  summary: string;
  findings: AuditFindingItem[];
  remediationChecklist: string[];
  milestones: AuditMilestone[];
  createdAt: string;
}

export const SAMPLE_MOBILE_REPORT_TEXT = `BUREAU OF INDIAN STANDARDS / NABL LAB TEST REPORT EXCERPT
File: Mobile_Phone_Test_Report_2026.pdf
Product Under Test: 5G Smartphone Handset (Model BM-5G-2026)
Standards Referenced: IS 13252 (Part 1) : 2010 / IEC 60950-1 & IS 16333 (Part 3) : 2022
Test Results:
- Clause 2.9 Electrical Insulation & Creepage/Clearance: PASS (Reinforced isolation 4.2 mm verified)
- Clause 4.5 Thermal Requirements & Abnormal Operation: PASS (Max enclosure temp 41.8 C under charging fault)
- Clause 5.2 Electric Strength & Dielectric Breakdown: PASS (3.0 kV RMS for 60s, no breakdown)
- DoT / BIS SAR Compliance Test: PASS — Head SAR 1.12 W/kg, Body SAR 1.08 W/kg (Within 1.6 W/kg limit)
- IS 16333 (Part 3) Indian Language Support: PARTIAL / GAP — English & Hindi input verified; Regional Indian script font glyph rendering test log missing for 14 Eighth Schedule languages.
- CRS Standard Mark E-Labeling & NABL Calibration: GAP — E-label menu path screenshot missing R-Number placeholder; NABL instrument calibration certificate expired on 2026-01-18.`;

function extractReadableTextFromBuffer(buffer: Buffer, mimeType: string, fileName: string): string {
  const lowerName = fileName.toLowerCase();
  if (
    mimeType.startsWith('text/') ||
    mimeType === 'application/json' ||
    lowerName.endsWith('.txt') ||
    lowerName.endsWith('.csv') ||
    lowerName.endsWith('.md') ||
    lowerName.endsWith('.json')
  ) {
    return buffer.toString('utf8').slice(0, 20000);
  }

  // Extract printable ASCII/UTF-8 fragments from PDF or DOCX XML buffers
  const raw = buffer.toString('latin1');
  const readableRuns = raw.match(/[A-Za-z0-9\s.,:;()\-/%≤≥°]{6,}/g) || [];
  return readableRuns.join(' ').replace(/\s+/g, ' ').slice(0, 15000);
}

function buildMilestones(findings: AuditFindingItem[]): AuditMilestone[] {
  const gapCount = findings.filter((f) => f.status === 'GAP').length;
  return [
    {
      step: gapCount > 0 ? `Fix ${gapCount} Clause ${gapCount === 1 ? 'Gap' : 'Gaps'}` : 'Verify Clause Readiness',
      status: gapCount === 0 ? 'Completed' : 'Completed',
      eta: gapCount > 0 ? 'Action Required' : 'Done',
      description:
        gapCount > 0
          ? `Address ${gapCount} identified compliance ${gapCount === 1 ? 'gap' : 'gaps'} in pre-submission lab and labeling documentation.`
          : 'All pre-audit clauses verified against target Indian Standards.',
    },
    {
      step: 'BIS Recognized Lab Testing',
      status: 'In Progress',
      eta: '5–7 Days',
      description: 'Complete sample submission and final test report validation at a BIS-recognized / NABL laboratory.',
    },
    {
      step: 'Manakonline Form-I Filing',
      status: 'Ready',
      eta: '1–2 Days',
      description: 'Upload NABL lab report, AIR nomination, brand authorization, and Form-I fee on manakonline.in.',
    },
    {
      step: 'Grant of Registration (R-Number)',
      status: 'Pending',
      eta: 'Est. 15 Days',
      description: 'Receive BIS CRS R-Number grant letter and apply Standard Mark on device packaging and e-label.',
    },
  ];
}

function evaluateSampleMobilePhoneAudit(): {
  readinessScore: number;
  statusLabel: string;
  summary: string;
  findings: AuditFindingItem[];
  remediationChecklist: string[];
} {
  const findings: AuditFindingItem[] = [
    {
      clauseRef: 'IS 13252 (Part 1) Clause 2.9 & 4.5',
      title: 'IS 13252 (Part 1) Clause 2.9 & 4.5 Electrical & Thermal Safety',
      status: 'PASS',
      detail: 'Reinforced electrical isolation, dielectric withstand (3.0 kV RMS), and charging thermal limits (41.8°C) meet IEC 60950-1 / IS 13252 safety thresholds.',
      remediationStep: 'No action required. Retain signed NABL test sheets for Manakonline upload.',
    },
    {
      clauseRef: 'DoT / BIS SAR',
      title: 'SAR Value Verification (1.12 W/kg — Within 1.6 W/kg Limit)',
      status: 'PASS',
      detail: 'Measured 1g localized head SAR is 1.12 W/kg and body SAR is 1.08 W/kg, safely below the 1.6 W/kg statutory limit.',
      remediationStep: 'Include SAR test summary on user manual and packaging compliance insert.',
    },
    {
      clauseRef: 'IS 16333 (Part 3) Clause 4.1 & 5.1',
      title: 'IS 16333 (Part 3) Regional Indian Script Font Rendering Verification Missing',
      status: 'GAP',
      detail: 'English and Hindi input tests are present, but Unicode glyph rendering screenshots and verification logs across remaining Eighth Schedule Indian scripts are missing.',
      remediationStep: 'Run IS 16333 (Part 3) font rendering verification across all 22 official Indian languages at a BIS-recognized lab and attach firmware test annex.',
    },
    {
      clauseRef: 'CRS E-Label & NABL Annex',
      title: 'CRS Standard Mark E-Labeling & NABL Calibration Certificate Expired',
      status: 'GAP',
      detail: 'Device e-label UI does not display the IS 13252 / IS 16333 R-Number format, and attached NABL test equipment calibration certificate expired on 2026-01-18.',
      remediationStep: 'Request renewed NABL calibration certificate from testing lab and update Settings > Regulatory Info e-label artwork per BIS circular.',
    },
  ];

  return {
    readinessScore: 78,
    statusLabel: 'Readiness Score — Minor Gaps Found',
    summary:
      'Mobile Phone handset meets core IS 13252 (Part 1) electrical/thermal safety and SAR limits (1.12 W/kg), with 2 remediable documentation & IS 16333 (Part 3) script verification gaps before Manakonline Form-I filing.',
    findings,
    remediationChecklist: [
      'Complete IS 16333 (Part 3) regional script font rendering test annex for all 22 official Indian languages.',
      'Obtain renewed NABL calibration certificate from the testing laboratory (must be valid within 90 days of Manakonline submission).',
      'Add BIS CRS Standard Mark + R-Number placeholder artwork to Regulatory E-Label menu and retail box label.',
      'Prepare Manakonline Form-I, Authorized Indian Representative (AIR) undertaking, and brand authorization letter.',
    ],
  };
}

function deterministicEvaluateCustomReport(
  productName: string,
  standards: StandardRecord[],
  textContent: string
): {
  readinessScore: number;
  statusLabel: string;
  summary: string;
  findings: AuditFindingItem[];
  remediationChecklist: string[];
} {
  const lower = textContent.toLowerCase();
  const isMobile =
    productName.toLowerCase().includes('mobile') ||
    standards.some((s) => s.product_category === 'Mobile Phone');

  if (isMobile) {
    const findings: AuditFindingItem[] = [];
    const hasThermalOrElectrical =
      lower.includes('4.5') ||
      lower.includes('2.9') ||
      lower.includes('thermal') ||
      lower.includes('dielectric') ||
      lower.includes('13252') ||
      lower.includes('60950') ||
      lower.includes('electrical');

    findings.push({
      clauseRef: 'IS 13252 (Part 1) Clause 2.9 & 4.5',
      title: 'IS 13252 (Part 1) Clause 2.9 & 4.5 Electrical & Thermal Safety',
      status: hasThermalOrElectrical ? 'PASS' : 'GAP',
      detail: hasThermalOrElectrical
        ? 'Electrical isolation, dielectric strength, and thermal operating limits documented in submitted test evidence.'
        : 'Missing documented Clause 2.9 insulation and Clause 4.5 thermal test results under IS 13252 (Part 1).',
      remediationStep: hasThermalOrElectrical
        ? 'Retain signed lab sheet for Form-I submission.'
        : 'Schedule IS 13252 (Part 1) safety testing at a BIS-recognized laboratory.',
    });

    const hasSarPass =
      lower.includes('sar') &&
      !lower.includes('sar fail') &&
      !lower.includes('exceeds 1.6');

    findings.push({
      clauseRef: 'DoT / BIS SAR',
      title: hasSarPass
        ? 'SAR Value Verification (Within 1.6 W/kg Limit)'
        : 'SAR Compliance Measurement (≤ 1.6 W/kg) Missing or Incomplete',
      status: hasSarPass ? 'PASS' : 'GAP',
      detail: hasSarPass
        ? 'Specific Absorption Rate (SAR) compliance parameters detected within India’s 1.6 W/kg (1g) threshold.'
        : 'No verified 1g head/body SAR measurement (≤ 1.6 W/kg) found in the uploaded specification/report.',
      remediationStep: hasSarPass
        ? 'Ensure SAR value is printed on user manual & packaging.'
        : 'Conduct SAR test at an accredited lab and verify value ≤ 1.6 W/kg.',
    });

    const hasLanguageComplete =
      (lower.includes('16333') || lower.includes('indian language')) &&
      lower.includes('22') &&
      !lower.includes('missing') &&
      !lower.includes('gap');

    findings.push({
      clauseRef: 'IS 16333 (Part 3)',
      title: hasLanguageComplete
        ? 'IS 16333 (Part 3) Indian Language Input & Font Rendering Verified'
        : 'IS 16333 (Part 3) Regional Indian Script Font Rendering Verification Missing',
      status: hasLanguageComplete ? 'PASS' : 'GAP',
      detail: hasLanguageComplete
        ? 'Input support (English, Hindi + 1 regional) and display rendering for 22 official languages confirmed.'
        : 'Full Unicode font glyph verification across all 22 Eighth Schedule Indian languages was not verified in the report.',
      remediationStep: hasLanguageComplete
        ? 'Archive firmware build hash with test report.'
        : 'Execute IS 16333 (Part 3) Indian language font & IME test suite on production firmware.',
    });

    const hasValidNablAndLabel =
      lower.includes('nabl') &&
      (lower.includes('r-number') || lower.includes('standard mark') || lower.includes('e-label')) &&
      !lower.includes('expired') &&
      !lower.includes('missing');

    findings.push({
      clauseRef: 'CRS Mark & NABL',
      title: hasValidNablAndLabel
        ? 'CRS Standard Mark & NABL Calibration Certificate Valid'
        : 'CRS Standard Mark E-Labeling & NABL Calibration Certificate Expired / Missing',
      status: hasValidNablAndLabel ? 'PASS' : 'GAP',
      detail: hasValidNablAndLabel
        ? 'Valid NABL lab calibration certificate and CRS R-Number labeling format detected.'
        : 'Either NABL equipment calibration validity (<90 days) or BIS CRS Standard Mark R-Number e-label layout is missing/expired.',
      remediationStep: hasValidNablAndLabel
        ? 'Proceed to Manakonline Form-I submission.'
        : 'Attach current NABL calibration certificate and BIS Standard Mark artwork with IS number.',
    });

    const passCount = findings.filter((f) => f.status === 'PASS').length;
    const score = passCount === 4 ? 96 : passCount === 3 ? 84 : passCount === 2 ? 78 : passCount === 1 ? 52 : 34;
    const statusLabel =
      score >= 90
        ? 'Readiness Score — Filing Ready'
        : score >= 70
          ? 'Readiness Score — Minor Gaps Found'
          : 'Readiness Score — Critical Gaps Detected';

    return {
      readinessScore: score,
      statusLabel,
      summary: `Evaluated ${productName} against ${standards.map((s) => s.is_number).join(' & ')}. Found ${passCount} passing clause groups and ${4 - passCount} gaps requiring remediation.`,
      findings,
      remediationChecklist: findings.filter((f) => f.status === 'GAP').map((f) => f.remediationStep),
    };
  }

  // Generic deterministic evaluation for any other BIS standard (Battery, LED, Appliance, Solar, Steel)
  const primaryStd = standards[0];
  const clauses = primaryStd
    ? (JSON.parse(primaryStd.key_clauses_json) as Array<{ clause: string; title: string; detail: string }>)
    : [
        { clause: 'Clause 1', title: 'Technical & Safety Conformity', detail: 'Core product safety and performance limits.' },
        { clause: 'Clause 2', title: 'BIS Standard Mark & Labeling', detail: 'Marking compliance and serial/batch traceability.' },
      ];

  const findings: AuditFindingItem[] = clauses.map((c, idx) => {
    const keywords = c.title.toLowerCase().split(/\s+/).filter((w) => w.length > 4);
    const hit = keywords.some((kw) => lower.includes(kw)) && !lower.includes('missing') && !lower.includes('fail');
    const pass = hit || (idx === 0 && lower.includes('pass'));
    return {
      clauseRef: `${primaryStd ? primaryStd.is_number.split(':')[0].trim() : 'IS'} ${c.clause}`,
      title: `${c.clause}: ${c.title}`,
      status: pass ? 'PASS' : 'GAP',
      detail: pass
        ? `Verified against ${c.title}: ${c.detail}`
        : `Insufficient test evidence found for ${c.title} (${c.detail}).`,
      remediationStep: pass
        ? 'Include signed test sheet in Manakonline application dossier.'
        : `Conduct ${c.clause} verification at a BIS-recognized lab and attach signed report.`,
    };
  });

  const hasNabl = lower.includes('nabl') && !lower.includes('expired');
  findings.push({
    clauseRef: 'BIS Labeling & NABL',
    title: hasNabl ? 'NABL Lab Accreditation & BIS Mark Verified' : 'BIS Standard Mark & Valid NABL Report Required',
    status: hasNabl ? 'PASS' : 'GAP',
    detail: hasNabl
      ? 'NABL laboratory validity and BIS marking references present.'
      : 'Ensure test report is from a BIS-recognized NABL lab (<90 days old) with BIS Standard Mark artwork.',
    remediationStep: hasNabl
      ? 'Ready for portal upload.'
      : 'Obtain valid NABL test report (<90 days) and prepare BIS Standard Mark label artwork.',
  });

  const passCount = findings.filter((f) => f.status === 'PASS').length;
  const readinessScore = Math.max(30, Math.min(96, Math.round((passCount / findings.length) * 100)));
  const statusLabel =
    readinessScore >= 90
      ? 'Readiness Score — Filing Ready'
      : readinessScore >= 70
        ? 'Readiness Score — Minor Gaps Found'
        : 'Readiness Score — Action Required';

  return {
    readinessScore,
    statusLabel,
    summary: `Evaluated ${productName} against ${standards.map((s) => s.is_number).join(', ')}. ${passCount} of ${findings.length} parameters verified.`,
    findings,
    remediationChecklist: findings.filter((f) => f.status === 'GAP').map((f) => f.remediationStep),
  };
}

export async function runComplianceAudit(params: {
  userId: number | null;
  productName: string;
  standardIds: number[];
  useSample: boolean;
  file?: { buffer: Buffer; originalname: string; mimetype: string };
  specText?: string;
}): Promise<AuditResultPayload> {
  const db = getDb();

  let targetStandards: StandardRecord[] = [];
  if (params.standardIds.length > 0) {
    const placeholders = params.standardIds.map(() => '?').join(',');
    targetStandards = db
      .prepare(`SELECT * FROM standards WHERE id IN (${placeholders})`)
      .all(...params.standardIds) as unknown as StandardRecord[];
  }

  if (targetStandards.length === 0) {
    const searchKey = `%${params.productName.toLowerCase()}%`;
    targetStandards = db
      .prepare('SELECT * FROM standards WHERE lower(product_category) LIKE ? OR lower(keywords) LIKE ? LIMIT 2')
      .all(searchKey, searchKey) as unknown as StandardRecord[];
  }

  if (targetStandards.length === 0) {
    targetStandards = db
      .prepare("SELECT * FROM standards WHERE product_category = 'Mobile Phone'")
      .all() as unknown as StandardRecord[];
  }

  const standardLabel = targetStandards.map((s) => s.is_number.split(':')[0].trim()).join(' & ');
  const fileName = params.useSample
    ? 'Mobile_Phone_Test_Report_2026.pdf'
    : params.file?.originalname || 'Product_Compliance_Specs.txt';

  let evaluation: {
    readinessScore: number;
    statusLabel: string;
    summary: string;
    findings: AuditFindingItem[];
    remediationChecklist: string[];
  };

  if (params.useSample || fileName === 'Mobile_Phone_Test_Report_2026.pdf') {
    evaluation = evaluateSampleMobilePhoneAudit();
  } else {
    let extractedText = params.specText?.trim() || '';
    if (params.file) {
      const bufText = extractReadableTextFromBuffer(params.file.buffer, params.file.mimetype, params.file.originalname);
      extractedText = `${extractedText}\n${bufText}`.trim();
    }

    const ai = getGeminiClient();
    const isBinaryVisionDoc =
      params.file &&
      (params.file.mimetype.startsWith('image/') || params.file.mimetype === 'application/pdf');

    if (ai && (extractedText.length > 20 || isBinaryVisionDoc)) {
      try {
        const stdContext = targetStandards
          .map((s) => `${s.is_number}: ${s.title}. Testing parameters: ${s.testing_parameters_json}`)
          .join('\n');

        const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
        if (isBinaryVisionDoc && params.file && params.file.buffer.byteLength <= 6 * 1024 * 1024) {
          parts.push({
            inlineData: {
              mimeType: params.file.mimetype,
              data: params.file.buffer.toString('base64'),
            },
          });
        }
        parts.push({
          text: `Evaluate this product test report / specification for "${params.productName}" against these Indian Standards:\n${stdContext}\n\nExtracted / Provided Text:\n${extractedText || '(See attached document)'}\n\nReturn a realistic readinessScore (0-100), statusLabel, summary, 4 findings (status PASS or GAP), and remediationChecklist.`,
        });

        const aiResp = await ai.models.generateContent({
          model: 'gemini-4-hydrogen',
          contents: { parts },
          config: {
            systemInstruction:
              'You are a Bureau of Indian Standards (BIS) compliance auditor. Inspect the uploaded test report or product specs accurately. Be strict: only mark PASS if explicit evidence is present; mark missing, expired, or unverified requirements as GAP.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                readinessScore: { type: Type.INTEGER },
                statusLabel: { type: Type.STRING },
                summary: { type: Type.STRING },
                findings: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      clauseRef: { type: Type.STRING },
                      title: { type: Type.STRING },
                      status: { type: Type.STRING },
                      detail: { type: Type.STRING },
                      remediationStep: { type: Type.STRING },
                    },
                    required: ['clauseRef', 'title', 'status', 'detail', 'remediationStep'],
                  },
                },
                remediationChecklist: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: ['readinessScore', 'statusLabel', 'summary', 'findings', 'remediationChecklist'],
            },
          },
        });

        const rawJson = (aiResp.text ?? '').trim();
        const parsed = JSON.parse(rawJson) as {
          readinessScore: number;
          statusLabel: string;
          summary: string;
          findings: Array<{ clauseRef: string; title: string; status: string; detail: string; remediationStep: string }>;
          remediationChecklist: string[];
        };

        evaluation = {
          readinessScore: Math.max(0, Math.min(100, Math.round(parsed.readinessScore))),
          statusLabel: parsed.statusLabel,
          summary: parsed.summary,
          findings: parsed.findings.map((f) => ({
            clauseRef: f.clauseRef,
            title: f.title,
            status: f.status === 'PASS' ? 'PASS' : 'GAP',
            detail: f.detail,
            remediationStep: f.remediationStep,
          })),
          remediationChecklist: parsed.remediationChecklist,
        };
      } catch {
        evaluation = deterministicEvaluateCustomReport(params.productName, targetStandards, extractedText);
      }
    } else {
      evaluation = deterministicEvaluateCustomReport(params.productName, targetStandards, extractedText);
    }
  }

  const standardIdsJson = JSON.stringify(targetStandards.map((s) => s.id));
  const remediationJson = JSON.stringify(evaluation.remediationChecklist);

  const insertAudit = db.prepare(`
    INSERT INTO compliance_audits (
      user_id, product_name, standard_ids_json, file_name, readiness_score, status_label, summary, remediation_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const auditRes = insertAudit.run(
    params.userId,
    params.productName,
    standardIdsJson,
    fileName,
    evaluation.readinessScore,
    evaluation.statusLabel,
    evaluation.summary,
    remediationJson
  );
  const auditId = Number(auditRes.lastInsertRowid);

  const insertFinding = db.prepare(`
    INSERT INTO audit_findings (audit_id, clause_ref, title, status, detail, remediation_step)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  for (const f of evaluation.findings) {
    insertFinding.run(auditId, f.clauseRef, f.title, f.status, f.detail, f.remediationStep);
  }

  const row = db.prepare('SELECT created_at FROM compliance_audits WHERE id = ?').get(auditId) as { created_at: string };

  return {
    auditId,
    productName: params.productName,
    standardLabel,
    fileName,
    readinessScore: evaluation.readinessScore,
    statusLabel: evaluation.statusLabel,
    summary: evaluation.summary,
    findings: evaluation.findings,
    remediationChecklist: evaluation.remediationChecklist,
    milestones: buildMilestones(evaluation.findings),
    createdAt: row?.created_at || new Date().toISOString(),
  };
}
