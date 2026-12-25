import React, { useEffect, useId, useState } from 'react';
import { RotateCcw, X } from 'lucide-react';
import { ACCENT_PALETTES } from '../data/defaultReport';
import { AccentTheme, IncludedSections, ReportData } from '../types/report';

interface EditorDrawerProps {
  open: boolean;
  data: ReportData;
  onClose: () => void;
  onChange: (next: ReportData) => void;
  onReset: () => void;
}

type DrawerSection = 'student' | 'pages' | 'content' | 'org';

export const EditorDrawer: React.FC<EditorDrawerProps> = ({
  open,
  data,
  onClose,
  onChange,
  onReset,
}) => {
  const [section, setSection] = useState<DrawerSection>('student');

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  const updateMeta = (key: keyof ReportData['meta'], value: string) => {
    onChange({ ...data, meta: { ...data.meta, [key]: value } });
  };

  const toggleSection = (key: keyof IncludedSections) => {
    onChange({
      ...data,
      includedSections: {
        ...data.includedSections,
        [key]: !data.includedSections[key],
      },
    });
  };

  const updateListText = (
    key:
      | 'introduction'
      | 'orgImportancePoints'
      | 'jobCardImportancePoints'
      | 'recommendations'
      | 'references',
    raw: string
  ) => {
    const items = raw
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    onChange({ ...data, [key]: items });
  };

  return (
    <div className="fixed inset-0 z-50 flex no-print" role="dialog" aria-modal="true" aria-label="تعديل بيانات البحث">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-[#142329]/30 transition-opacity"
        onClick={onClose}
      />

      {/* Drawer panel (opens from the right in RTL) */}
      <aside className="relative z-10 w-full max-w-md bg-white h-full border-l border-[#DCE2E4] flex flex-col shadow-xl">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#DCE2E4] flex items-center justify-between gap-4">
          <h2 className="font-display text-2xl font-bold text-[#142329]">تخصيص البحث والبيانات</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق لوحة التعديل"
            className="w-9 h-9 rounded-md border border-[#DCE2E4] flex items-center justify-center text-[#43555C] hover:bg-[#F4F6F7] transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="px-5 pt-3 pb-2 border-b border-[#E7ECEE] flex items-center gap-1 overflow-x-auto">
          {(
            [
              ['student', 'بيانات الغلاف'],
              ['pages', 'الصفحات واللون'],
              ['content', 'النصوص والمراجع'],
              ['org', 'نموذج الهيكل'],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSection(id)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                section === id
                  ? 'accent-soft-bg accent-deep-text'
                  : 'text-[#52656D] hover:bg-[#F4F6F7]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5 text-sm">
          {section === 'student' && (
            <>
              <Field label="اسم الطالبة" value={data.meta.studentName} onChange={(v) => updateMeta('studentName', v)} />
              <div className="grid grid-cols-2 gap-3">
                <Field label="التخصص" value={data.meta.major} onChange={(v) => updateMeta('major', v)} />
                <Field label="المستوى" value={data.meta.level} onChange={(v) => updateMeta('level', v)} />
              </div>
              <Field label="اسم المعهد / الكلية" value={data.meta.instituteName} onChange={(v) => updateMeta('instituteName', v)} />
              <Field label="القسم الأكاديمي" value={data.meta.departmentName} onChange={(v) => updateMeta('departmentName', v)} />
              <Field label="المادة الدراسية" value={data.meta.courseName} onChange={(v) => updateMeta('courseName', v)} />
              <Field label="اسم الأستاذ/ة المشرف/ة" value={data.meta.supervisorName} onChange={(v) => updateMeta('supervisorName', v)} />
              <div className="grid grid-cols-2 gap-3">
                <Field label="العام الدراسي" value={data.meta.academicYear} onChange={(v) => updateMeta('academicYear', v)} />
                <Field label="تاريخ التسليم" value={data.meta.submissionDate} onChange={(v) => updateMeta('submissionDate', v)} />
              </div>
              <Field label="عنوان البحث الرئيسي" value={data.meta.reportTitle} onChange={(v) => updateMeta('reportTitle', v)} multiline rows={2} />
              <Field label="العنوان الفرعي" value={data.meta.reportSubtitle} onChange={(v) => updateMeta('reportSubtitle', v)} multiline rows={3} />
            </>
          )}

          {section === 'pages' && (
            <>
              <div>
                <p className="text-xs font-semibold text-[#142329] mb-2.5">اللون الأكاديمي للتصميم</p>
                <div className="grid grid-cols-3 gap-2.5">
                  {(Object.keys(ACCENT_PALETTES) as AccentTheme[]).map((theme) => {
                    const p = ACCENT_PALETTES[theme];
                    const active = data.accent === theme;
                    return (
                      <button
                        key={theme}
                        type="button"
                        onClick={() => onChange({ ...data, accent: theme })}
                        className={`p-3 rounded-lg border text-center transition-colors cursor-pointer ${
                          active ? 'border-[#142329] bg-[#F8FAFB]' : 'border-[#DCE2E4] hover:border-[#B2C0C5]'
                        }`}
                      >
                        <span
                          className="block w-full h-5 rounded-sm mb-2"
                          style={{ backgroundColor: p.primary }}
                        />
                        <span className="text-xs font-medium text-[#142329] whitespace-nowrap">{p.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="pt-3 border-t border-[#E6ECEE]">
                <p className="text-xs font-semibold text-[#142329] mb-2.5">الصفحات المضمّنة في ملف PDF</p>
                <div className="space-y-2.5">
                  {(
                    [
                      ['cover', 'صفحة الغلاف الرسمية'],
                      ['importance', 'المقدمة وأهمية الهيكل والبطاقة'],
                      ['orgChart', 'صفحة الهيكل التنظيمي'],
                      ['jobCards', 'بطاقات الوصف الوظيفي (صفحتان)'],
                      ['conclusion', 'الخاتمة والتوصيات والمراجع'],
                      ['uploadedImages', 'الصور المرفوعة والموقّعة'],
                    ] as const
                  ).map(([key, label]) => (
                    <label
                      key={key}
                      className="flex items-center justify-between border border-[#E1E7E9] rounded-lg px-3.5 py-2.5 cursor-pointer hover:bg-[#FAFBFB]"
                    >
                      <span className="text-xs font-medium text-[#142329]">{label}</span>
                      <input
                        type="checkbox"
                        checked={data.includedSections[key]}
                        onChange={() => toggleSection(key)}
                        className="w-4 h-4 accent-[var(--accent)]"
                      />
                    </label>
                  ))}
                </div>
              </div>
            </>
          )}

          {section === 'content' && (
            <>
              <Field
                label="فقرات المقدمة (كل سطر فقرة مستقلة)"
                value={data.introduction.join('\n')}
                onChange={(v) => updateListText('introduction', v)}
                multiline
                rows={5}
              />
              <Field
                label="نقاط أهمية الهيكل التنظيمي (سطر لكل نقطة)"
                value={data.orgImportancePoints.join('\n')}
                onChange={(v) => updateListText('orgImportancePoints', v)}
                multiline
                rows={5}
              />
              <Field
                label="نقاط أهمية بطاقة الوصف الوظيفي (سطر لكل نقطة)"
                value={data.jobCardImportancePoints.join('\n')}
                onChange={(v) => updateListText('jobCardImportancePoints', v)}
                multiline
                rows={5}
              />
              <Field
                label="نص الخاتمة"
                value={data.conclusionText}
                onChange={(v) => onChange({ ...data, conclusionText: v })}
                multiline
                rows={4}
              />
              <Field
                label="التوصيات (سطر لكل توصية)"
                value={data.recommendations.join('\n')}
                onChange={(v) => updateListText('recommendations', v)}
                multiline
                rows={4}
              />
              <Field
                label="المراجع (سطر لكل مرجع)"
                value={data.references.join('\n')}
                onChange={(v) => updateListText('references', v)}
                multiline
                rows={3}
              />
            </>
          )}

          {section === 'org' && (
            <>
              <div>
                <p className="text-xs font-semibold text-[#142329] mb-2">نوع المنشأة الصحية</p>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => onChange({ ...data, orgVariant: 'hospital' })}
                    className={`px-3 py-2.5 rounded-lg border text-xs font-medium cursor-pointer ${
                      data.orgVariant === 'hospital'
                        ? 'accent-soft-bg accent-border accent-deep-text'
                        : 'border-[#DCE2E4] text-[#43555C]'
                    }`}
                  >
                    هيكل مستشفى
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange({ ...data, orgVariant: 'health_center' })}
                    className={`px-3 py-2.5 rounded-lg border text-xs font-medium cursor-pointer ${
                      data.orgVariant === 'health_center'
                        ? 'accent-soft-bg accent-border accent-deep-text'
                        : 'border-[#DCE2E4] text-[#43555C]'
                    }`}
                  >
                    هيكل مركز صحي
                  </button>
                </div>
              </div>

              {data.orgVariant === 'hospital' ? (
                <>
                  <Field
                    label="أعلى منصب"
                    value={data.hospitalOrgLabels.topDirector}
                    onChange={(v) =>
                      onChange({
                        ...data,
                        hospitalOrgLabels: { ...data.hospitalOrgLabels, topDirector: v },
                      })
                    }
                  />
                  <Field
                    label="مشرفة قسم القبالة"
                    value={data.hospitalOrgLabels.laborSupervisor}
                    onChange={(v) =>
                      onChange({
                        ...data,
                        hospitalOrgLabels: { ...data.hospitalOrgLabels, laborSupervisor: v },
                      })
                    }
                  />
                  <Field
                    label="الأقسام الطبية المساندة (سطر لكل قسم)"
                    value={data.hospitalOrgLabels.supportDepts.join('\n')}
                    onChange={(v) =>
                      onChange({
                        ...data,
                        hospitalOrgLabels: {
                          ...data.hospitalOrgLabels,
                          supportDepts: v.split('\n').map((s) => s.trim()).filter(Boolean),
                        },
                      })
                    }
                    multiline
                    rows={4}
                  />
                </>
              ) : (
                <>
                  <Field
                    label="مدير المركز"
                    value={data.healthCenterOrgLabels.topDirector}
                    onChange={(v) =>
                      onChange({
                        ...data,
                        healthCenterOrgLabels: { ...data.healthCenterOrgLabels, topDirector: v },
                      })
                    }
                  />
                  <Field
                    label="مشرفة رعاية الأمومة والقبالة"
                    value={data.healthCenterOrgLabels.mchSupervisor}
                    onChange={(v) =>
                      onChange({
                        ...data,
                        healthCenterOrgLabels: { ...data.healthCenterOrgLabels, mchSupervisor: v },
                      })
                    }
                  />
                </>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-[#DCE2E4] flex items-center justify-between gap-3 bg-[#FAFBFB]">
          <button
            type="button"
            onClick={onReset}
            className="text-xs text-[#52656D] hover:text-[#142329] inline-flex items-center gap-1.5 px-2.5 py-2 rounded-md hover:bg-[#EDF1F2] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>استعادة النص الأصلي</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="accent-bg text-white text-xs font-medium px-5 py-2 rounded-md transition-colors cursor-pointer"
          >
            حفظ وإغلاق
          </button>
        </div>
      </aside>
    </div>
  );
};

interface FieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  multiline?: boolean;
  rows?: number;
}

const Field: React.FC<FieldProps> = ({ label, value, onChange, multiline = false, rows = 3 }) => {
  const fieldId = useId();
  return (
    <div>
      <label htmlFor={fieldId} className="block text-xs font-medium text-[#43555C] mb-1.5">
        {label}
      </label>
      {multiline ? (
        <textarea
          id={fieldId}
          rows={rows}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full border border-[#CFD8DC] rounded-md px-3 py-2 text-sm text-[#142329] leading-relaxed focus:outline-none focus:border-[var(--accent)]"
        />
      ) : (
        <input
          id={fieldId}
          type="text"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full border border-[#CFD8DC] rounded-md px-3 py-2 text-sm text-[#142329] focus:outline-none focus:border-[var(--accent)]"
        />
      )}
    </div>
  );
};
