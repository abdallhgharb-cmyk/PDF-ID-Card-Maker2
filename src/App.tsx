import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  FileDown,
  Loader2,
  PencilLine,
  Printer,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { EditorDrawer } from './components/EditorDrawer';
import { JobCardBlock } from './components/JobCardBlock';
import { OrgChartDiagram } from './components/OrgChartDiagram';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PdfDownloadModal } from './components/PdfDownloadModal';
import { PhotoStamperView } from './components/PhotoStamperView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ReportPages } from './components/ReportPages';
import { ACCENT_PALETTES, DEFAULT_REPORT_DATA, formatStudentCreditLine } from './data/defaultReport';
import { AccentTheme, ActiveTab, ReportData, UploadedImageItem } from './types/report';
import { generateColoredPdf, GeneratedPdfResult } from './utils/canvasPdfGenerator';
import { buildPlainTextReport, downloadOrgChartPng } from './utils/exportUtils';
import {
  computeResponsiveZoom,
  getAndroidFileBridge,
  saveBlobOnNativeAndroid,
} from './utils/reportHelpers';

const STORAGE_KEY = 'fatima_midwifery_assignment_v2';

function loadSavedReport(): ReportData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_REPORT_DATA;
    const parsed = JSON.parse(raw) as Partial<ReportData>;
    const savedSupervisor = parsed.meta?.supervisorName;
    const supervisorName =
      !savedSupervisor || savedSupervisor === 'أستاذ/ة المادة'
        ? DEFAULT_REPORT_DATA.meta.supervisorName
        : savedSupervisor;
    return {
      ...DEFAULT_REPORT_DATA,
      ...parsed,
      meta: {
        ...DEFAULT_REPORT_DATA.meta,
        ...(parsed.meta || {}),
        supervisorName,
      },
      supervision: { ...DEFAULT_REPORT_DATA.supervision, ...(parsed.supervision || {}) },
      includedSections: {
        ...DEFAULT_REPORT_DATA.includedSections,
        ...(parsed.includedSections || {}),
      },
      hospitalOrgLabels: {
        ...DEFAULT_REPORT_DATA.hospitalOrgLabels,
        ...(parsed.hospitalOrgLabels || {}),
      },
      healthCenterOrgLabels: {
        ...DEFAULT_REPORT_DATA.healthCenterOrgLabels,
        ...(parsed.healthCenterOrgLabels || {}),
      },
    };
  } catch {
    return DEFAULT_REPORT_DATA;
  }
}

