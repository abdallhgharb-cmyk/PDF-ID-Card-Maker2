import React, { useEffect } from 'react';
import { CheckCircle2, FileDown, Loader2, Printer, Share2, X } from 'lucide-react';
import { GeneratedPdfResult } from '../utils/canvasPdfGenerator';

interface PdfDownloadModalProps {
  open: boolean;
  loading: boolean;
  progressCurrent: number;
  progressTotal: number;
  progressLabel: string;
  error: string | null;
  result: GeneratedPdfResult | null;
  onClose: () => void;
  onFallbackPrint: () => void;
  onShare: () => void;
  canShareFile: boolean;
}

export const PdfDownloadModal: React.FC<PdfDownloadModalProps> = ({
  open,
  loading,
  progressCurrent,
  progressTotal,
  progressLabel,
  error,
  result,
  onClose,
  onFallbackPrint,
  onShare,
  canShareFile,
}) => {
  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, loading, onClose]);

  if (!open) return null;

  const percent = progressTotal > 0 ? Math.round((progressCurrent / progressTotal) * 100) : 12;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-label="تحميل ملف PDF"
    >
      <div className="fixed inset-0 bg-[#142329]/45" onClick={loading ? undefined : onClose} />

      <div className="relative z-10 w-full max-w-md bg-white rounded-xl border border-[#DCE2E4] shadow-xl overflow-hidden">
        {/* Header strip */}
        <div
          className="px-5 py-4 text-white flex items-center justify-between gap-4"
          style={{ background: 'linear-gradient(135deg, var(--accent-deep) 0%, var(--accent) 100%)' }}
        >
          <h2 className="font-display text-2xl font-bold">
            {loading ? 'جاري تجهيز ملف PDF الملوّن' : error ? 'تعذر إنشاء الملف' : 'ملفكِ جاهز للتنزيل'}
          </h2>
          {!loading && (
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="w-9 h-9 rounded-md bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6">
          {loading && (
            <div className="text-center py-4">
              <Loader2 className="w-10 h-10 accent-text animate-spin mx-auto mb-3" />
              <p className="text-sm font-semibold text-[#142329] mb-1">
                {progressLabel || 'جاري إنشاء الصفحات...'}
              </p>
              <p className="text-xs text-[#667880] tabular-nums mb-4">
                صفحة {progressCurrent} من {progressTotal || '—'}
              </p>
              <div className="w-full h-2.5 bg-[#EAF0F2] rounded-full overflow-hidden">
                <div
                  className="h-full transition-all duration-150 accent-bg"
                  style={{ width: `${percent}%` }}
                />
              </div>
            </div>
          )}

          {!loading && error && (
            <div className="space-y-4 text-center">
              <p className="text-sm text-[#8B2D41] bg-[#FCEEF1] border border-[#EBC2CB] rounded-lg px-4 py-3 leading-relaxed">
                {error}
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onFallbackPrint();
                }}
                className="w-full accent-bg text-white py-3 px-4 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>فتح نافذة الحفظ كـ PDF / طباعة</span>
              </button>
            </div>
          )}

          {!loading && !error && result && (
            <div className="space-y-4">
              <div className="flex items-start gap-3 bg-[#E9F6F0] border border-[#B3DECB] rounded-lg px-4 py-3">
                <CheckCircle2 className="w-5 h-5 text-[#187A56] shrink-0 mt-0.5" />
                <div className="min-w-0 text-xs leading-relaxed text-[#0F5239]">
                  <p className="font-bold text-sm mb-0.5">تم تجهيز ملف PDF بنجاح</p>
                  <p className="truncate">{result.filename}</p>
                  <p className="tabular-nums mt-0.5 opacity-85">
                    {result.pageCount} صفحات A4 ملوّنة · {result.fileSizeKb} كيلوبايت
                  </p>
                </div>
              </div>

              <p className="text-xs text-[#52656D] leading-relaxed">
                إذا لم يبدأ التنزيل تلقائياً على متصفح كروم في جوالكِ، اضغطي الزر المباشر بالأسفل:
              </p>

              {/* Direct real anchor download (bypasses transient gesture timeouts on Android Chrome!) */}
              <a
                href={result.blobUrl}
                download={result.filename}
                className="w-full accent-bg text-white py-3.5 px-4 rounded-lg text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors min-h-[48px]"
              >
                <FileDown className="w-5 h-5" />
                <span>اضغطي هنا لتحميل ملف PDF</span>
              </a>

              {canShareFile && (
                <button
                  type="button"
                  onClick={onShare}
                  className="w-full bg-[#FCEEF1] hover:bg-[#F7DCE2] text-[#8B2D41] border border-[#EBC2CB] py-3 px-4 rounded-lg text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors min-h-[46px] cursor-pointer"
                >
                  <Share2 className="w-4 h-4" />
                  <span>مشاركة إلى واتساب أو حفظ الملف</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  onClose();
                  onFallbackPrint();
                }}
                className="w-full bg-white hover:bg-[#F4F7F8] text-[#43555C] border border-[#DCE2E4] py-2.5 px-4 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                <span>بديل إضافي: طباعة / حفظ بتنسيق PDF</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
