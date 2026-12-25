import React from 'react';
import {
  COVER_BANNER_SRC,
  COVER_EMBLEM_SRC,
  formatStudentCreditLine,
} from '../data/defaultReport';
import { ReportData } from '../types/report';
import { JobCardBlock } from './JobCardBlock';
import { OrgChartDiagram } from './OrgChartDiagram';

interface PageShellProps {
  data: ReportData;
  pageNumber: number;
  totalPages: number;
  sectionLabel: string;
  ribbonColor?: string;
  children: React.ReactNode;
}

const PageShell: React.FC<PageShellProps> = ({
  data,
  pageNumber,
  totalPages,
  sectionLabel,
  ribbonColor = 'var(--accent)',
  children,
}) => (
  <section className="a4-page justify-between">
    {/* Vibrant Thin Top Accent Strip */}
    <div
      className="h-[3.5mm] w-full shrink-0"
      style={{
        background: `linear-gradient(90deg, var(--gold) 0%, var(--rose) 35%, ${ribbonColor} 100%)`,
      }}
    />

    <div className="flex-1 flex flex-col justify-between px-[15mm] py-[11mm]">
      {/* Running Header */}
      <header className="flex items-center justify-between pb-2.5 mb-5 border-b border-[#DCE4E7] text-[10.5px] text-[#52656D]">
        <div className="flex items-center gap-2">
          <span className="font-bold accent-text">{data.meta.instituteName}</span>
          <span aria-hidden="true">·</span>
          <span>{data.meta.departmentName}</span>
        </div>
        <div className="font-semibold" style={{ color: ribbonColor }}>
          {sectionLabel}
        </div>
      </header>

      {/* Body Content */}
      <main className="flex-1 flex flex-col">{children}</main>

      {/* Running Footer */}
      <footer className="mt-5 pt-2.5 border-t border-[#DCE4E7] flex items-center justify-between text-[10px] text-[#5A6D75]">
        <span className="truncate font-medium" style={{ color: 'var(--accent-deep)' }}>
          {formatStudentCreditLine(data)}
        </span>
        <span
          className="tabular-nums font-bold shrink-0 mr-4 px-2.5 py-0.5 rounded-sm text-white text-[9.5px]"
          style={{ backgroundColor: ribbonColor }}
        >
          {pageNumber} / {totalPages}
        </span>
      </footer>
    </div>
  </section>
);

interface ReportPagesProps {
  data: ReportData;
}