export default function App() {
  const [data, setData] = useState<ReportData>(loadSavedReport);
  const [activeTab, setActiveTab] = useState<ActiveTab>('preview');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [zoom, setZoom] = useState<number>(() =>
    typeof window !== 'undefined' ? computeResponsiveZoom(window.innerWidth) : 0.92
  );
  const manualZoomRef = useRef(false);
  const quotaWarnedRef = useRef(false);
  const activeBlobUrlRef = useRef<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [printTipOpen, setPrintTipOpen] = useState(false);
  const [pdfModalOpen, setPdfModalOpen] = useState(false);
  const [pdfLoading, setPdfLoading] = useState(false);
  const [pdfProgress, setPdfProgress] = useState({ current: 0, total: 0, label: '' });
  const [pdfError, setPdfError] = useState<string | null>(null);
  const [pdfResult, setPdfResult] = useState<GeneratedPdfResult | null>(null);

  // Sync accent attribute on documentElement for CSS variables
  useEffect(() => {
    document.documentElement.setAttribute('data-accent', data.accent);
  }, [data.accent]);

  // Keep preview zoom fitted cleanly on resize/orientation change until user zooms manually
  useEffect(() => {
    const handleResize = () => {
      if (!manualZoomRef.current) {
        setZoom(computeResponsiveZoom(window.innerWidth));
      }
    };
    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, []);

  // Track active PDF blob URL and release on unmount
  useEffect(() => {
    activeBlobUrlRef.current = pdfResult?.blobUrl ?? null;
  }, [pdfResult]);

  useEffect(() => {
    return () => {
      if (activeBlobUrlRef.current) {
        URL.revokeObjectURL(activeBlobUrlRef.current);
      }
    };
  }, []);

  // Auto-save edits locally in browser
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      quotaWarnedRef.current = false;
    } catch {
      if (!quotaWarnedRef.current) {
        quotaWarnedRef.current = true;
        setToast('امتلأت مساحة الحفظ في المتصفح — قد لا تُحفظ الصور الكبيرة بعد التحديث.');
      }
    }
  }, [data]);

  // Keep toast clean and auto-dismiss
  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(t);
  }, [toast]);

  const showToast = (msg: string) => setToast(msg);

  const handleCopyFullText = async () => {
    const text = buildPlainTextReport(data);
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      showToast('تم نسخ كامل نص التكليف وجاهز للصق في Word أو Google Docs.');
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      showToast('تعذر النسخ التلقائي — يرجى المحاولة مرة أخرى.');
    }
  };

  const handlePrintPdf = () => {
    if (activeTab !== 'preview') {
      setActiveTab('preview');
      window.setTimeout(() => {
        window.print();
      }, 180);
    } else {
      window.print();
    }
  };

  // Release Blob URL memory when modal closes or result changes
  const closePdfModal = () => {
    setPdfModalOpen(false);
    if (pdfResult?.blobUrl) {
      URL.revokeObjectURL(pdfResult.blobUrl);
    }
    setPdfResult(null);
    setPdfError(null);
  };

  const canShareFile = useMemo(() => {
    if (!pdfResult) return false;
    if (getAndroidFileBridge()) return true;
    if (typeof navigator === 'undefined' || typeof navigator.canShare !== 'function') {
      return false;
    }
    try {
      const testFile = new File([pdfResult.blob], pdfResult.filename, {
        type: 'application/pdf',
      });
      return navigator.canShare({ files: [testFile] });
    } catch {
      return false;
    }
  }, [pdfResult]);

  const handleSharePdf = async () => {
    if (!pdfResult) return;
    if (getAndroidFileBridge()) {
      await saveBlobOnNativeAndroid(pdfResult.blob, pdfResult.filename, true);
      return;
    }
    try {
      const file = new File([pdfResult.blob], pdfResult.filename, { type: 'application/pdf' });
      await navigator.share({
        title: data.meta.reportTitle,
        text: formatStudentCreditLine(data),
        files: [file],
      });
    } catch {
      // User dismissed share sheet — do nothing
    }
  };

  const handleDirectDownloadPdf = async () => {
    if (pdfLoading) return;
    if (pdfResult?.blobUrl) {
      URL.revokeObjectURL(pdfResult.blobUrl);
      setPdfResult(null);
    }
    setPdfError(null);
    setPdfProgress({ current: 0, total: 0, label: 'جاري تجهيز الخطوط والصور...' });
    setPdfModalOpen(true);
    setPdfLoading(true);

    try {
      const result = await generateColoredPdf(data, (current, total, label) => {
        setPdfProgress({ current, total, label });
      });
      setPdfResult(result);

      // On native Android APK, save directly to Downloads via AndroidFileBridge
      if (getAndroidFileBridge()) {
        await saveBlobOnNativeAndroid(result.blob, result.filename, false);
        showToast(`تم حفظ ملف PDF في مجلد التنزيلات: ${result.filename}`);
      } else {
        // Attempt immediate automatic download on Android Chrome / desktop
        const anchor = document.createElement('a');
        anchor.href = result.blobUrl;
        anchor.download = result.filename;
        document.body.appendChild(anchor);
        anchor.click();
        document.body.removeChild(anchor);
      }
    } catch (err) {
      console.error('PDF generation failed:', err);
      setPdfError(
        'حدث خطأ غير متوقع أثناء تجهيز ملف PDF على هذا المتصفح. يمكنكِ استخدام زر الحفظ والطباعة بالأسفل.'
      );
    } finally {
      setPdfLoading(false);
    }
  };

  const handleDownloadOrgPng = async () => {
    try {
      await downloadOrgChartPng(data);
      showToast('تم تحميل صورة الهيكل التنظيمي الموقّعة باسمكِ بصيغة PNG.');
    } catch {
      showToast('تعذر تصدير الصورة حالياً.');
    }
  };

  const handleReset = () => {
    setData(DEFAULT_REPORT_DATA);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
    showToast('تمت استعادة البيانات والنصوص الأصلية.');
  };

  const handleUpdateImages = (uploadedImages: UploadedImageItem[]) => {
    setData((prev) => ({ ...prev, uploadedImages }));
  };

  const totalIncludedPages =
    (data.includedSections.cover ? 1 : 0) +
    (data.includedSections.importance ? 2 : 0) +
    (data.includedSections.orgChart ? 1 : 0) +
    (data.includedSections.jobCards ? 2 : 0) +
    (data.includedSections.conclusion ? 1 : 0) +
    (data.includedSections.uploadedImages
      ? data.uploadedImages.filter((i) => i.includeInPdf).length
      : 0);

  return (
    <div className="min-h-screen flex flex-col bg-[#EFF2F3] text-[#142329]">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="no-print sticky top-0 z-30 bg-white/95 backdrop-blur-xs border-b border-[#DCE2E4]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line brand wordmark */}
          <button
            type="button"
            onClick={() => setActiveTab('preview')}
            className="font-display text-2xl font-bold accent-deep-text whitespace-nowrap shrink-0 cursor-pointer"
          >
            منصة التكليف البحثي
          </button>

          {/* Zone 2: 4 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#43555C]">
            {(
              [
                ['preview', 'معاينة PDF'],
                ['orgchart', 'الهيكل التنظيمي'],
                ['cards', 'بطاقات الوصف'],
                ['images', 'دمج الصور'],
              ] as const
            ).map(([tab, label]) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`py-1.5 whitespace-nowrap shrink-0 border-b-2 transition-colors cursor-pointer ${
                  activeTab === tab
                    ? 'accent-text border-current font-semibold'
                    : 'border-transparent hover:text-[#142329]'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center shrink-0">
            <button
              type="button"
              disabled={pdfLoading}
              onClick={handleDirectDownloadPdf}
              className="accent-bg disabled:opacity-75 text-white px-4 sm:px-5 py-2 rounded-lg text-sm font-medium inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              {pdfLoading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileDown className="w-4 h-4" />
              )}
              <span>{pdfLoading ? 'جاري التجهيز...' : 'تحميل ملف PDF'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Tab Switcher (below header, compact) */}
      <div className="no-print md:hidden bg-white border-b border-[#DCE2E4] px-3 py-2 flex items-center gap-1 overflow-x-auto">
        {(
          [
            ['preview', 'معاينة PDF'],
            ['orgchart', 'الهيكل التنظيمي'],
            ['cards', 'بطاقات الوصف'],
            ['images', 'دمج الصور'],
          ] as const
        ).map(([tab, label]) => (
          <button
            key={tab}
            type="button"
            onClick={() => setActiveTab(tab)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              activeTab === tab
                ? 'accent-soft-bg accent-deep-text font-semibold'
                : 'text-[#52656D]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Workspace Toolbar (below top bar) */}
      <div className="no-print bg-[#F7F9FA] border-b border-[#DCE2E4]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
          {/* Student Context Metadata (Unboxed, zero pills) */}
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#52656D]">
            <span className="font-semibold text-[#142329]">{data.meta.studentName}</span>
            <span aria-hidden="true">·</span>
            <span>{data.meta.major} – {data.meta.level}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{totalIncludedPages} صفحات A4</span>
          </div>

          {/* Interactive Actions */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Accent Color Swatches */}
            <div className="hidden sm:flex items-center gap-1.5 px-2.5 py-1.5 bg-white border border-[#DCE2E4] rounded-md">
              {(Object.keys(ACCENT_PALETTES) as AccentTheme[]).map((theme) => (
                <button
                  key={theme}
                  type="button"
                  title={ACCENT_PALETTES[theme].label}
                  aria-label={ACCENT_PALETTES[theme].label}
                  onClick={() => setData((prev) => ({ ...prev, accent: theme }))}
                  className={`w-4 h-4 rounded-sm transition-transform cursor-pointer ${
                    data.accent === theme ? 'scale-110 ring-2 ring-offset-1 ring-[#142329]' : 'opacity-70 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: ACCENT_PALETTES[theme].primary }}
                />
              ))}
            </div>

            {activeTab === 'preview' && (
              <div className="flex items-center bg-white border border-[#DCE2E4] rounded-md overflow-hidden">
                <button
                  type="button"
                  aria-label="تصغير المعاينة"
                  onClick={() => {
                    manualZoomRef.current = true;
                    setZoom((z) => Math.max(0.4, Number((z - 0.1).toFixed(2))));
                  }}
                  className="p-2 text-[#43555C] hover:bg-[#F1F4F5] transition-colors cursor-pointer"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="px-2 text-[11.5px] font-medium tabular-nums text-[#2A3D44] min-w-[46px] text-center">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  aria-label="تكبير المعاينة"
                  onClick={() => {
                    manualZoomRef.current = true;
                    setZoom((z) => Math.min(1.25, Number((z + 0.1).toFixed(2))));
                  }}
                  className="p-2 text-[#43555C] hover:bg-[#F1F4F5] transition-colors cursor-pointer"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handlePrintPdf}
              className="bg-white border border-[#DCE2E4] hover:border-[#B6C5CA] text-[#142329] px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>طباعة</span>
            </button>

            <button
              type="button"
              onClick={handleCopyFullText}
              className="bg-white border border-[#DCE2E4] hover:border-[#B6C5CA] text-[#142329] px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 accent-text" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'تم النسخ' : 'نسخ النص'}</span>
            </button>

            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="bg-white border border-[#DCE2E4] hover:border-[#B6C5CA] text-[#142329] px-3 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <PencilLine className="w-3.5 h-3.5" />
              <span>تعديل البيانات</span>
            </button>

            <PWAInstallButton />
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      <main className="flex-1">
        {/* Printable PDF View — always visible on screen in 'preview' tab, and always shown when printing */}
        <div className={activeTab === 'preview' ? 'block' : 'hidden print-only'}>
          {/* Compact helpful export tip above A4 stack */}
          <div className="no-print max-w-3xl mx-auto px-4 pt-6 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-[#52656D]">
            <span>
              تم تضمين نص <strong className="text-[#142329]">«تكليف 2»</strong> ونموذج وصف القابلة والتوجيه والإشراف من كتابكِ الدراسي بدقة.
            </span>
            <button
              type="button"
              onClick={() => setPrintTipOpen((v) => !v)}
              className="accent-text font-medium underline underline-offset-4 whitespace-nowrap shrink-0 self-start sm:self-auto cursor-pointer"
            >
              {printTipOpen ? 'إخفاء طريقة الحفظ من الجوال' : 'طريقة الحفظ كـ PDF من الجوال'}
            </button>
          </div>

          {printTipOpen && (
            <div className="no-print max-w-3xl mx-auto px-4 pb-4">
              <div className="bg-white border border-[#DCE2E4] rounded-lg px-4 py-3 text-xs leading-relaxed text-[#2C4047]">
                اضغطي زر <strong>«تحميل ملف PDF»</strong> في الأعلى لتنزيل الملف الملوّن مباشرة على جهازكِ. وإذا أردتِ حفظه عبر نافذة الطباعة أيضاً، اضغطي <strong>«طباعة»</strong> ثم اختاري <strong>حفظ بتنسيق PDF (Save as PDF)</strong> بحجم <strong>A4</strong> مع تفعيل <strong>رسومات الخلفية (Background graphics)</strong>.
              </div>
            </div>
          )}

          {/* A4 Page Zoom Stage */}
          <div className="py-5 pb-16 overflow-x-auto flex justify-center">
            <div
              className="a4-zoom-stage"
              style={{ zoom }}
            >
              <ReportPages data={data} />
            </div>
          </div>
        </div>

        {/* Dedicated Interactive Org Chart Tab */}
        {activeTab === 'orgchart' && (
          <div className="no-print max-w-5xl mx-auto px-4 sm:px-6 py-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#DCE2E4]">
              <div>
                <h2 className="font-display text-3xl font-bold text-[#142329]">
                  الهيكل التنظيمي للمنشأة الصحية
                </h2>
                <p className="text-sm text-[#52656D] mt-1">
                  بدّلي بين نموذج المستشفى أو المركز الصحي، ثم نزّلي المخطط كصورة PNG موقعة باسمكِ أو اتركيه ضمن ملف PDF.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <div className="flex items-center p-1 bg-[#E5EAEC] rounded-lg">
                  <button
                    type="button"
                    onClick={() => setData((prev) => ({ ...prev, orgVariant: 'hospital' }))}
                    className={`px-3.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      data.orgVariant === 'hospital'
                        ? 'bg-white text-[#142329] shadow-xs'
                        : 'text-[#4F6269] hover:text-[#142329]'
                    }`}
                  >
                    مستشفى
                  </button>
                  <button
                    type="button"
                    onClick={() => setData((prev) => ({ ...prev, orgVariant: 'health_center' }))}
                    className={`px-3.5 py-1.5 rounded-md text-xs font-medium whitespace-nowrap transition-colors cursor-pointer ${
                      data.orgVariant === 'health_center'
                        ? 'bg-white text-[#142329] shadow-xs'
                        : 'text-[#4F6269] hover:text-[#142329]'
                    }`}
                  >
                    مركز صحي
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleDownloadOrgPng}
                  className="accent-bg text-white px-4 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>تنزيل PNG موقّعة</span>
                </button>
              </div>
            </div>

            <div className="mt-7 bg-white border border-[#DCE2E4] rounded-lg overflow-hidden">
              <div className="accent-soft-bg border-b accent-border px-6 py-4 text-center">
                <h3 className="font-display text-2xl font-bold accent-deep-text">
                  {data.orgVariant === 'hospital'
                    ? 'الهيكل التنظيمي للمستشفى وقسم القبالة والتوليد'
                    : 'الهيكل التنظيمي للمركز الصحي ووحدة الأمومة والقبالة'}
                </h3>
              </div>
              <div className="p-6 sm:p-8 overflow-x-auto">
                <div className="min-w-[660px]">
                  <OrgChartDiagram data={data} />
                </div>
              </div>
              <div className="bg-[#FAFBFB] border-t border-[#DCE2E4] px-6 py-3 text-center text-xs font-semibold accent-deep-text">
                {formatStudentCreditLine(data)}
              </div>
            </div>
          </div>
        )}

        {/* Dedicated Job Cards Tab */}
        {activeTab === 'cards' && (
          <div className="no-print max-w-5xl mx-auto px-4 sm:px-6 py-8">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#DCE2E4]">
              <div>
                <h2 className="font-display text-3xl font-bold text-[#142329]">
                  بطاقات الوصف الوظيفي للقابلات
                </h2>
                <p className="text-sm text-[#52656D] mt-1 max-w-2xl leading-relaxed">
                  «{data.supervision.jobDescDefinition}»
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="bg-white border border-[#DCE2E4] hover:border-[#B6C5CA] text-[#142329] px-4 py-2 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <PencilLine className="w-3.5 h-3.5" />
                <span>تعديل بيانات الطالبة</span>
              </button>
            </div>

            <div className="mt-7 space-y-6">
              {data.jobCards.map((card, i) => (
                <JobCardBlock key={card.id} card={card} index={i} />
              ))}
            </div>
          </div>
        )}

        {/* Upload & Stamp Existing Photos Tab */}
        {activeTab === 'images' && (
          <div className="no-print">
            <PhotoStamperView
              data={data}
              onUpdateImages={handleUpdateImages}
              onNotify={showToast}
            />
          </div>
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="no-print border-t border-[#DCE2E4] bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#667880]">
          <span>{formatStudentCreditLine(data)}</span>
          <span>جميع التعديلات تُحفظ تلقائياً في متصفحكِ</span>
        </div>
      </footer>

      {/* Editor Drawer */}
      <EditorDrawer
        open={drawerOpen}
        data={data}
        onClose={() => setDrawerOpen(false)}
        onChange={setData}
        onReset={handleReset}
      />

      {/* Reliable Direct PDF Download & Share Modal */}
      <PdfDownloadModal
        open={pdfModalOpen}
        loading={pdfLoading}
        progressCurrent={pdfProgress.current}
        progressTotal={pdfProgress.total}
        progressLabel={pdfProgress.label}
        error={pdfError}
        result={pdfResult}
        onClose={closePdfModal}
        onFallbackPrint={handlePrintPdf}
        onShare={handleSharePdf}
        canShareFile={canShareFile}
      />

      {/* Offline Status Indicator */}
      <OfflineIndicator />

      {/* Non-blocking Toast Notification */}
      {toast && (
        <div
          role="status"
          className="no-print fixed bottom-5 left-1/2 -translate-x-1/2 z-50 bg-[#142329] text-white text-xs font-medium px-5 py-3 rounded-lg shadow-lg max-w-[92vw] text-center"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
