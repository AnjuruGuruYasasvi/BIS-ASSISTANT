import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bell,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Download,
  FileSearch,
  FileText,
  FileUp,
  Loader2,
  Printer,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useEffect, useState, type ChangeEvent, type DragEvent, type FormEvent } from 'react';
import { api } from '../api';
import type {
  AppView,
  AuditResult,
  QcoUpdateItem,
  StandardItem,
  User,
} from '../types';

interface WorkspaceViewProps {
  currentView: AppView;
  user: User;
  onNavigateView: (view: AppView) => void;
}

const DEFAULT_MOBILE_TESTING_PARAMS = [
  'Clause 4.5 & 5.2: Electrical Safety, Thermal & Isolation (IS 13252 Part 1)',
  'IS 16333 (Part 3): Indian Language Input & Display Support',
  'SAR Compliance: Specific Absorption Rate (≤ 1.6 W/kg)',
  'BIS Standard Mark (CRS R-Number) & NABL Lab Report',
];

export function WorkspaceView({ currentView, user, onNavigateView }: WorkspaceViewProps) {
  // Standards search state
  const [searchQuery, setSearchQuery] = useState('');
  const [standards, setStandards] = useState<StandardItem[]>([]);
  const [standardsLoading, setStandardsLoading] = useState(false);
  const [standardsError, setStandardsError] = useState<string | null>(null);
  const [detailStandard, setDetailStandard] = useState<StandardItem | null>(null);

  // Selected target for Compliance Check
  const [selectedProduct, setSelectedProduct] = useState('Mobile Phone');
  const [selectedStandards, setSelectedStandards] = useState<StandardItem[]>([]);

  // Audit upload state
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [sampleLoaded, setSampleLoaded] = useState(false);
  const [samplePreview, setSamplePreview] = useState<string | null>(null);
  const [specText, setSpecText] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [auditRunning, setAuditRunning] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);

  // Audit result & history
  const [currentAudit, setCurrentAudit] = useState<AuditResult | null>(null);
  const [auditHistory, setAuditHistory] = useState<AuditResult[]>([]);
  const [expandedFindingIdx, setExpandedFindingIdx] = useState<number | null>(null);

  // Guide interactive checklist state
  const [guideScheme, setGuideScheme] = useState<'CRS' | 'ISI'>('CRS');
  const [checkedDossierItems, setCheckedDossierItems] = useState<Record<string, boolean>>({
    lab_report: true,
    air_letter: false,
    brand_auth: false,
    elabel_artwork: false,
  });

  // QCO updates state
  const [updates, setUpdates] = useState<QcoUpdateItem[]>([]);
  const [updatesFilter, setUpdatesFilter] = useState<'ALL' | 'CRS' | 'ISI' | 'MANDATORY QCO'>('ALL');
  const [updatesQuery, setUpdatesQuery] = useState('');
  const [updatesLoading, setUpdatesLoading] = useState(false);

  // Load initial standards and history when workspace opens
  useEffect(() => {
    if (currentView === 'standards' || currentView === 'audit-upload') {
      void fetchStandards(searchQuery);
    }
  }, [currentView]);

  useEffect(() => {
    if (currentView === 'updates' || currentView === 'guide') {
      void fetchUpdates(updatesFilter, updatesQuery);
    }
  }, [currentView, updatesFilter]);

  useEffect(() => {
    if (currentView === 'workspace') {
      api
        .getAuditHistory()
        .then((res) => setAuditHistory(res.audits))
        .catch(() => {
          // Ignore if no prior audits
        });
    }
  }, [currentView, user.id]);

  async function fetchStandards(q: string) {
    setStandardsLoading(true);
    setStandardsError(null);
    try {
      const res = await api.searchStandards(q);
      setStandards(res.results);
      if (selectedStandards.length === 0 && res.results.length > 0) {
        const mobileStds = res.results.filter((s) => s.productCategory === 'Mobile Phone');
        if (mobileStds.length > 0) {
          setSelectedStandards(mobileStds);
        }
      }
    } catch (err) {
      setStandardsError(err instanceof Error ? err.message : 'Unable to fetch BIS standards.');
    } finally {
      setStandardsLoading(false);
    }
  }

  async function fetchUpdates(scheme: string, q: string) {
    setUpdatesLoading(true);
    try {
      const res = await api.getQcoUpdates({ scheme, q });
      setUpdates(res.updates);
    } catch {
      // handled cleanly in UI
    } finally {
      setUpdatesLoading(false);
    }
  }

  function handleSearchSubmit(e: FormEvent) {
    e.preventDefault();
    void fetchStandards(searchQuery);
  }

  function handleSelectProductStandards(product: string, matched: StandardItem[]) {
    setSelectedProduct(product);
    setSelectedStandards(matched);
    setSampleLoaded(false);
    setUploadedFile(null);
    setAuditError(null);
    onNavigateView('audit-upload');
  }

  function handleFileSelected(file: File) {
    setUploadedFile(file);
    setSampleLoaded(false);
    setSamplePreview(null);
    setAuditError(null);
  }

  function handleDrop(e: DragEvent<HTMLDivElement>) {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleFileSelected(file);
    }
  }

  function handleFileInput(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (file) {
      handleFileSelected(file);
    }
  }

  async function handleLoadSampleReport() {
    setAuditError(null);
    try {
      const res = await api.getSampleReportPreview();
      setSampleLoaded(true);
      setUploadedFile(null);
      setSamplePreview(res.previewText);
      setSelectedProduct(res.productName);
    } catch (err) {
      setAuditError(err instanceof Error ? err.message : 'Unable to load sample report.');
    }
  }

  async function handleRunAudit() {
    setAuditError(null);
    if (!sampleLoaded && !uploadedFile && !specText.trim()) {
      setAuditError('Please upload a test report file, load the sample Mobile Phone report, or enter product specifications.');
      return;
    }

    setAuditRunning(true);
    try {
      const res = await api.runAudit({
        productName: selectedProduct,
        standardIds: selectedStandards.map((s) => s.id),
        useSample: sampleLoaded,
        file: uploadedFile,
        specText,
      });
      setCurrentAudit(res);
      setExpandedFindingIdx(null);
      onNavigateView('audit-result');
    } catch (err) {
      setAuditError(err instanceof Error ? err.message : 'Compliance audit failed.');
    } finally {
      setAuditRunning(false);
    }
  }

  function handleDownloadReport(audit: AuditResult) {
    const lines = [
      'BIS MITRA — COMPLIANCE READINESS & GAP ANALYSIS REPORT',
      '======================================================',
      `Product: ${audit.productName}`,
      `Applicable Standards: ${audit.standardLabel}`,
      `Evaluated File: ${audit.fileName}`,
      `Readiness Score: ${audit.readinessScore} / 100 (${audit.statusLabel})`,
      `Generated: ${audit.createdAt}`,
      '',
      'SUMMARY',
      audit.summary,
      '',
      'CLAUSE EVALUATION FINDINGS',
      ...audit.findings.map(
        (f, i) =>
          `${i + 1}. [${f.status}] ${f.title}\n   Detail: ${f.detail}\n   Action: ${f.remediationStep}`
      ),
      '',
      'REMEDIATION CHECKLIST',
      ...audit.remediationChecklist.map((item, i) => `${i + 1}. ${item}`),
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `BIS_MITRA_Audit_${audit.productName.replace(/\s+/g, '_')}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  const targetStandardLabel =
    selectedStandards.length > 0
      ? selectedStandards.map((s) => s.isNumber.split(':')[0].trim()).join(' & ')
      : 'IS 13252 (Part 1) & IS 16333 (Part 3)';

  const testingParameters =
    selectedProduct.toLowerCase().includes('mobile') || selectedStandards.length === 0
      ? DEFAULT_MOBILE_TESTING_PARAMS
      : Array.from(new Set(selectedStandards.flatMap((s) => s.testingParameters))).slice(0, 4);

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#0B0B0B] text-white pb-24">
      <div className="max-w-[1260px] mx-auto px-6 md:px-10 py-10 md:py-14">
        {/* 1. WORKSPACE FEATURE SELECTION */}
        {currentView === 'workspace' && (
          <div className="space-y-12">
            <div className="space-y-3">
              <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight text-white">
                What would you like to do today?
              </h1>
              <p className="text-base text-[#A1A1AA]">
                Select a compliance workflow to begin.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <button
                type="button"
                onClick={() => onNavigateView('standards')}
                className="group text-left rounded-2xl bg-[#111111] border border-white/15 hover:border-white/45 p-8 transition-all flex flex-col justify-between min-h-[210px] cursor-pointer"
              >
                <div className="flex items-start justify-between">
                  <div className="w-12 h-12 rounded-xl border border-white/20 flex items-center justify-center bg-white/[0.03] group-hover:bg-white group-hover:text-[#0B0B0B] transition-colors">
                    <FileSearch className="w-6 h-6" />
                  </div>
                  <ArrowRight className="w-5 h-5 text-[#A1A1AA] group-hover:text-white group-hover:translate-x-0.5 transition-all" />
                </div>
                <div className="space-y-2 pt-6">
                  <h2 className="font-display text-2xl font-semibold text-white">Find Standards</h2>
                  <p className="text-sm text-[#A1A1AA]">
                    Identify applicable IS/IEC standards for your product
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigateView('audit-upload')}
                className="group text-left rounded-2xl bg-[#111111] border border-white/15 hover:border-white/45 p-8 transition-all flex flex-col justify-between min-h-[210px] cursor-pointer"
              >
                <div className="flex items-start justify-between">
                  <div className="w-12 h-12 rounded-xl border border-white/20 flex items-center justify-center bg-white/[0.03] group-hover:bg-white group-hover:text-[#0B0B0B] transition-colors">
                    <ShieldCheck className="w-6 h-6" />
                  </div>
                  <ArrowRight className="w-5 h-5 text-[#A1A1AA] group-hover:text-white group-hover:translate-x-0.5 transition-all" />
                </div>
                <div className="space-y-2 pt-6">
                  <h2 className="font-display text-2xl font-semibold text-white">Check Compliance</h2>
                  <p className="text-sm text-[#A1A1AA]">
                    Upload specs or test reports for AI gap analysis
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigateView('guide')}
                className="group text-left rounded-2xl bg-[#111111] border border-white/15 hover:border-white/45 p-8 transition-all flex flex-col justify-between min-h-[210px] cursor-pointer"
              >
                <div className="flex items-start justify-between">
                  <div className="w-12 h-12 rounded-xl border border-white/20 flex items-center justify-center bg-white/[0.03] group-hover:bg-white group-hover:text-[#0B0B0B] transition-colors">
                    <BookOpen className="w-6 h-6" />
                  </div>
                  <ArrowRight className="w-5 h-5 text-[#A1A1AA] group-hover:text-white group-hover:translate-x-0.5 transition-all" />
                </div>
                <div className="space-y-2 pt-6">
                  <h2 className="font-display text-2xl font-semibold text-white">Application Guide</h2>
                  <p className="text-sm text-[#A1A1AA]">
                    Step-by-step BIS ISI &amp; CRS portal filing roadmap
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => onNavigateView('updates')}
                className="group text-left rounded-2xl bg-[#111111] border border-white/15 hover:border-white/45 p-8 transition-all flex flex-col justify-between min-h-[210px] cursor-pointer"
              >
                <div className="flex items-start justify-between">
                  <div className="w-12 h-12 rounded-xl border border-white/20 flex items-center justify-center bg-white/[0.03] group-hover:bg-white group-hover:text-[#0B0B0B] transition-colors">
                    <Bell className="w-6 h-6" />
                  </div>
                  <ArrowRight className="w-5 h-5 text-[#A1A1AA] group-hover:text-white group-hover:translate-x-0.5 transition-all" />
                </div>
                <div className="space-y-2 pt-6">
                  <h2 className="font-display text-2xl font-semibold text-white">Standard Updates</h2>
                  <p className="text-sm text-[#A1A1AA]">
                    Track latest QCO deadlines &amp; amendments
                  </p>
                </div>
              </button>
            </div>

            {auditHistory.length > 0 && (
              <div className="pt-4 space-y-4">
                <h2 className="font-display text-lg font-semibold text-white">Recent Compliance Audits</h2>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {auditHistory.slice(0, 4).map((audit) => (
                    <button
                      key={audit.auditId}
                      type="button"
                      onClick={() => {
                        setCurrentAudit(audit);
                        onNavigateView('audit-result');
                      }}
                      className="text-left rounded-xl bg-[#111111] border border-white/12 hover:border-white/35 p-5 flex items-center justify-between gap-4 transition-colors cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="font-medium text-white truncate">{audit.productName}</p>
                        <p className="text-xs text-[#A1A1AA] truncate mt-0.5">{audit.fileName}</p>
                      </div>
                      <span className="font-mono text-sm font-semibold text-white shrink-0">
                        {audit.readinessScore} / 100
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* 2. FIND APPLICABLE BIS STANDARDS */}
        {currentView === 'standards' && (
          <div className="space-y-8">
            <button
              type="button"
              onClick={() => onNavigateView('workspace')}
              className="inline-flex items-center gap-2 text-sm text-[#A1A1AA] hover:text-white transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>← Back to Workspace</span>
            </button>

            <div className="space-y-2">
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
                Find Applicable BIS Standards
              </h1>
              <p className="text-sm sm:text-base text-[#A1A1AA]">
                Search by product category, IS number, or IEC equivalent to identify mandatory BIS certification schemes.
              </p>
            </div>

            {/* Search Bar */}
            <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#A1A1AA] absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search product or standard (e.g., Mobile Phone, Lithium Battery, IS 13252)..."
                  aria-label="Search BIS standards"
                  className="w-full rounded-full bg-[#111111] border border-white/20 focus:border-white pl-11 pr-5 py-3.5 text-sm text-white placeholder-[#71717A] focus:outline-none transition-colors"
                />
              </div>
              <button
                type="submit"
                className="px-7 py-3.5 rounded-full bg-white text-[#0B0B0B] font-semibold text-sm hover:bg-neutral-200 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Search
              </button>
            </form>

            {/* Quick Product Filter Buttons */}
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-[#A1A1AA] mr-1">Quick lookup:</span>
              {['Mobile Phone', 'Lithium Battery', 'LED Lamp', 'Solar Inverter', 'Household Appliances', 'Steel'].map(
                (term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => {
                      setSearchQuery(term);
                      void fetchStandards(term);
                    }}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                      searchQuery.toLowerCase() === term.toLowerCase()
                        ? 'bg-white text-[#0B0B0B] border-white'
                        : 'border-white/15 text-[#A1A1AA] hover:text-white hover:border-white/35'
                    }`}
                  >
                    {term}
                  </button>
                )
              )}
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    void fetchStandards('');
                  }}
                  className="px-3 py-1.5 text-xs text-[#A1A1AA] hover:text-white underline underline-offset-4 cursor-pointer"
                >
                  Show all
                </button>
              )}
            </div>

            {standardsError && (
              <div className="rounded-xl bg-[#1C1212] border border-red-400/35 px-4 py-3 text-sm text-red-200">
                {standardsError}
              </div>
            )}

            {standardsLoading ? (
              <div className="py-14 flex items-center justify-center gap-3 text-sm text-[#A1A1AA]">
                <Loader2 className="w-4 h-4 animate-spin text-white" />
                <span>Searching BIS Standards registry...</span>
              </div>
            ) : standards.length === 0 ? (
              <div className="rounded-2xl bg-[#111111] border border-white/15 p-10 text-center space-y-3">
                <p className="text-base font-medium text-white">No standards matched &ldquo;{searchQuery}&rdquo;</p>
                <p className="text-sm text-[#A1A1AA]">
                  Try searching for Mobile Phone, Lithium Battery, LED, Solar Inverter, or Household Appliances.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('Mobile Phone');
                    void fetchStandards('Mobile Phone');
                  }}
                  className="px-5 py-2.5 rounded-full bg-white text-[#0B0B0B] text-xs font-semibold hover:bg-neutral-200 transition-colors cursor-pointer"
                >
                  Search Mobile Phone Standards
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-5">
                {standards.map((std) => {
                  const categoryPeers = standards.filter((s) => s.productCategory === std.productCategory);
                  return (
                    <div
                      key={std.id}
                      className="rounded-2xl bg-[#111111] border border-white/15 p-6 md:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6"
                    >
                      <div className="space-y-3 max-w-3xl">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono">
                          <span className="text-white font-semibold border border-white/25 px-2.5 py-0.5 rounded">
                            {std.scheme}
                          </span>
                          <span className="text-[#A1A1AA]">{std.qcoStatus}</span>
                          <span className="text-[#71717A]" aria-hidden="true">·</span>
                          <span className="text-[#A1A1AA]">{std.productCategory}</span>
                        </div>

                        <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                          {std.isNumber} / {std.iecEquivalent}
                        </h2>

                        <p className="text-base text-white/90 font-medium">{std.title}</p>
                        <p className="text-sm text-[#A1A1AA] leading-relaxed">{std.scopeSummary}</p>
                      </div>

                      <div className="flex flex-wrap sm:flex-nowrap lg:flex-col items-stretch sm:items-center lg:items-end gap-3 shrink-0">
                        <button
                          type="button"
                          onClick={() => setDetailStandard(std)}
                          className="px-5 py-2.5 rounded-full border border-white/20 text-white text-sm font-medium hover:bg-white/[0.08] transition-colors whitespace-nowrap cursor-pointer"
                        >
                          View Standard Details
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleSelectProductStandards(
                              std.productCategory,
                              categoryPeers.length > 0 ? categoryPeers : [std]
                            )
                          }
                          className="px-6 py-2.5 rounded-full bg-white text-[#0B0B0B] text-sm font-semibold hover:bg-neutral-200 transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                        >
                          <span>Check Compliance →</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* 3. COMPLIANCE CHECK — UPLOAD TEST REPORT */}
        {currentView === 'audit-upload' && (
          <div className="space-y-8">
            <button
              type="button"
              onClick={() => onNavigateView('workspace')}
              className="inline-flex items-center gap-2 text-sm text-[#A1A1AA] hover:text-white transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>← Back to Workspace</span>
            </button>

            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/12 pb-6">
              <div className="space-y-2.5">
                <span className="inline-block font-mono text-xs text-white border border-white/25 px-3 py-1 rounded">
                  {targetStandardLabel}
                </span>
                <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
                  Compliance Check — {selectedProduct}
                </h1>
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="audit-product-select" className="text-xs text-[#A1A1AA] whitespace-nowrap">
                  Target Product:
                </label>
                <select
                  id="audit-product-select"
                  value={selectedProduct}
                  onChange={(e) => {
                    const nextProd = e.target.value;
                    setSelectedProduct(nextProd);
                    const peers = standards.filter((s) => s.productCategory === nextProd);
                    if (peers.length > 0) setSelectedStandards(peers);
                  }}
                  className="rounded-lg bg-[#111111] border border-white/20 px-3 py-2 text-sm text-white focus:outline-none focus:border-white"
                >
                  <option value="Mobile Phone">Mobile Phone</option>
                  <option value="Lithium Battery & Power Bank">Lithium Battery &amp; Power Bank</option>
                  <option value="LED Driver & Lighting">LED Driver &amp; Lighting</option>
                  <option value="LED Lamp">LED Lamp</option>
                  <option value="Household Electrical Appliances">Household Electrical Appliances</option>
                  <option value="Solar Inverter">Solar Inverter</option>
                  <option value="Steel & Construction Materials">Steel &amp; Construction Materials</option>
                </select>
              </div>
            </div>

            {auditError && (
              <div className="rounded-xl bg-[#1C1212] border border-red-400/35 px-4 py-3 text-sm text-red-200">
                {auditError}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left Side: Dropzone + Sample Loader + Run Audit */}
              <div className="lg:col-span-7 space-y-5">
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragging(true);
                  }}
                  onDragLeave={() => setIsDragging(false)}
                  onDrop={handleDrop}
                  className={`rounded-2xl border-2 border-dashed p-8 md:p-10 text-center transition-colors ${
                    isDragging
                      ? 'border-white bg-white/[0.06]'
                      : 'border-white/25 bg-[#111111] hover:border-white/40'
                  }`}
                >
                  <div className="w-12 h-12 rounded-xl border border-white/20 bg-white/[0.04] flex items-center justify-center mx-auto mb-4">
                    <FileUp className="w-6 h-6 text-white" />
                  </div>

                  <p className="font-display text-lg font-semibold text-white">
                    Upload NABL Test Report or Product Specification
                  </p>
                  <p className="text-sm text-[#A1A1AA] mt-1.5">
                    Supports PDF, DOCX, TXT, CSV, PNG, or JPG up to 10 MB.
                  </p>

                  <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                    <label className="px-5 py-2.5 rounded-full bg-white text-[#0B0B0B] font-semibold text-xs hover:bg-neutral-200 transition-colors cursor-pointer">
                      <span>Choose File</span>
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx,.txt,.csv,.json,.png,.jpg,.jpeg,.webp"
                        onChange={handleFileInput}
                        className="sr-only"
                      />
                    </label>

                    <button
                      type="button"
                      onClick={handleLoadSampleReport}
                      className="px-5 py-2.5 rounded-full border border-white/25 text-white font-medium text-xs hover:bg-white/[0.08] transition-colors cursor-pointer"
                    >
                      Load Sample: Mobile_Phone_Test_Report_2026.pdf
                    </button>
                  </div>

                  {(uploadedFile || sampleLoaded) && (
                    <div className="mt-6 rounded-xl bg-[#0B0B0B] border border-white/20 px-4 py-3 text-left flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <FileText className="w-4 h-4 text-white shrink-0" />
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-white truncate">
                            {sampleLoaded ? 'Mobile_Phone_Test_Report_2026.pdf' : uploadedFile?.name}
                          </p>
                          <p className="font-mono text-xs text-[#A1A1AA]">
                            {sampleLoaded
                              ? 'Sample NABL / BIS Report Loaded'
                              : `${((uploadedFile?.size ?? 0) / 1024).toFixed(1)} KB ready for audit`}
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setUploadedFile(null);
                          setSampleLoaded(false);
                          setSamplePreview(null);
                        }}
                        aria-label="Remove selected report"
                        className="text-[#A1A1AA] hover:text-white p-1 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}

                  {samplePreview && (
                    <pre className="mt-4 rounded-xl bg-[#0B0B0B] border border-white/12 p-4 text-left font-mono text-xs text-[#A1A1AA] overflow-x-auto max-h-40 whitespace-pre-wrap">
                      {samplePreview}
                    </pre>
                  )}
                </div>

                <div>
                  <label htmlFor="audit-spec-notes" className="block text-xs font-medium text-[#A1A1AA] mb-2">
                    Optional Additional Product Specs or Lab Clause Notes
                  </label>
                  <textarea
                    id="audit-spec-notes"
                    rows={3}
                    value={specText}
                    onChange={(e) => setSpecText(e.target.value)}
                    placeholder="Paste supplementary compliance notes (e.g., SAR readings, e-labeling status, NABL certificate date)..."
                    className="w-full rounded-xl bg-[#111111] border border-white/15 focus:border-white px-4 py-3 text-sm text-white placeholder-[#52525B] focus:outline-none transition-colors"
                  />
                </div>

                <button
                  type="button"
                  disabled={auditRunning}
                  onClick={handleRunAudit}
                  className="w-full sm:w-auto px-8 py-3.5 rounded-full bg-white text-[#0B0B0B] font-semibold text-sm hover:bg-neutral-200 disabled:opacity-50 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  {auditRunning && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>Run Predictive Audit →</span>
                </button>
              </div>

              {/* Right Side: Key Testing Parameters */}
              <div className="lg:col-span-5 rounded-2xl bg-[#111111] border border-white/15 p-7 space-y-5">
                <div className="space-y-1">
                  <h2 className="font-display text-lg font-semibold text-white">Key Testing Parameters</h2>
                  <p className="text-xs text-[#A1A1AA]">
                    Evaluated clauses and statutory checkpoints for {selectedProduct}
                  </p>
                </div>

                <div className="divide-y divide-white/10">
                  {testingParameters.map((param) => (
                    <div key={param} className="py-3.5 first:pt-0 last:pb-0 flex items-start gap-3">
                      <ClipboardCheck className="w-4 h-4 text-white shrink-0 mt-0.5" />
                      <p className="text-sm text-white/90 leading-relaxed">{param}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 4. COMPLIANCE READINESS & GAP ANALYSIS */}
        {currentView === 'audit-result' && currentAudit && (
          <div className="space-y-8">
            <div className="no-print flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-5">
                <button
                  type="button"
                  onClick={() => onNavigateView('workspace')}
                  className="inline-flex items-center gap-2 text-sm text-[#A1A1AA] hover:text-white transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>← Back to Workspace</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateView('audit-upload')}
                  className="text-sm text-[#A1A1AA] hover:text-white underline underline-offset-4 transition-colors cursor-pointer"
                >
                  Run Another Audit
                </button>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => handleDownloadReport(currentAudit)}
                  className="px-4 py-2 rounded-full border border-white/20 text-xs font-medium text-white hover:bg-white/[0.08] transition-colors inline-flex items-center gap-2 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download Report</span>
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-4 py-2 rounded-full border border-white/20 text-xs font-medium text-white hover:bg-white/[0.08] transition-colors inline-flex items-center gap-2 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>Print Report</span>
                </button>
              </div>
            </div>

            <div className="space-y-2 border-b border-white/12 pb-6">
              <p className="font-mono text-xs text-[#A1A1AA]">
                Audit Report: {currentAudit.productName} · {currentAudit.standardLabel} · {currentAudit.fileName}
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
                Compliance Readiness &amp; Gap Analysis
              </h1>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              {/* Left Card: Readiness Score Arc */}
              <div className="lg:col-span-5 rounded-2xl bg-[#111111] border border-white/15 p-8 flex flex-col items-center text-center space-y-6">
                <div className="relative w-52 h-52 flex items-center justify-center">
                  <svg viewBox="0 0 180 180" className="w-full h-full -rotate-90">
                    <circle
                      cx="90"
                      cy="90"
                      r="74"
                      fill="none"
                      stroke="rgba(255,255,255,0.12)"
                      strokeWidth="10"
                    />
                    <circle
                      cx="90"
                      cy="90"
                      r="74"
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth="10"
                      strokeLinecap="round"
                      strokeDasharray={2 * Math.PI * 74}
                      strokeDashoffset={2 * Math.PI * 74 * (1 - currentAudit.readinessScore / 100)}
                    />
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center">
                    <span className="font-mono text-4xl font-bold text-white tabular-nums">
                      {currentAudit.readinessScore} / 100
                    </span>
                  </div>
                </div>

                <div className="space-y-2">
                  <h2 className="font-display text-xl font-semibold text-white">
                    {currentAudit.statusLabel}
                  </h2>
                  <p className="text-sm text-[#A1A1AA] leading-relaxed">
                    {currentAudit.summary}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigateView('guide')}
                  className="no-print w-full py-3.5 px-6 rounded-full bg-white text-[#0B0B0B] font-semibold text-sm hover:bg-neutral-200 transition-colors inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>View Application Guide →</span>
                </button>
              </div>

              {/* Right Card: Itemized Clause Status Rows */}
              <div className="lg:col-span-7 rounded-2xl bg-[#111111] border border-white/15 p-7 space-y-5">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-semibold text-white">Clause Verification Breakdown</h2>
                  <span className="font-mono text-xs text-[#A1A1AA]">
                    {currentAudit.findings.filter((f) => f.status === 'PASS').length} PASS ·{' '}
                    {currentAudit.findings.filter((f) => f.status === 'GAP').length} GAP
                  </span>
                </div>

                <div className="divide-y divide-white/12">
                  {currentAudit.findings.map((finding, idx) => {
                    const isPass = finding.status === 'PASS';
                    const isExpanded = expandedFindingIdx === idx;
                    return (
                      <div key={finding.title} className="py-4 first:pt-1 last:pb-1 space-y-2">
                        <button
                          type="button"
                          onClick={() => setExpandedFindingIdx(isExpanded ? null : idx)}
                          className="w-full text-left flex items-start justify-between gap-4 cursor-pointer"
                        >
                          <div className="flex items-start gap-3">
                            <span
                              className={`font-mono text-xs font-semibold px-2 py-0.5 rounded shrink-0 mt-0.5 ${
                                isPass
                                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-400/30'
                                  : 'bg-amber-500/15 text-amber-300 border border-amber-400/30'
                              }`}
                            >
                              [{finding.status}]
                            </span>
                            <span className="text-sm font-medium text-white leading-snug">
                              {finding.title}
                            </span>
                          </div>
                          <span className="text-xs text-[#A1A1AA] shrink-0">
                            {isExpanded ? 'Hide' : 'Details'}
                          </span>
                        </button>

                        {isExpanded && (
                          <div className="pl-16 space-y-1.5 text-xs text-[#A1A1AA]">
                            <p>{finding.detail}</p>
                            <p className="text-white/90">
                              <span className="font-medium text-white">Action: </span>
                              {finding.remediationStep}
                            </p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {currentAudit.remediationChecklist.length > 0 && (
                  <div className="pt-4 border-t border-white/12 space-y-2.5">
                    <h3 className="font-display text-sm font-semibold text-white">
                      Recommended Remediation Steps
                    </h3>
                    <ul className="space-y-1.5 text-xs text-[#A1A1AA]">
                      {currentAudit.remediationChecklist.map((step) => (
                        <li key={step} className="flex items-start gap-2">
                          <span className="text-white mt-0.5">•</span>
                          <span>{step}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 5. BIS CRS APPLICATION & CERTIFICATION GUIDE */}
        {currentView === 'guide' && (
          <div className="space-y-8">
            <button
              type="button"
              onClick={() => onNavigateView('workspace')}
              className="inline-flex items-center gap-2 text-sm text-[#A1A1AA] hover:text-white transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>← Back to Workspace</span>
            </button>

            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-white/12 pb-6">
              <div className="space-y-2">
                <p className="font-mono text-xs text-[#A1A1AA]">
                  {currentAudit ? `${currentAudit.productName} — ${currentAudit.standardLabel}` : 'Mobile Phone — IS 13252 (Part 1) & IS 16333 (Part 3)'}
                </p>
                <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
                  BIS {guideScheme} Application &amp; Certification Guide
                </h1>
              </div>

              <div className="flex items-center gap-1 p-1 rounded-full bg-[#141414] border border-white/15 shrink-0">
                <button
                  type="button"
                  onClick={() => setGuideScheme('CRS')}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    guideScheme === 'CRS' ? 'bg-white text-[#0B0B0B]' : 'text-[#A1A1AA] hover:text-white'
                  }`}
                >
                  CRS Scheme
                </button>
                <button
                  type="button"
                  onClick={() => setGuideScheme('ISI')}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                    guideScheme === 'ISI' ? 'bg-white text-[#0B0B0B]' : 'text-[#A1A1AA] hover:text-white'
                  }`}
                >
                  ISI Scheme-I
                </button>
              </div>
            </div>

            {/* 4-Step Milestone Tracker */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {(guideScheme === 'CRS'
                ? [
                    {
                      title: 'Fix 2 Clause Gaps',
                      badge: 'Completed',
                      desc: 'Resolve IS 16333 (Part 3) regional script font logs and renew NABL equipment calibration.',
                    },
                    {
                      title: 'BIS Recognized Lab Testing',
                      badge: 'In Progress',
                      desc: 'Submit handset samples to an Indian BIS-recognized lab for IS 13252 & IS 16333 testing.',
                    },
                    {
                      title: 'Manakonline Form-I Filing',
                      badge: 'Ready',
                      desc: 'File Form-I with NABL test report (<90 days), AIR nomination, and brand authorization.',
                    },
                    {
                      title: 'Grant of Registration (R-Number)',
                      badge: 'Est. 15 Days',
                      desc: 'Receive BIS CRS registration letter and apply Standard Mark + R-Number on device & box.',
                    },
                  ]
                : [
                    {
                      title: 'In-House QC Lab Readiness',
                      badge: 'Completed',
                      desc: 'Verify calibration of factory test equipment per Scheme-I Testing & Inspection (STI).',
                    },
                    {
                      title: 'Manakonline Scheme-I Application',
                      badge: 'In Progress',
                      desc: 'Submit factory layout, manufacturing process flow, and raw material records.',
                    },
                    {
                      title: 'BIS Officer Factory Inspection',
                      badge: 'Ready',
                      desc: 'Witnessed sample testing at factory premises and dispatch of sealed sample to BIS lab.',
                    },
                    {
                      title: 'Grant of ISI Licence (CM/L)',
                      badge: 'Est. 45 Days',
                      desc: 'Receive CM/L license number and affix official ISI Standard Mark before commercial dispatch.',
                    },
                  ]
              ).map((step) => (
                <div
                  key={step.title}
                  className="rounded-2xl bg-[#111111] border border-white/15 p-6 flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    <span className="inline-block font-mono text-xs text-white border border-white/25 px-2.5 py-0.5 rounded">
                      {step.badge}
                    </span>
                    <h2 className="font-display text-lg font-semibold text-white">{step.title}</h2>
                    <p className="text-xs text-[#A1A1AA] leading-relaxed">{step.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* Interactive Manakonline Filing Dossier Checklist */}
            <div className="rounded-2xl bg-[#111111] border border-white/15 p-7 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h2 className="font-display text-lg font-semibold text-white">
                  Manakonline Filing Document Checklist
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigateView('audit-upload')}
                  className="text-xs text-white underline underline-offset-4 hover:opacity-80 cursor-pointer self-start sm:self-auto"
                >
                  Re-run Pre-Submission Audit →
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {[
                  { id: 'lab_report', label: 'Signed BIS-Recognized / NABL Lab Test Report (< 90 days)' },
                  { id: 'air_letter', label: 'Authorized Indian Representative (AIR) Nomination & Undertaking' },
                  { id: 'brand_auth', label: 'Trademark Registration & Brand Authorization Letter' },
                  { id: 'elabel_artwork', label: 'CRS Standard Mark & R-Number Packaging / E-Label Artwork' },
                ].map((doc) => {
                  const checked = Boolean(checkedDossierItems[doc.id]);
                  return (
                    <button
                      key={doc.id}
                      type="button"
                      onClick={() =>
                        setCheckedDossierItems((prev) => ({ ...prev, [doc.id]: !prev[doc.id] }))
                      }
                      className={`text-left rounded-xl border px-4 py-3.5 flex items-center gap-3 transition-colors cursor-pointer ${
                        checked
                          ? 'bg-white/[0.06] border-white/35 text-white'
                          : 'bg-[#0B0B0B] border-white/12 text-[#A1A1AA] hover:text-white'
                      }`}
                    >
                      <CheckCircle2 className={`w-4 h-4 shrink-0 ${checked ? 'text-white' : 'text-[#52525B]'}`} />
                      <span className="text-xs sm:text-sm">{doc.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Bottom Latest Standard Updates Alert Strip */}
            <div className="rounded-2xl bg-[#151515] border border-white/25 p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-white shrink-0 mt-0.5" />
                <div>
                  <p className="font-mono text-xs text-[#A1A1AA] uppercase tracking-wider mb-1">
                    Latest Standard Updates
                  </p>
                  <p className="text-sm text-white">
                    QCO Alert: Mobile Phone Handsets require mandatory compliance with both IS 13252 (Part 1) &amp; IS 16333 (Part 3) prior to import or sale in India
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigateView('updates')}
                className="px-4 py-2 rounded-full border border-white/25 text-xs font-medium text-white hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                View All Updates →
              </button>
            </div>
          </div>
        )}

        {/* 6. STANDARD UPDATES (QCO & AMENDMENT RADAR) */}
        {currentView === 'updates' && (
          <div className="space-y-8">
            <button
              type="button"
              onClick={() => onNavigateView('workspace')}
              className="inline-flex items-center gap-2 text-sm text-[#A1A1AA] hover:text-white transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>← Back to Workspace</span>
            </button>

            <div className="space-y-2">
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-white">
                Standard Updates &amp; QCO Radar
              </h1>
              <p className="text-sm sm:text-base text-[#A1A1AA]">
                Track active Quality Control Orders, MeitY/DPIIT deadlines, and BIS labeling circulars.
              </p>
            </div>

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex flex-wrap items-center gap-1 p-1 rounded-full bg-[#141414] border border-white/15 w-fit">
                {(['ALL', 'CRS', 'ISI', 'MANDATORY QCO'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setUpdatesFilter(tab)}
                    className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                      updatesFilter === tab ? 'bg-white text-[#0B0B0B]' : 'text-[#A1A1AA] hover:text-white'
                    }`}
                  >
                    {tab === 'ALL' ? 'All Updates' : tab}
                  </button>
                ))}
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void fetchUpdates(updatesFilter, updatesQuery);
                }}
                className="flex items-center gap-2 w-full md:w-80"
              >
                <input
                  type="text"
                  value={updatesQuery}
                  onChange={(e) => setUpdatesQuery(e.target.value)}
                  placeholder="Filter by IS number or ministry..."
                  className="flex-1 rounded-full bg-[#111111] border border-white/15 focus:border-white px-4 py-2 text-xs text-white placeholder-[#71717A] focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-full bg-white text-[#0B0B0B] text-xs font-semibold hover:bg-neutral-200 transition-colors cursor-pointer"
                >
                  Filter
                </button>
              </form>
            </div>

            {updatesLoading ? (
              <div className="py-12 flex items-center justify-center gap-2 text-sm text-[#A1A1AA]">
                <Loader2 className="w-4 h-4 animate-spin text-white" />
                <span>Loading QCO radar...</span>
              </div>
            ) : (
              <div className="space-y-4">
                {updates.map((u) => (
                  <div
                    key={u.id}
                    className="rounded-2xl bg-[#111111] border border-white/15 p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
                  >
                    <div className="space-y-2.5 max-w-3xl">
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-mono">
                        <span className="text-white font-semibold border border-white/25 px-2 py-0.5 rounded">
                          {u.severity}
                        </span>
                        <span className="text-[#A1A1AA]">{u.scheme}</span>
                        <span className="text-[#71717A]" aria-hidden="true">·</span>
                        <span className="text-[#A1A1AA]">{u.ministry}</span>
                        <span className="text-[#71717A]" aria-hidden="true">·</span>
                        <span className="text-[#A1A1AA]">Effective {u.effectiveDate}</span>
                      </div>

                      <h2 className="font-display text-lg sm:text-xl font-semibold text-white">{u.title}</h2>
                      <p className="text-sm text-[#A1A1AA] leading-relaxed">{u.summary}</p>
                      <p className="font-mono text-xs text-[#71717A]">
                        Ref: {u.notificationRef} · {u.isNumber}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setSelectedProduct(u.isNumber.includes('13252') ? 'Mobile Phone' : u.ministry);
                        onNavigateView('audit-upload');
                      }}
                      className="px-5 py-2.5 rounded-full bg-white text-[#0B0B0B] text-xs font-semibold hover:bg-neutral-200 transition-colors whitespace-nowrap shrink-0 self-start lg:self-center cursor-pointer"
                    >
                      Check Compliance →
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* STANDARD DETAIL MODAL */}
      {detailStandard && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="standard-detail-title"
        >
          <div className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-2xl bg-[#111111] border border-white/20 p-7 md:p-8 space-y-6">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1.5">
                <p className="font-mono text-xs text-[#A1A1AA]">
                  {detailStandard.scheme} · {detailStandard.qcoStatus}
                </p>
                <h2 id="standard-detail-title" className="font-display text-2xl font-bold text-white">
                  {detailStandard.isNumber} / {detailStandard.iecEquivalent}
                </h2>
                <p className="text-sm text-white/90 font-medium">{detailStandard.title}</p>
              </div>
              <button
                type="button"
                onClick={() => setDetailStandard(null)}
                aria-label="Close standard details"
                className="p-2 rounded-lg text-[#A1A1AA] hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-4 border-y border-white/12 text-xs">
              <div>
                <p className="text-[#71717A] mb-1">Controlling Ministry</p>
                <p className="text-white font-medium">{detailStandard.ministry}</p>
              </div>
              <div>
                <p className="text-[#71717A] mb-1">QCO Reference</p>
                <p className="text-white font-mono">{detailStandard.qcoNumber}</p>
              </div>
              <div>
                <p className="text-[#71717A] mb-1">Effective Date</p>
                <p className="text-white font-mono">{detailStandard.effectiveDate}</p>
              </div>
              <div>
                <p className="text-[#71717A] mb-1">Est. Grant Timeline</p>
                <p className="text-white font-mono">{detailStandard.timelineDays} Working Days</p>
              </div>
            </div>

            <div className="space-y-2">
              <h3 className="font-display text-sm font-semibold text-white">Scope &amp; Applicability</h3>
              <p className="text-sm text-[#A1A1AA] leading-relaxed">{detailStandard.scopeSummary}</p>
            </div>

            <div className="space-y-3">
              <h3 className="font-display text-sm font-semibold text-white">Critical Clauses</h3>
              <div className="space-y-2.5">
                {detailStandard.keyClauses.map((c) => (
                  <div key={c.clause} className="rounded-xl bg-[#0B0B0B] border border-white/12 p-3.5">
                    <p className="font-mono text-xs text-white font-semibold">
                      {c.clause} — {c.title}
                    </p>
                    <p className="text-xs text-[#A1A1AA] mt-1">{c.detail}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <h3 className="font-display text-sm font-semibold text-white">Laboratory Requirements</h3>
              <p className="text-xs text-[#A1A1AA] leading-relaxed">{detailStandard.labRequirements}</p>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setDetailStandard(null)}
                className="px-5 py-2.5 rounded-full border border-white/20 text-sm text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const chosen = detailStandard;
                  const peers = standards.filter((s) => s.productCategory === chosen.productCategory);
                  setDetailStandard(null);
                  handleSelectProductStandards(
                    chosen.productCategory,
                    peers.length > 0 ? peers : [chosen]
                  );
                }}
                className="px-6 py-2.5 rounded-full bg-white text-[#0B0B0B] text-sm font-semibold hover:bg-neutral-200 transition-colors cursor-pointer"
              >
                Check Compliance →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
