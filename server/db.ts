import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

export interface StandardRecord {
  id: number;
  is_number: string;
  iec_equivalent: string;
  title: string;
  product_category: string;
  keywords: string;
  scheme: string;
  qco_status: string;
  qco_number: string;
  ministry: string;
  effective_date: string;
  scope_summary: string;
  key_clauses_json: string;
  testing_parameters_json: string;
  lab_requirements: string;
  timeline_days: number;
}

export interface QcoUpdateRecord {
  id: number;
  title: string;
  standard_id: number | null;
  is_number: string;
  scheme: string;
  ministry: string;
  notification_ref: string;
  effective_date: string;
  severity: string;
  summary: string;
  created_at: string;
}

let dbInstance: DatabaseSync | null = null;

export function getDb(customPath?: string): DatabaseSync {
  if (dbInstance && !customPath) {
    return dbInstance;
  }

  const targetPath = customPath || process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'bismitra.db');
  if (targetPath !== ':memory:') {
    const dir = path.dirname(targetPath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  const db = new DatabaseSync(targetPath);
  db.exec('PRAGMA foreign_keys = ON;');
  db.exec('PRAGMA journal_mode = WAL;');

  initializeSchema(db);
  seedReferenceData(db);

  if (!customPath) {
    dbInstance = db;
  }
  return db;
}

export function resetDbForTests(): void {
  if (dbInstance) {
    try {
      dbInstance.close();
    } catch {
      // ignore
    }
    dbInstance = null;
  }
}

function initializeSchema(db: DatabaseSync): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'user',
      is_guest INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS password_resets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      token_hash TEXT NOT NULL UNIQUE,
      expires_at TEXT NOT NULL,
      used INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS standards (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      is_number TEXT NOT NULL UNIQUE,
      iec_equivalent TEXT NOT NULL,
      title TEXT NOT NULL,
      product_category TEXT NOT NULL,
      keywords TEXT NOT NULL,
      scheme TEXT NOT NULL,
      qco_status TEXT NOT NULL,
      qco_number TEXT NOT NULL,
      ministry TEXT NOT NULL,
      effective_date TEXT NOT NULL,
      scope_summary TEXT NOT NULL,
      key_clauses_json TEXT NOT NULL,
      testing_parameters_json TEXT NOT NULL,
      lab_requirements TEXT NOT NULL,
      timeline_days INTEGER NOT NULL DEFAULT 15
    );

    CREATE TABLE IF NOT EXISTS qco_updates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      standard_id INTEGER,
      is_number TEXT NOT NULL,
      scheme TEXT NOT NULL,
      ministry TEXT NOT NULL,
      notification_ref TEXT NOT NULL,
      effective_date TEXT NOT NULL,
      severity TEXT NOT NULL,
      summary TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (standard_id) REFERENCES standards(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS compliance_audits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      product_name TEXT NOT NULL,
      standard_ids_json TEXT NOT NULL,
      file_name TEXT NOT NULL,
      readiness_score INTEGER NOT NULL,
      status_label TEXT NOT NULL,
      summary TEXT NOT NULL,
      remediation_json TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS audit_findings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      audit_id INTEGER NOT NULL,
      clause_ref TEXT NOT NULL,
      title TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('PASS', 'GAP')),
      detail TEXT NOT NULL,
      remediation_step TEXT NOT NULL,
      FOREIGN KEY (audit_id) REFERENCES compliance_audits(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS copilot_messages (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      session_id TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
      content TEXT NOT NULL,
      citations_json TEXT NOT NULL DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE INDEX IF NOT EXISTS idx_standards_category ON standards(product_category);
    CREATE INDEX IF NOT EXISTS idx_audits_user ON compliance_audits(user_id);
    CREATE INDEX IF NOT EXISTS idx_copilot_session ON copilot_messages(session_id);
  `);
}

function seedReferenceData(db: DatabaseSync): void {
  const existingCount = db.prepare('SELECT COUNT(*) as count FROM standards').get() as { count: number };
  if (existingCount.count > 0) {
    return;
  }

  const standardsSeed = [
    {
      is_number: 'IS 13252 (Part 1) : 2010',
      iec_equivalent: 'IEC 60950-1',
      title: 'Information Technology Equipment — Safety (Mobile Phones)',
      product_category: 'Mobile Phone',
      keywords: 'mobile phone smartphone handset cellular telecom it equipment safety charger laptop power adapter',
      scheme: 'CRS COMPULSORY REGISTRATION SCHEME',
      qco_status: 'Mandatory QCO: Active',
      qco_number: 'MeitY S.O. 2357(E) & Electronics & IT Goods Order',
      ministry: 'Ministry of Electronics and Information Technology (MeitY)',
      effective_date: '2014-09-13',
      scope_summary:
        'Covers electrical, thermal, mechanical, and fire safety requirements for mains-powered and battery-operated IT equipment including mobile phone handsets, laptops, tablets, and power adaptors up to 600 V.',
      key_clauses_json: JSON.stringify([
        { clause: 'Clause 1.7', title: 'Marking & CRS Standard Mark R-Number', detail: 'Permanent or approved e-label bearing IS 13252 (Part 1) and unique R-XXXXXXXX registration number.' },
        { clause: 'Clause 2.9', title: 'Electrical Insulation & Creepage/Clearance', detail: 'Reinforced isolation barriers between primary AC/DC charging circuits and accessible SELV parts.' },
        { clause: 'Clause 4.5', title: 'Thermal Requirements & Abnormal Operation', detail: 'Surface and internal component temperatures under charging, fault, and battery stress conditions.' },
        { clause: 'Clause 5.2', title: 'Electric Strength & Dielectric Breakdown', detail: 'Dielectric withstand test verifying isolation integrity without flashover or breakdown.' },
        { clause: 'Annex / DoT SAR', title: 'Specific Absorption Rate (SAR) Limit', detail: 'Localized SAR must not exceed 1.6 W/kg averaged over 1 gram of human tissue.' },
      ]),
      testing_parameters_json: JSON.stringify([
        'Clause 4.5 & 5.2: Electrical Safety, Thermal & Isolation (IS 13252 Part 1)',
        'IS 16333 (Part 3): Indian Language Input & Display Support',
        'SAR Compliance: Specific Absorption Rate (≤ 1.6 W/kg)',
        'BIS Standard Mark (CRS R-Number) & NABL Lab Report',
      ]),
      lab_requirements: 'Testing mandatory at a BIS-recognized / NABL-accredited Indian laboratory with valid calibration certificates (report validity 90 days for Manakonline submission).',
      timeline_days: 15,
    },
    {
      is_number: 'IS 16333 (Part 3) : 2022',
      iec_equivalent: 'Unicode / MeitY Regional Language Spec',
      title: 'Mobile Phone Handsets — Indian Language Support Requirements',
      product_category: 'Mobile Phone',
      keywords: 'mobile phone smartphone handset indian language hindi regional script font unicode keypad feature phone',
      scheme: 'CRS COMPULSORY REGISTRATION SCHEME',
      qco_status: 'Mandatory QCO: Active',
      qco_number: 'MeitY S.O. 4069(E) Mobile Phone Handsets Order',
      ministry: 'Ministry of Electronics and Information Technology (MeitY)',
      effective_date: '2022-07-01',
      scope_summary:
        'Mandates that all mobile phone handsets sold or imported into India support text input in English, Hindi, and at least one additional official Indian language listed in the Eighth Schedule, plus display rendering readability for all 22 official Indian languages.',
      key_clauses_json: JSON.stringify([
        { clause: 'Clause 4.1', title: 'Display & Font Rendering Across 22 Indian Languages', detail: 'Accurate Unicode glyph shaping, ligatures, and matras for all 22 Eighth Schedule Indian languages.' },
        { clause: 'Clause 5.1', title: 'Text Input Requirement (English, Hindi + 1 Regional)', detail: 'Pre-loaded on-screen or physical keyboard support for English, Hindi, and minimum one additional official Indian language.' },
        { clause: 'Clause 6.2', title: 'System Locale & Transliteration / Predictive Input', detail: 'Verification of IME compatibility, character encoding (UTF-8/UTF-16), and zero tofu/missing glyph boxes.' },
      ]),
      testing_parameters_json: JSON.stringify([
        'IS 16333 (Part 3): Indian Language Input & Display Support',
        'Font Glyph Shaping Verification for 22 Eighth Schedule Languages',
        'On-Device IME Verification (English + Hindi + Regional Script)',
        'BIS Recognized Lab Test Report & E-Label Verification',
      ]),
      lab_requirements: 'Evaluated at BIS-recognized electronics test laboratories in India on production firmware build.',
      timeline_days: 15,
    },
    {
      is_number: 'IS 16046 (Part 2) : 2018',
      iec_equivalent: 'IEC 62133-2 : 2017',
      title: 'Secondary Cells and Batteries Containing Alkaline or Other Non-Acid Electrolytes — Lithium Systems',
      product_category: 'Lithium Battery & Power Bank',
      keywords: 'lithium battery li-ion cell mobile battery power bank rechargeable pack',
      scheme: 'CRS COMPULSORY REGISTRATION SCHEME',
      qco_status: 'Mandatory QCO: Active',
      qco_number: 'MeitY CRS Phase II Notification',
      ministry: 'Ministry of Electronics and Information Technology (MeitY)',
      effective_date: '2020-06-01',
      scope_summary:
        'Safety requirements and test procedures for portable sealed secondary lithium cells and batteries used in mobile phones, laptops, wearables, and portable power banks.',
      key_clauses_json: JSON.stringify([
        { clause: 'Clause 7.2', title: 'External Short-Circuit & Thermal Abuse', detail: 'Cell and battery pack must not ignite or explode under 55°C short-circuit or 130°C thermal oven test.' },
        { clause: 'Clause 7.3.8', title: 'Overcharge & Forced Discharge Protection', detail: 'BMS circuit cut-off validation and protective safety vent integrity.' },
        { clause: 'Clause 8.2', title: 'UN 38.3 Transport & Drop/Crush Safety', detail: 'Mechanical shock, vibration, and crush resistance without electrolyte leakage.' },
      ]),
      testing_parameters_json: JSON.stringify([
        'Clause 7.2 & 7.3: Short-Circuit, Overcharge & Thermal Abuse',
        'BMS Over-Voltage & Thermal Cut-Off Verification',
        'Cell-Level & Pack-Level IS 16046 (Part 2) Lab Report',
        'BIS Standard Mark & Importer/Manufacturer Marking',
      ]),
      lab_requirements: 'Requires both cell-level and battery pack-level testing at a BIS-recognized battery safety lab.',
      timeline_days: 20,
    },
    {
      is_number: 'IS 15885 (Part 2 / Sec 13) : 2012',
      iec_equivalent: 'IEC 61347-2-13',
      title: 'Lamp Controlgear — Particular Requirements for D.C. or A.C. Supplied Electronic Controlgear for LED Modules',
      product_category: 'LED Driver & Lighting',
      keywords: 'led driver controlgear power supply lighting luminaire adapter',
      scheme: 'CRS COMPULSORY REGISTRATION SCHEME',
      qco_status: 'Mandatory QCO: Active',
      qco_number: 'MeitY CRS Phase I/II Electronics Order',
      ministry: 'Ministry of Electronics and Information Technology (MeitY)',
      effective_date: '2015-11-13',
      scope_summary:
        'Specifies safety requirements for electronic controlgear for use on DC or AC supplies up to 1000 V for LED lighting modules.',
      key_clauses_json: JSON.stringify([
        { clause: 'Clause 12', title: 'Thermal Endurance & Abnormal Conditions', detail: 'Controlgear winding and capacitor temperatures under open/short output fault.' },
        { clause: 'Clause 14', title: 'Fault Conditions & Dielectric Strength', detail: 'Isolation and fire-enclosure resistance under surge and component failure.' },
      ]),
      testing_parameters_json: JSON.stringify([
        'Clause 12: Abnormal & Thermal Endurance Testing',
        'Clause 14: Dielectric Isolation & Surge Protection',
        'BIS CRS Standard Mark & R-Number Labeling',
        'Valid NABL Calibration & Test Report (<90 Days)',
      ]),
      lab_requirements: 'Testing at BIS-recognized electrical safety laboratory.',
      timeline_days: 15,
    },
    {
      is_number: 'IS 16102 (Part 1) : 2012',
      iec_equivalent: 'IEC 62560',
      title: 'Self-Ballasted LED Lamps for General Lighting Services — Safety Requirements',
      product_category: 'LED Lamp',
      keywords: 'led bulb lamp lighting retrofit self-ballasted',
      scheme: 'CRS COMPULSORY REGISTRATION SCHEME',
      qco_status: 'Mandatory QCO: Active',
      qco_number: 'MeitY S.O. 2357(E)',
      ministry: 'Ministry of Electronics and Information Technology (MeitY)',
      effective_date: '2015-05-13',
      scope_summary:
        'Safety and interchangeability requirements for self-ballasted LED lamps rated up to 60 W and 250 V for domestic and commercial general lighting.',
      key_clauses_json: JSON.stringify([
        { clause: 'Clause 6', title: 'Interchangeability & Cap Temperature Rise', detail: 'E27/B22 cap mechanical dimensions and thermal rise limits.' },
        { clause: 'Clause 10', title: 'Insulation Resistance & Electric Strength After Humidity', detail: '48-hour humidity conditioning followed by 4 kV dielectric withstand.' },
      ]),
      testing_parameters_json: JSON.stringify([
        'Clause 6: Cap Dimension & Thermal Safety',
        'Clause 10: Humidity & Electric Strength Test',
        'Clause 12: Glow-Wire & Flame Retardancy',
        'CRS Standard Mark & R-Number Marking',
      ]),
      lab_requirements: 'BIS-recognized lighting safety laboratory report.',
      timeline_days: 15,
    },
    {
      is_number: 'IS 302 (Part 1) : 2024',
      iec_equivalent: 'IEC 60335-1',
      title: 'Safety of Household, Commercial and Similar Electrical Appliances',
      product_category: 'Household Electrical Appliances',
      keywords: 'appliance microwave iron kettle mixer induction cooker toaster fan electrical',
      scheme: 'ISI MARK SCHEME (SCHEME-I)',
      qco_status: 'Mandatory QCO: Active',
      qco_number: 'DPIIT Safety of Household Appliances QCO 2024',
      ministry: 'Department for Promotion of Industry and Internal Trade (DPIIT)',
      effective_date: '2025-03-19',
      scope_summary:
        'Comprehensive safety standard for household and commercial electrical appliances up to 250 V single-phase or 480 V three-phase.',
      key_clauses_json: JSON.stringify([
        { clause: 'Clause 8', title: 'Protection Against Access to Live Parts', detail: 'Test probe B/13 clearance and enclosure IP protection.' },
        { clause: 'Clause 11 & 19', title: 'Heating & Abnormal Operation', detail: 'Continuous thermal run and locked-rotor / thermostat-bypass abnormal fault tests.' },
      ]),
      testing_parameters_json: JSON.stringify([
        'Clause 8: Live Part Access & Enclosure Protection',
        'Clause 11 & 19: Normal Heating & Abnormal Operation',
        'Factory Quality Control Inspection (Scheme-I)',
        'ISI Standard Mark License (CM/L Number)',
      ]),
      lab_requirements: 'Requires both BIS factory audit and sample testing under ISI Scheme-I.',
      timeline_days: 45,
    },
    {
      is_number: 'IS 16221 (Part 2) : 2015',
      iec_equivalent: 'IEC 62109-2',
      title: 'Safety of Power Converters for Use in Photovoltaic Power Systems — Particular Requirements for Inverters',
      product_category: 'Solar Inverter',
      keywords: 'solar inverter photovoltaic pv power converter grid tie',
      scheme: 'CRS COMPULSORY REGISTRATION SCHEME',
      qco_status: 'Mandatory QCO: Active',
      qco_number: 'MNRE Solar Photovoltaics Systems, Devices and Components QCO',
      ministry: 'Ministry of New and Renewable Energy (MNRE)',
      effective_date: '2018-09-05',
      scope_summary:
        'Defines minimum safety requirements for design and manufacture of DC-to-AC solar PV inverters for grid-interactive and off-grid operation in India.',
      key_clauses_json: JSON.stringify([
        { clause: 'Clause 4.4', title: 'Residual Current & Insulation Monitoring', detail: 'RCD detection and PV array ground-fault alarm protection.' },
        { clause: 'Clause 4.8', title: 'Backfeed & Anti-Islanding Protection', detail: 'Grid disconnection timing and DC injection limits.' },
      ]),
      testing_parameters_json: JSON.stringify([
        'IS 16221 (Part 1 & 2): Electrical & Thermal Inverter Safety',
        'IS 16169: Anti-Islanding Utility Interconnection Test',
        'Enclosure IP65 & Environmental Endurance',
        'BIS CRS R-Number & MNRE Approved Test Report',
      ]),
      lab_requirements: 'MNRE/BIS-recognized solar inverter test center.',
      timeline_days: 25,
    },
    {
      is_number: 'IS 1786 : 2008',
      iec_equivalent: 'ISO 6935-2',
      title: 'High Strength Deformed Steel Bars and Wires for Concrete Reinforcement',
      product_category: 'Steel & Construction Materials',
      keywords: 'steel tmt bar rebar reinforcement construction iron fe500 fe550',
      scheme: 'ISI MARK SCHEME (SCHEME-I)',
      qco_status: 'Mandatory QCO: Active',
      qco_number: 'Ministry of Steel QCO S.O. 2145(E)',
      ministry: 'Ministry of Steel',
      effective_date: '2012-09-12',
      scope_summary:
        'Covers chemical composition, tensile strength, bend/rebend ductility, and rib geometry for Fe 415, Fe 500, Fe 550, and Fe 600 TMT reinforcement bars.',
      key_clauses_json: JSON.stringify([
        { clause: 'Clause 4.2', title: 'Chemical Composition (C, S, P Limits)', detail: 'Spectrometer verification of carbon equivalent and sulphur/phosphorus caps.' },
        { clause: 'Clause 8 & 9', title: 'Tensile Strength, Elongation & Bend/Rebend', detail: 'UTM mechanical testing for yield strength, UTS/YS ratio, and ductility.' },
      ]),
      testing_parameters_json: JSON.stringify([
        'Clause 4.2: Ladle & Product Chemical Analysis',
        'Clause 8: Yield Strength & Elongation Verification',
        'Clause 9: Bend & Rebend Ductility Testing',
        'BIS Factory Surveillance & ISI Mark Stamping',
      ]),
      lab_requirements: 'In-house NABL/BIS-compliant metallurgical testing facility plus BIS officer verification.',
      timeline_days: 35,
    },
  ];

  const insertStandard = db.prepare(`
    INSERT INTO standards (
      is_number, iec_equivalent, title, product_category, keywords,
      scheme, qco_status, qco_number, ministry, effective_date,
      scope_summary, key_clauses_json, testing_parameters_json, lab_requirements, timeline_days
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const standardIdMap = new Map<string, number>();
  for (const s of standardsSeed) {
    const res = insertStandard.run(
      s.is_number,
      s.iec_equivalent,
      s.title,
      s.product_category,
      s.keywords,
      s.scheme,
      s.qco_status,
      s.qco_number,
      s.ministry,
      s.effective_date,
      s.scope_summary,
      s.key_clauses_json,
      s.testing_parameters_json,
      s.lab_requirements,
      s.timeline_days
    );
    standardIdMap.set(s.is_number, Number(res.lastInsertRowid));
  }

  const qcoUpdatesSeed = [
    {
      title: 'Mobile Phone Handsets Dual-Standard Mandate (IS 13252 Part 1 & IS 16333 Part 3)',
      standard_id: standardIdMap.get('IS 13252 (Part 1) : 2010') ?? null,
      is_number: 'IS 13252 (Part 1) & IS 16333 (Part 3)',
      scheme: 'CRS',
      ministry: 'MeitY',
      notification_ref: 'S.O. 4069(E) / CRS Directive 2026',
      effective_date: '2026-04-01',
      severity: 'Mandatory QCO',
      summary:
        'QCO Alert: Mobile Phone Handsets require mandatory compliance with both IS 13252 (Part 1) & IS 16333 (Part 3) prior to import or sale in India.',
    },
    {
      title: 'Updated E-Labeling & CRS Standard Mark Display Rules for Handsets',
      standard_id: standardIdMap.get('IS 16333 (Part 3) : 2022') ?? null,
      is_number: 'IS 16333 (Part 3) : 2022',
      scheme: 'CRS',
      ministry: 'BIS / MeitY',
      notification_ref: 'CMD-III/16:13252 & E-Label Circular',
      effective_date: '2026-06-15',
      severity: 'Amendment',
      summary:
        'Manufacturers utilizing e-labeling on mobile devices must ensure the BIS Standard Mark and R-Number are accessible within 3 menu steps under Regulatory Information alongside packaging box print.',
    },
    {
      title: 'Lithium-Ion Cell & Portable Power Bank Thermal Abuse Amendment',
      standard_id: standardIdMap.get('IS 16046 (Part 2) : 2018') ?? null,
      is_number: 'IS 16046 (Part 2) : 2018',
      scheme: 'CRS',
      ministry: 'MeitY',
      notification_ref: 'LITD 10 / S.O. 1892(E)',
      effective_date: '2026-08-01',
      severity: 'Upcoming Deadline',
      summary:
        'Revised overcharge and thermal runaway containment limits apply to portable lithium battery packs above 5000 mAh imported for mobile accessories.',
    },
    {
      title: 'Safety of Household & Commercial Electrical Appliances QCO Enforcement',
      standard_id: standardIdMap.get('IS 302 (Part 1) : 2024') ?? null,
      is_number: 'IS 302 (Part 1) : 2024',
      scheme: 'ISI',
      ministry: 'DPIIT',
      notification_ref: 'DPIIT S.O. 4211(E)',
      effective_date: '2026-09-01',
      severity: 'Mandatory QCO',
      summary:
        'Transition from IS 302-2-series legacy revisions to unified IS 302 (Part 1) : 2024 requires factory license endorsement and updated NABL test reports on Manakonline.',
    },
    {
      title: 'Solar PV Grid-Interactive Inverter Anti-Islanding & Firmware Audit Circular',
      standard_id: standardIdMap.get('IS 16221 (Part 2) : 2015') ?? null,
      is_number: 'IS 16221 (Part 2) : 2015',
      scheme: 'CRS',
      ministry: 'MNRE',
      notification_ref: 'MNRE-283/54/2025-GRID SOLAR',
      effective_date: '2026-10-15',
      severity: 'Advisory',
      summary:
        'All CRS-registered solar inverters above 10 kW must submit updated anti-islanding test verification per IS 16169 during surveillance renewal.',
    },
  ];

  const insertUpdate = db.prepare(`
    INSERT INTO qco_updates (
      title, standard_id, is_number, scheme, ministry, notification_ref, effective_date, severity, summary
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const u of qcoUpdatesSeed) {
    insertUpdate.run(
      u.title,
      u.standard_id,
      u.is_number,
      u.scheme,
      u.ministry,
      u.notification_ref,
      u.effective_date,
      u.severity,
      u.summary
    );
  }
}