export const ReportPages: React.FC<ReportPagesProps> = ({ data }) => {
  const { includedSections, uploadedImages } = data;
  const activeImages = includedSections.uploadedImages
    ? uploadedImages.filter((img) => img.includeInPdf)
    : [];

  const pageKeys: string[] = [];
  if (includedSections.cover) pageKeys.push('cover');
  if (includedSections.importance) pageKeys.push('importance');
  if (includedSections.orgChart) pageKeys.push('orgChart');
  if (includedSections.jobCards) {
    pageKeys.push('jobCards1');
    pageKeys.push('jobCards2');
  }
  if (includedSections.importance) pageKeys.push('supervision');
  if (includedSections.conclusion) pageKeys.push('conclusion');
  activeImages.forEach((img) => pageKeys.push(`img:${img.id}`));

  const totalPages = pageKeys.length;
  const getPageNum = (key: string) => pageKeys.indexOf(key) + 1;

  if (totalPages === 0) {
    return (
      <div className="max-w-md mx-auto bg-white border border-[#DCE2E4] rounded-lg p-8 text-center">
        <p className="font-semibold text-[#142329] mb-1">لا توجد صفحات مفعّلة للمعاينة</p>
        <p className="text-sm text-[#52656D]">
          افتح لوحة «تعديل البيانات» وفعّل الصفحات التي ترغب بتضمينها في ملف PDF.
        </p>
      </div>
    );
  }

  return (
    <div className="a4-scale-container">
      {/* Page 1: Rich Colorful Official Cover Page */}
      {includedSections.cover && (
        <section className="a4-page relative justify-between bg-[#FBFDFE]">
          {/* Colorful Gradient Hero Band */}
          <div
            className="w-full px-[18mm] pt-[12mm] pb-[10mm] text-white text-center relative overflow-hidden shrink-0"
            style={{
              background:
                'linear-gradient(145deg, var(--accent-deep) 0%, var(--accent) 60%, var(--rose) 135%)',
            }}
          >
            {/* Subtle decorative golden accent stripe at bottom of band */}
            <div
              className="absolute bottom-0 right-0 left-0 h-[3px]"
              style={{
                background: 'linear-gradient(90deg, var(--gold) 0%, #F4D880 50%, var(--gold) 100%)',
              }}
            />

            <div className="w-[29mm] h-[29mm] mx-auto mb-3.5 rounded-full bg-white p-1.5 shadow-sm flex items-center justify-center">
              <img
                src={COVER_EMBLEM_SRC}
                alt="شعار معهد العلوم الطبية"
                referrerPolicy="no-referrer"
                className="w-full h-full object-contain rounded-full"
              />
            </div>

            <div className="text-[17px] font-bold tracking-tight text-white">
              {data.meta.instituteName}
            </div>
            <div className="text-[12.5px] text-white/90 mt-1">
              {data.meta.departmentName}
              <span className="mx-2" aria-hidden="true">·</span>
              {data.meta.academicYear}
            </div>
          </div>

          {/* Middle Title, Assignment Highlight & Still Life */}
          <div className="flex-1 flex flex-col justify-between px-[18mm] pt-[10mm] pb-[13mm]">
            <div className="flex flex-col items-center text-center">
              <div
                className="text-[12.5px] font-bold mb-2.5"
                style={{ color: 'var(--rose)' }}
              >
                {data.meta.reportKicker}
              </div>

              <h1 className="font-display text-[36px] font-bold leading-[1.3] text-[#142329] max-w-[166mm] text-balance">
                {data.meta.reportTitle}
              </h1>

              {/* Highlighted Yellow Assignment Box matching textbook */}
              <div
                className="mt-4 px-5 py-3 rounded-xl border text-[13px] font-bold max-w-[156mm] shadow-2xs"
                style={{
                  backgroundColor: 'var(--gold-soft)',
                  borderColor: 'var(--gold-border)',
                  color: 'var(--gold-deep)',
                }}
              >
                {data.assignmentText}
              </div>

              {/* Editorial Still Life Banner */}
              <div
                className="w-full h-[54mm] mt-7 rounded-xl overflow-hidden border-2 bg-white shadow-xs"
                style={{ borderColor: 'var(--accent-border)' }}
              >
                <img
                  src={COVER_BANNER_SRC}
                  alt="صورة تعبيرية للتكليف الأكاديمي في القبالة والرعاية الصحية"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-center"
                />
              </div>
            </div>

            {/* Colorful Student Metadata Grid */}
            <div className="w-full mt-6">
              <dl className="grid grid-cols-2 rounded-xl overflow-hidden border text-[12px]" style={{ borderColor: 'var(--accent-border)' }}>
                <div className="px-5 py-3.5 border-b border-l" style={{ backgroundColor: 'var(--accent-soft)', borderColor: 'var(--accent-border)' }}>
                  <dt className="text-[10.5px] font-medium mb-0.5" style={{ color: 'var(--accent)' }}>إعداد الطالبة</dt>
                  <dd className="font-bold text-[14px]" style={{ color: 'var(--accent-deep)' }}>{data.meta.studentName}</dd>
                </div>
                <div className="px-5 py-3.5 border-b" style={{ backgroundColor: 'var(--rose-soft)', borderColor: 'var(--accent-border)' }}>
                  <dt className="text-[10.5px] font-medium mb-0.5" style={{ color: 'var(--rose)' }}>التخصص والمستوى</dt>
                  <dd className="font-bold" style={{ color: 'var(--rose-deep)' }}>
                    {data.meta.major} – {data.meta.level}
                  </dd>
                </div>
                <div className="px-5 py-3.5 border-l" style={{ backgroundColor: 'var(--emerald-soft)', borderColor: 'var(--accent-border)' }}>
                  <dt className="text-[10.5px] font-medium mb-0.5" style={{ color: 'var(--emerald)' }}>المادة الدراسية</dt>
                  <dd className="font-semibold leading-snug" style={{ color: 'var(--emerald-deep)' }}>{data.meta.courseName}</dd>
                </div>
                <div className="px-5 py-3.5" style={{ backgroundColor: 'var(--royal-soft)' }}>
                  <dt className="text-[10.5px] font-medium mb-0.5" style={{ color: 'var(--royal)' }}>بإشراف</dt>
                  <dd className="font-bold" style={{ color: 'var(--royal-deep)' }}>{data.meta.supervisorName}</dd>
                </div>
              </dl>
              <div className="flex items-center justify-between text-[10.5px] text-[#52656D] mt-4">
                <span>{data.meta.submissionDate}</span>
                <span className="tabular-nums font-bold px-2.5 py-0.5 rounded-sm text-white text-[9.5px] accent-bg">
                  {getPageNum('cover')} / {totalPages}
                </span>
              </div>
            </div>
          </div>

          <div
            className="h-[4mm] w-full shrink-0"
            style={{
              background: 'linear-gradient(90deg, var(--gold) 0%, var(--rose) 35%, var(--accent) 100%)',
            }}
          />
        </section>
      )}

      {/* Page 2: Introduction, Definition & Importance Sections */}
      {includedSections.importance && (
        <PageShell
          data={data}
          pageNumber={getPageNum('importance')}
          totalPages={totalPages}
          sectionLabel="المقدمة والأهمية التنظيمية"
          ribbonColor="var(--accent)"
        >
          {/* Colored Chapter Header */}
          <div
            className="rounded-xl px-5 py-3.5 text-white mb-5"
            style={{ background: 'linear-gradient(135deg, var(--accent-deep) 0%, var(--accent) 100%)' }}
          >
            <div className="text-[10.5px] text-white/85 font-medium">الفصل الأول</div>
            <h2 className="font-display text-[25px] font-bold">
              المقدمة والإطار المفاهيمي للتكليف
            </h2>
          </div>

          <div className="space-y-3 text-[12.5px] leading-[1.9] text-[#24373E] mb-5">
            {data.introduction.map((para, i) => (
              <p key={i} className="text-justify">
                {para}
              </p>
            ))}
          </div>

          {/* Warm Gold Verbatim Definition Box */}
          <div
            className="mb-5 border rounded-xl px-5 py-3.5"
            style={{
              backgroundColor: 'var(--gold-soft)',
              borderColor: 'var(--gold-border)',
            }}
          >
            <div className="flex items-baseline justify-between gap-2 mb-1">
              <h3 className="font-display text-[19px] font-bold" style={{ color: 'var(--gold-deep)' }}>
                تعريف التوصيف الوظيفي
              </h3>
              <span className="text-[10.5px] font-semibold" style={{ color: 'var(--gold)' }} dir="ltr">
                Job Description
              </span>
            </div>
            <p className="text-[12.5px] leading-[1.85]" style={{ color: 'var(--gold-deep)' }}>
              «{data.supervision.jobDescDefinition}»
            </p>
          </div>

          {/* Importance 1 — Teal theme */}
          <div className="mb-5">
            <h3 className="font-display text-[20px] font-bold mb-2.5 flex items-center gap-2.5" style={{ color: 'var(--accent-deep)' }}>
              <span className="tabular-nums text-[11px] font-bold text-white w-6 h-6 rounded-md flex items-center justify-center accent-bg">
                1
              </span>
              <span>{data.orgImportanceTitle}</span>
            </h3>
            <div className="border rounded-xl divide-y overflow-hidden" style={{ borderColor: 'var(--accent-border)', backgroundColor: 'var(--accent-soft)' }}>
              {data.orgImportancePoints.map((point, idx) => (
                <div key={idx} className="px-4 py-2.5 flex items-start gap-3 text-[12px] leading-[1.75] text-[#1D323A] bg-white/75" style={{ borderColor: 'var(--accent-border)' }}>
                  <span className="tabular-nums font-bold text-[11.5px] shrink-0 mt-0.5 accent-text">
                    0{idx + 1}
                  </span>
                  <p>{point}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Importance 2 — Maternal Rose theme */}
          <div className="mt-auto">
            <h3 className="font-display text-[20px] font-bold mb-2.5 flex items-center gap-2.5" style={{ color: 'var(--rose-deep)' }}>
              <span className="tabular-nums text-[11px] font-bold text-white w-6 h-6 rounded-md flex items-center justify-center" style={{ backgroundColor: 'var(--rose)' }}>
                2
              </span>
              <span>{data.jobCardImportanceTitle}</span>
            </h3>
            <div className="border rounded-xl divide-y overflow-hidden" style={{ borderColor: 'var(--rose-border)', backgroundColor: 'var(--rose-soft)' }}>
              {data.jobCardImportancePoints.map((point, idx) => (
                <div key={idx} className="px-4 py-2.5 flex items-start gap-3 text-[12px] leading-[1.75] text-[#3B2128] bg-white/75" style={{ borderColor: 'var(--rose-border)' }}>
                  <span className="tabular-nums font-bold text-[11.5px] shrink-0 mt-0.5" style={{ color: 'var(--rose)' }}>
                    0{idx + 1}
                  </span>
                  <p>{point}</p>
                </div>
              ))}
            </div>
          </div>
        </PageShell>
      )}

      {/* Page 3: Colorful Organizational Chart */}
      {includedSections.orgChart && (
        <PageShell
          data={data}
          pageNumber={getPageNum('orgChart')}
          totalPages={totalPages}
          sectionLabel="الهيكل التنظيمي للمنشأة الصحية"
          ribbonColor="var(--royal)"
        >
          <div
            className="rounded-xl px-5 py-3.5 text-white mb-4"
            style={{ background: 'linear-gradient(135deg, var(--royal-deep) 0%, var(--royal) 65%, var(--accent) 120%)' }}
          >
            <div className="text-[10.5px] text-white/85 font-medium">الفصل الثاني</div>
            <h2 className="font-display text-[25px] font-bold">
              {data.orgVariant === 'hospital'
                ? 'الهيكل التنظيمي للمستشفى وقسم القبالة والتوليد'
                : 'الهيكل التنظيمي للمركز الصحي ووحدة الأمومة والقبالة'}
            </h2>
          </div>

          <p className="text-[12px] text-[#43555C] leading-[1.8] mb-4">
            يوضح المخطط الملوّن التالي خطوط السلطة والتبعية الإدارية والفنية داخل{' '}
            {data.orgVariant === 'hospital' ? 'المستشفى' : 'المركز الصحي'}، بدءاً من الإدارة العليا وصولاً إلى الكادر القابلي والأقسام المساندة.
          </p>

          <div
            className="border rounded-xl p-4 bg-[#FCFDFE] flex flex-col justify-center min-h-0"
            style={{ borderColor: 'var(--royal-border)' }}
          >
            <OrgChartDiagram data={data} compact />
          </div>

          <p className="text-[10.5px] font-medium mt-2 text-center" style={{ color: 'var(--royal)' }}>
            الشكل (1): {data.orgVariant === 'hospital'
              ? 'مخطط تنظيمي ملوّن لمستشفى يوضح موقع قسم القبالة والولادة وعلاقته بالأقسام المساندة.'
              : 'مخطط تنظيمي ملوّن لمركز صحي يوضح موقع وحدة الأمومة والطفولة والقبالة.'}
          </p>

          <div className="mt-auto pt-4">
            <h3 className="text-[12px] font-bold mb-2" style={{ color: 'var(--royal-deep)' }}>
              آلية التنسيق والتواصل بين الأقسام
            </h3>
            <table
              className="w-full table-fixed border-collapse border rounded-lg overflow-hidden text-[11px]"
              style={{ borderColor: 'var(--royal-border)' }}
            >
              <colgroup>
                <col className="w-[37%]" />
                <col className="w-[63%]" />
              </colgroup>
              <thead>
                <tr className="text-white" style={{ backgroundColor: 'var(--royal)' }}>
                  <th className="border px-3 py-2.5 text-right font-semibold leading-snug" style={{ borderColor: 'var(--royal-border)' }}>
                    المسار التنظيمي
                  </th>
                  <th className="border px-3 py-2.5 text-right font-semibold leading-snug" style={{ borderColor: 'var(--royal-border)' }}>
                    الهدف الإشرافي والسريري
                  </th>
                </tr>
              </thead>
              <tbody className="text-[#233740]">
                <tr style={{ backgroundColor: 'var(--accent-soft)' }}>
                  <td className="border px-3 py-2.5 font-bold align-middle leading-relaxed break-words" style={{ borderColor: 'var(--accent-border)', color: 'var(--accent-deep)' }}>
                    الإدارة ← مشرفة القبالة
                  </td>
                  <td className="border px-3 py-2.5 align-middle leading-relaxed break-words" style={{ borderColor: 'var(--accent-border)' }}>
                    اعتماد جداول المناوبات، متابعة الجاهزية، وتوفير المستلزمات الطبية.
                  </td>
                </tr>
                <tr style={{ backgroundColor: 'var(--rose-soft)' }}>
                  <td className="border px-3 py-2.5 font-bold align-middle leading-relaxed break-words" style={{ borderColor: 'var(--rose-border)', color: 'var(--rose-deep)' }}>
                    مشرفة القبالة ← القابلات
                  </td>
                  <td className="border px-3 py-2.5 align-middle leading-relaxed break-words" style={{ borderColor: 'var(--rose-border)' }}>
                    التوجيه والإشراف المباشر، تطبيق السياسات، ودعم الحالات الحرجة.
                  </td>
                </tr>
                <tr style={{ backgroundColor: 'var(--emerald-soft)' }}>
                  <td className="border px-3 py-2.5 font-bold align-middle leading-relaxed break-words" style={{ borderColor: 'var(--emerald-border)', color: 'var(--emerald-deep)' }}>
                    قسم القبالة ↔ الأقسام المساندة
                  </td>
                  <td className="border px-3 py-2.5 align-middle leading-relaxed break-words" style={{ borderColor: 'var(--emerald-border)' }}>
                    استجابة سريعة للطوارئ (المختبر، العمليات، الأطفال وحديثي الولادة).
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </PageShell>
      )}

      {/* Page 4: Job Cards Part 1 */}
      {includedSections.jobCards && (
        <PageShell
          data={data}
          pageNumber={getPageNum('jobCards1')}
          totalPages={totalPages}
          sectionLabel="بطاقات الوصف الوظيفي للقابلات (1)"
          ribbonColor="var(--rose)"
        >
          <div
            className="rounded-xl px-5 py-3.5 text-white mb-4"
            style={{ background: 'linear-gradient(135deg, var(--rose-deep) 0%, var(--rose) 65%, var(--gold) 140%)' }}
          >
            <div className="text-[10.5px] text-white/85 font-medium">الفصل الثالث</div>
            <h2 className="font-display text-[25px] font-bold">
              بطاقات الوصف الوظيفي للقابلات
            </h2>
          </div>

          <div className="mb-4">
            <table className="w-full table-fixed border-collapse border text-[10.5px]" style={{ borderColor: 'var(--accent-border)' }}>
              <colgroup>
                <col className="w-[22%]" />
                <col className="w-[19%]" />
                <col className="w-[28%]" />
                <col className="w-[31%]" />
              </colgroup>
              <thead>
                <tr className="text-white" style={{ background: 'linear-gradient(90deg, var(--accent) 0%, var(--royal) 50%, var(--rose) 100%)' }}>
                  <th className="border border-white/25 px-2.5 py-2 text-right font-semibold leading-snug">المسمى الوظيفي</th>
                  <th className="border border-white/25 px-2.5 py-2 text-right font-semibold leading-snug">القسم</th>
                  <th className="border border-white/25 px-2.5 py-2 text-right font-semibold leading-snug">الرئيس المباشر</th>
                  <th className="border border-white/25 px-2.5 py-2 text-right font-semibold leading-snug">الخبرة</th>
                </tr>
              </thead>
              <tbody>
                {data.jobCards.map((c, idx) => {
                  const rowBg = idx === 0 ? 'var(--accent-soft)' : idx === 1 ? 'var(--royal-soft)' : 'var(--rose-soft)';
                  const txt = idx === 0 ? 'var(--accent-deep)' : idx === 1 ? 'var(--royal-deep)' : 'var(--rose-deep)';
                  return (
                    <tr key={c.id} style={{ backgroundColor: rowBg }}>
                      <td className="border border-[#DCE4E7] px-2.5 py-2 font-bold align-middle leading-relaxed break-words" style={{ color: txt }}>
                        {c.roleTitle}
                      </td>
                      <td className="border border-[#DCE4E7] px-2.5 py-2 text-[#233740] align-middle leading-relaxed break-words">{c.department}</td>
                      <td className="border border-[#DCE4E7] px-2.5 py-2 text-[#233740] align-middle leading-relaxed break-words">{c.reportsTo}</td>
                      <td className="border border-[#DCE4E7] px-2.5 py-2 text-[#233740] align-middle leading-relaxed break-words">{c.experience}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {data.jobCards[0] && <JobCardBlock card={data.jobCards[0]} index={0} />}
        </PageShell>
      )}

      {/* Page 5: Job Cards Part 2 */}
      {includedSections.jobCards && (
        <PageShell
          data={data}
          pageNumber={getPageNum('jobCards2')}
          totalPages={totalPages}
          sectionLabel="بطاقات الوصف الوظيفي للقابلات (2)"
          ribbonColor="var(--rose)"
        >
          <div className="space-y-4">
            {data.jobCards[1] && <JobCardBlock card={data.jobCards[1]} index={1} compact />}
            {data.jobCards[2] && <JobCardBlock card={data.jobCards[2]} index={2} compact />}
          </div>
        </PageShell>
      )}

      {/* Page 6: Guidance, Supervision & 7 Duties (Vibrant Gold, Royal, Emerald) */}
      {includedSections.importance && (
        <PageShell
          data={data}
          pageNumber={getPageNum('supervision')}
          totalPages={totalPages}
          sectionLabel="التوجيه والإشراف ومهام المشرفة"
          ribbonColor="var(--emerald)"
        >
          <div
            className="rounded-xl px-5 py-3.5 text-white mb-5"
            style={{ background: 'linear-gradient(135deg, var(--emerald-deep) 0%, var(--emerald) 65%, var(--accent) 130%)' }}
          >
            <div className="text-[10.5px] text-white/85 font-medium">الفصل الرابع</div>
            <h2 className="font-display text-[25px] font-bold">
              وظائف الإدارة الرئيسية: التوجيه والإشراف والقيادة
            </h2>
          </div>

          {/* Guidance Card — Warm Gold */}
          <div className="border rounded-xl overflow-hidden bg-white mb-5" style={{ borderColor: 'var(--gold-border)' }}>
            <div
              className="px-5 py-2.5 text-white"
              style={{ background: 'linear-gradient(135deg, #A36F08 0%, var(--gold) 100%)' }}
            >
              <h3 className="font-display text-[20px] font-bold">
                1. {data.supervision.guidanceTitle}
              </h3>
            </div>
            <div className="p-4" style={{ backgroundColor: '#FFFDF5' }}>
              <p className="text-[12.5px] leading-[1.85] text-[#453108] mb-3.5">
                {data.supervision.guidanceDefinition}
              </p>
              <div className="grid grid-cols-2 gap-2.5">
                {data.supervision.guidanceItems.map((item, idx) => (
                  <div
                    key={idx}
                    className="border rounded-lg px-3.5 py-2 bg-white flex items-center gap-2.5 text-[12px] font-semibold"
                    style={{ borderColor: 'var(--gold-border)', color: 'var(--gold-deep)' }}
                  >
                    <span
                      className="tabular-nums font-bold text-white w-5 h-5 rounded-sm flex items-center justify-center text-[10px]"
                      style={{ backgroundColor: 'var(--gold)' }}
                    >
                      {idx + 1}
                    </span>
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Supervision Concept — Royal Blue */}
          <div className="border rounded-xl overflow-hidden bg-white mb-5" style={{ borderColor: 'var(--royal-border)' }}>
            <div
              className="px-5 py-2.5 text-white"
              style={{ background: 'linear-gradient(135deg, var(--royal-deep) 0%, var(--royal) 100%)' }}
            >
              <h3 className="font-display text-[20px] font-bold">
                2. {data.supervision.supervisionTitle}
              </h3>
            </div>
            <div className="p-4" style={{ backgroundColor: 'var(--royal-soft)' }}>
              <p className="text-[13px] leading-[1.9] font-medium" style={{ color: 'var(--royal-deep)' }}>
                {data.supervision.supervisionDefinition}
              </p>
            </div>
          </div>

          {/* 7 Duties — Colorful Stepped List */}
          <div className="mt-auto">
            <h3 className="font-display text-[21px] font-bold mb-2.5" style={{ color: 'var(--emerald-deep)' }}>
              3. {data.supervision.supervisorDutiesTitle}
            </h3>
            <div className="grid grid-cols-1 gap-2">
              {data.supervision.supervisorDuties.map((duty, idx) => {
                const colors = [
                  'var(--accent)',
                  'var(--royal)',
                  'var(--rose)',
                  'var(--emerald)',
                  'var(--gold)',
                  'var(--accent)',
                  'var(--rose)',
                ];
                const softs = [
                  'var(--accent-soft)',
                  'var(--royal-soft)',
                  'var(--rose-soft)',
                  'var(--emerald-soft)',
                  'var(--gold-soft)',
                  'var(--accent-soft)',
                  'var(--rose-soft)',
                ];
                return (
                  <div
                    key={idx}
                    className="rounded-lg px-4 py-2.5 flex items-center gap-3 text-[12.5px] font-medium text-[#1D3036] border border-[#E2E8EA]"
                    style={{ backgroundColor: softs[idx % softs.length] }}
                  >
                    <span
                      className="tabular-nums w-6 h-6 rounded-md text-white text-[11px] font-bold flex items-center justify-center shrink-0"
                      style={{ backgroundColor: colors[idx % colors.length] }}
                    >
                      {idx + 1}
                    </span>
                    <span>{duty}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </PageShell>
      )}

      {/* Page 7: Conclusion, Recommendations & References */}
      {includedSections.conclusion && (
        <PageShell
          data={data}
          pageNumber={getPageNum('conclusion')}
          totalPages={totalPages}
          sectionLabel="الخاتمة والتوصيات والمراجع"
          ribbonColor="var(--gold)"
        >
          <div
            className="rounded-xl px-5 py-3.5 text-white mb-6"
            style={{ background: 'linear-gradient(135deg, var(--accent-deep) 0%, var(--accent) 55%, var(--emerald) 120%)' }}
          >
            <div className="text-[10.5px] text-white/85 font-medium">الفصل الخامس</div>
            <h2 className="font-display text-[25px] font-bold">
              الخاتمة والتوصيات والمراجع
            </h2>
          </div>

          <div
            className="rounded-xl p-6 mb-7 border"
            style={{
              background: 'linear-gradient(135deg, var(--accent-soft) 0%, var(--emerald-soft) 100%)',
              borderColor: 'var(--accent-border)',
            }}
          >
            <h3 className="font-display text-[21px] font-bold mb-2" style={{ color: 'var(--accent-deep)' }}>
              أولاً: الخاتمة
            </h3>
            <p className="text-[13.5px] leading-[1.95] text-[#173036] text-justify font-medium">
              {data.conclusionText}
            </p>
          </div>

          <div className="mb-7">
            <h3 className="font-display text-[22px] font-bold mb-3" style={{ color: 'var(--rose-deep)' }}>
              ثانياً: التوصيات
            </h3>
            <div className="space-y-2.5">
              {data.recommendations.map((rec, idx) => {
                const bg = idx === 0 ? 'var(--accent-soft)' : idx === 1 ? 'var(--rose-soft)' : 'var(--gold-soft)';
                const bd = idx === 0 ? 'var(--accent-border)' : idx === 1 ? 'var(--rose-border)' : 'var(--gold-border)';
                const badge = idx === 0 ? 'var(--accent)' : idx === 1 ? 'var(--rose)' : 'var(--gold)';
                return (
                  <div
                    key={idx}
                    className="flex items-start gap-3.5 border rounded-xl px-4 py-3.5"
                    style={{ backgroundColor: bg, borderColor: bd }}
                  >
                    <span
                      className="tabular-nums font-bold text-white w-6 h-6 rounded-md flex items-center justify-center text-[11px] shrink-0 mt-0.5"
                      style={{ backgroundColor: badge }}
                    >
                      {idx + 1}
                    </span>
                    <p className="text-[13px] leading-[1.85] text-[#1F3137] font-medium">{rec}</p>
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <h3 className="font-display text-[22px] font-bold mb-3" style={{ color: 'var(--royal-deep)' }}>
              ثالثاً: المراجع
            </h3>
            <ol
              className="space-y-2.5 border rounded-xl p-4"
              style={{ backgroundColor: 'var(--royal-soft)', borderColor: 'var(--royal-border)' }}
            >
              {data.references.map((ref, idx) => (
                <li key={idx} className="flex items-start gap-3 text-[13px] leading-[1.85]" style={{ color: 'var(--royal-deep)' }}>
                  <span className="tabular-nums font-bold shrink-0">{idx + 1}.</span>
                  <span>{ref}</span>
                </li>
              ))}
            </ol>
          </div>

          <div className="mt-auto pt-6">
            <div className="grid grid-cols-2 gap-6 text-[12px]">
              <div
                className="text-center rounded-xl p-4 border"
                style={{ backgroundColor: 'var(--accent-soft)', borderColor: 'var(--accent-border)' }}
              >
                <div className="text-[10.5px] font-medium mb-1" style={{ color: 'var(--accent)' }}>إعداد الطالبة</div>
                <div className="font-bold text-[14px]" style={{ color: 'var(--accent-deep)' }}>{data.meta.studentName}</div>
                <div className="text-[11px] mt-0.5" style={{ color: 'var(--accent-muted)' }}>
                  {data.meta.major} – {data.meta.level}
                </div>
              </div>
              <div
                className="text-center rounded-xl p-4 border"
                style={{ backgroundColor: 'var(--rose-soft)', borderColor: 'var(--rose-border)' }}
              >
                <div className="text-[10.5px] font-medium mb-1" style={{ color: 'var(--rose)' }}>تقييم واعتماد الأستاذ/ة المشرف/ة</div>
                <div className="font-bold text-[13.5px]" style={{ color: 'var(--rose-deep)' }}>{data.meta.supervisorName}</div>
                <div className="w-36 mx-auto mt-4 border-b border-dashed" style={{ borderColor: 'var(--rose)' }} />
              </div>
            </div>
          </div>
        </PageShell>
      )}

      {/* Additional Uploaded Stamped Image Pages */}
      {activeImages.map((img, i) => (
        <PageShell
          key={img.id}
          data={data}
          pageNumber={getPageNum(`img:${img.id}`)}
          totalPages={totalPages}
          sectionLabel={`ملحق مصوّر (${i + 1})`}
          ribbonColor="var(--rose)"
        >
          <div className="mb-4">
            <h2 className="font-display text-[24px] font-bold accent-deep-text">
              {img.title || `مرفق مصوّر (${i + 1})`}
            </h2>
            {img.caption && (
              <p className="text-[12px] text-[#52656D] mt-1">{img.caption}</p>
            )}
          </div>

          <div className="flex-1 flex flex-col justify-center">
            <div className="border-2 rounded-xl overflow-hidden bg-white" style={{ borderColor: 'var(--accent-border)' }}>
              {(img.stampPosition === 'top' || img.stampPosition === 'both') && (
                <div
                  className="text-white px-4 py-2.5 text-center text-[11.5px] font-bold"
                  style={{ background: 'linear-gradient(90deg, var(--accent-deep) 0%, var(--rose) 100%)' }}
                >
                  {formatStudentCreditLine(data)}
                </div>
              )}
              <div className="p-3 bg-[#FAFCFC] flex items-center justify-center max-h-[205mm]">
                <img
                  src={img.dataUrl}
                  alt={img.title || 'صورة مرفقة بالتكليف'}
                  className="max-w-full max-h-[195mm] object-contain rounded-sm"
                />
              </div>
              {(img.stampPosition === 'bottom' || img.stampPosition === 'both') && (
                <div
                  className="border-t px-4 py-2.5 text-center text-[11.5px] font-bold"
                  style={{
                    backgroundColor: 'var(--accent-soft)',
                    borderColor: 'var(--accent-border)',
                    color: 'var(--accent-deep)',
                  }}
                >
                  {formatStudentCreditLine(data)}
                </div>
              )}
            </div>
          </div>
        </PageShell>
      ))}
    </div>
  );
};
