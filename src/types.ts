export type AppView =
  | 'home'
  | 'auth'
  | 'workspace'
  | 'standards'
  | 'audit-upload'
  | 'audit-result'
  | 'guide'
  | 'updates';

export type AuthMode = 'login' | 'signup' | 'forgot' | 'reset' | 'reset-success';

export interface User {
  id: number;
  name: string;
  email: string;
  role: string;
  isGuest: boolean;
}

export interface StandardClause {
  clause: string;
  title: string;
  detail: string;
}

export interface StandardItem {
  id: number;
  isNumber: string;
  iecEquivalent: string;
  title: string;
  productCategory: string;
  scheme: string;
  qcoStatus: string;
  qcoNumber: string;
  ministry: string;
  effectiveDate: string;
  scopeSummary: string;
  keyClauses: StandardClause[];
  testingParameters: string[];
  labRequirements: string;
  timelineDays: number;
}

export interface AuditFinding {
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

export interface AuditResult {
  auditId: number;
  productName: string;
  standardLabel: string;
  fileName: string;
  readinessScore: number;
  statusLabel: string;
  summary: string;
  findings: AuditFinding[];
  remediationChecklist: string[];
  milestones: AuditMilestone[];
  createdAt: string;
}

export interface QcoUpdateItem {
  id: number;
  title: string;
  standardId: number | null;
  isNumber: string;
  scheme: string;
  ministry: string;
  notificationRef: string;
  effectiveDate: string;
  severity: string;
  summary: string;
}

export interface CopilotMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  citations?: string[];
  error?: boolean;
}
