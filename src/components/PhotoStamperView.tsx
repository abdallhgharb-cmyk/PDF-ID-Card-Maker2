import React, { useRef } from 'react';
import { Download, ImagePlus, Trash2 } from 'lucide-react';
import { formatStudentCreditLine } from '../data/defaultReport';
import { ReportData, StampPosition, UploadedImageItem } from '../types/report';
import { downloadStampedImagePng } from '../utils/exportUtils';
import { compressImageFile } from '../utils/reportHelpers';

interface PhotoStamperViewProps {
  data: ReportData;
  onUpdateImages: (images: UploadedImageItem[]) => void;
  onNotify: (msg: string) => void;
}

export const PhotoStamperView: React.FC<PhotoStamperViewProps> = ({
  data,
  onUpdateImages,
  onNotify,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const creditLine = formatStudentCreditLine(data);

  const handleFilesSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;

    const imageFiles = files.filter((f) => f.type.startsWith('image/'));
    if (!imageFiles.length) {
      onNotify('يرجى اختيار ملفات صور (JPG أو PNG أو WEBP).');
      return;
    }

    Promise.all(
      imageFiles.map(async (file, idx): Promise<UploadedImageItem> => {
        const compressedDataUrl = await compressImageFile(file, 1600, 0.84);
        return {
          id: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
          dataUrl: compressedDataUrl,
          title: file.name.replace(/\.[^.]+$/, '') || `مرفق مصوّر ${idx + 1}`,
          caption: '',
          stampPosition: 'bottom',
          includeInPdf: true,
        };
      })
    )
      .then((newItems) => {
        onUpdateImages([...data.uploadedImages, ...newItems]);
        onNotify(`تمت إضافة ${newItems.length === 1 ? 'صورة واحدة' : `${newItems.length} صور`} وتوقيعها باسمكِ.`);
      })
      .catch(() => {
        onNotify('تعذرت قراءة الصورة، حاولي مرة أخرى.');
      });

    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const updateItem = (id: string, patch: Partial<UploadedImageItem>) => {
    onUpdateImages(
      data.uploadedImages.map((img) => (img.id === id ? { ...img, ...patch } : img))
    );
  };

  const removeItem = (id: string) => {
    onUpdateImages(data.uploadedImages.filter((img) => img.id !== id));
    onNotify('تم حذف الصورة من المرفقات.');
  };

  const handleDownload = async (item: UploadedImageItem) => {
    try {
      await downloadStampedImagePng(item, data);
      onNotify('تم تحميل الصورة الموقّعة بصيغة PNG.');
    } catch {
      onNotify('تعذر تصدير الصورة حالياً.');
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#DCE2E4]">
        <div>
          <h2 className="font-display text-3xl font-bold text-[#142329]">
            دمج الصور الجاهزة وتوقيعها باسمكِ
          </h2>
          <p className="text-sm text-[#52656D] mt-1.5 max-w-2xl leading-relaxed">
            ارفعي صوركِ المصممة (مثل صورة الهيكل التنظيمي أو صورة بطاقة الوصف الوظيفي)، وسيُضاف إليها تلقائياً شريط التوثيق الرسمي باسمكِ لتنزيلها كصورة PNG أو دمجها مباشرةً ضمن صفحات ملف PDF.
          </p>
        </div>

        <div className="shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={handleFilesSelected}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="accent-bg text-white px-5 py-2.5 rounded-lg text-sm font-medium inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ImagePlus className="w-4 h-4" />
            <span>رفع صور من الجوال أو الجهاز</span>
          </button>
        </div>
      </div>

      {data.uploadedImages.length === 0 ? (
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="mt-8 w-full border border-dashed border-[#B7C6CC] bg-white hover:bg-[#FAFBFB] rounded-lg px-6 py-16 text-center transition-colors cursor-pointer"
        >
          <div className="w-12 h-12 rounded-lg accent-soft-bg accent-text flex items-center justify-center mx-auto mb-3">
            <ImagePlus className="w-6 h-6" />
          </div>
          <p className="text-base font-semibold text-[#142329]">اضغطي هنا لاختيار صوركِ المرفقة</p>
          <p className="text-sm text-[#667880] mt-1.5 max-w-md mx-auto">
            تُحفظ الصور محلياً داخل متصفحكِ فقط وتُوقَّع تلقائياً بعبارة:
          </p>
          <p className="text-xs accent-text font-medium mt-2">{creditLine}</p>
        </button>
      ) : (
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-2 gap-6">
          {data.uploadedImages.map((img) => (
            <article
              key={img.id}
              className="bg-white border border-[#DCE2E4] rounded-lg overflow-hidden flex flex-col"
            >
              {/* Live stamped preview */}
              <div className="bg-[#F6F8F9] border-b border-[#DCE2E4] p-4">
                <div className="border border-[#D5DFE2] rounded-md overflow-hidden bg-white">
                  {(img.stampPosition === 'top' || img.stampPosition === 'both') && (
                    <div className="accent-bg text-white px-3 py-2 text-center text-[11px] font-medium">
                      {img.title ? `${img.title} · ` : ''}
                      {creditLine}
                    </div>
                  )}
                  <div className="bg-white flex items-center justify-center max-h-72 overflow-hidden">
                    <img
                      src={img.dataUrl}
                      alt={img.title || 'صورة مرفقة'}
                      className="w-full max-h-72 object-contain"
                    />
                  </div>
                  {(img.stampPosition === 'bottom' || img.stampPosition === 'both') && (
                    <div className="accent-soft-bg border-t accent-border accent-deep-text px-3 py-2 text-center text-[11px] font-semibold">
                      {creditLine}
                    </div>
                  )}
                </div>
              </div>

              {/* Controls */}
              <div className="p-4 space-y-3.5 flex-1 flex flex-col">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor={`img-title-${img.id}`}
                      className="block text-xs font-medium text-[#43555C] mb-1"
                    >
                      عنوان الصفحة / الصورة
                    </label>
                    <input
                      id={`img-title-${img.id}`}
                      type="text"
                      value={img.title}
                      onChange={(e) => updateItem(img.id, { title: e.target.value })}
                      placeholder="مثال: مخطط الهيكل التنظيمي"
                      className="w-full border border-[#CFD8DC] rounded-md px-3 py-1.5 text-sm text-[#142329] focus:outline-none focus:border-[var(--accent)]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`img-pos-${img.id}`}
                      className="block text-xs font-medium text-[#43555C] mb-1"
                    >
                      موضع شريط الاسم
                    </label>
                    <select
                      id={`img-pos-${img.id}`}
                      value={img.stampPosition}
                      onChange={(e) =>
                        updateItem(img.id, { stampPosition: e.target.value as StampPosition })
                      }
                      className="w-full border border-[#CFD8DC] rounded-md px-3 py-1.5 text-sm text-[#142329] bg-white focus:outline-none focus:border-[var(--accent)]"
                    >
                      <option value="bottom">أسفل الصورة</option>
                      <option value="top">أعلى الصورة</option>
                      <option value="both">أعلى وأسفل الصورة</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor={`img-cap-${img.id}`}
                    className="block text-xs font-medium text-[#43555C] mb-1"
                  >
                    وصف مختصر (اختياري)
                  </label>
                  <input
                    id={`img-cap-${img.id}`}
                    type="text"
                    value={img.caption}
                    onChange={(e) => updateItem(img.id, { caption: e.target.value })}
                    placeholder="يظهر أسفل عنوان الصفحة عند التصدير لـ PDF"
                    className="w-full border border-[#CFD8DC] rounded-md px-3 py-1.5 text-sm text-[#142329] focus:outline-none focus:border-[var(--accent)]"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs text-[#2E424A] cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={img.includeInPdf}
                    onChange={(e) => updateItem(img.id, { includeInPdf: e.target.checked })}
                    className="w-4 h-4 accent-[var(--accent)]"
                  />
                  <span>تضمين هذه الصورة كصفحة مستقلة في ملف PDF</span>
                </label>

                <div className="mt-auto pt-3 border-t border-[#EAEEF0] flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => handleDownload(img)}
                    className="accent-bg text-white px-4 py-2 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>تنزيل PNG موقّعة</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => removeItem(img.id)}
                    className="text-xs text-[#8A2C2C] hover:bg-[#FDF2F2] px-3 py-2 rounded-md inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>حذف</span>
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
};
