import React from 'react';
import { JobCardData } from '../types/report';

interface JobCardBlockProps {
  card: JobCardData;
  index: number;
  compact?: boolean;
}

const CARD_THEMES = [
  {
    headerBg: 'linear-gradient(135deg, var(--accent-deep) 0%, var(--accent) 100%)',
    softBg: 'var(--accent-soft)',
    border: 'var(--accent-border)',
    text: 'var(--accent-deep)',
    dot: 'var(--accent)',
  },
  {
    headerBg: 'linear-gradient(135deg, var(--royal-deep) 0%, var(--royal) 100%)',
    softBg: 'var(--royal-soft)',
    border: 'var(--royal-border)',
    text: 'var(--royal-deep)',
    dot: 'var(--royal)',
  },
  {
    headerBg: 'linear-gradient(135deg, var(--rose-deep) 0%, var(--rose) 100%)',
    softBg: 'var(--rose-soft)',
    border: 'var(--rose-border)',
    text: 'var(--rose-deep)',
    dot: 'var(--rose)',
  },
];

export const JobCardBlock: React.FC<JobCardBlockProps> = ({ card, index, compact = false }) => {
  const theme = CARD_THEMES[index % CARD_THEMES.length];

  return (
    <article
      className={`border rounded-xl overflow-hidden bg-white shadow-xs ${
        compact ? 'text-[10.5px]' : 'text-[11.5px]'
      }`}
      style={{ borderColor: theme.border }}
    >
      {/* Rich Colored Card Header */}
      <div
        className="px-4 py-3 flex items-baseline justify-between gap-4 text-white"
        style={{ background: theme.headerBg }}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-[10px] text-white/85 font-medium">
            <span className="tabular-nums">0{index + 1}.</span>
            <span>بطاقة وصف وظيفي</span>
            <span aria-hidden="true">·</span>
            <span>{card.gradeLevel}</span>
          </div>
          <h3 className={`font-display font-bold text-white mt-0.5 ${compact ? 'text-[18px]' : 'text-[22px]'}`}>
            {card.roleTitle}
          </h3>
        </div>
        <div className="text-[10px] text-white/85 font-medium whitespace-nowrap shrink-0" dir="ltr">
          {card.englishTitle}
        </div>
      </div>

      {/* Soft Tinted Metadata Grid */}
      <dl
        className="grid grid-cols-2 border-b text-[10.5px]"
        style={{ backgroundColor: theme.softBg, borderColor: theme.border }}
      >
        <div className="px-4 py-2 border-b border-l" style={{ borderColor: theme.border }}>
          <dt className="text-[10px] opacity-75 mb-0.5" style={{ color: theme.text }}>القسم</dt>
          <dd className="font-bold" style={{ color: theme.text }}>{card.department}</dd>
        </div>
        <div className="px-4 py-2 border-b" style={{ borderColor: theme.border }}>
          <dt className="text-[10px] opacity-75 mb-0.5" style={{ color: theme.text }}>الرئيس المباشر</dt>
          <dd className="font-bold" style={{ color: theme.text }}>{card.reportsTo}</dd>
        </div>
        <div className="px-4 py-2 border-b border-l" style={{ borderColor: theme.border }}>
          <dt className="text-[10px] opacity-75 mb-0.5" style={{ color: theme.text }}>المؤهل المطلوب</dt>
          <dd className="font-semibold text-[#142329]">{card.qualification}</dd>
        </div>
        <div className="px-4 py-2 border-b" style={{ borderColor: theme.border }}>
          <dt className="text-[10px] opacity-75 mb-0.5" style={{ color: theme.text }}>الخبرات</dt>
          <dd className="font-semibold text-[#142329]">{card.experience}</dd>
        </div>
        <div className="px-4 py-2 col-span-2 bg-white/60">
          <dt className="text-[10px] opacity-75 mb-0.5" style={{ color: theme.text }}>المهارات الأساسية</dt>
          <dd className="font-semibold text-[#142329]">{card.skills}</dd>
        </div>
      </dl>

      {/* Body */}
      <div className={compact ? 'p-3.5 space-y-2.5' : 'p-4 space-y-3.5'}>
        <div>
          <h4 className="font-bold text-[11px] mb-1" style={{ color: theme.text }}>الملخص العام للوظيفة</h4>
          <p className="text-[#2D4047] leading-relaxed">{card.summary}</p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1.5 border-t border-[#ECEFEF]">
          <div>
            <h4 className="font-bold text-[11px] mb-1" style={{ color: theme.text }}>المهام</h4>
            <ul className="space-y-1 text-[#2A3D44]">
              {card.responsibilities.map((item, i) => (
                <li key={i} className="flex items-start gap-1.5 leading-snug">
                  <span className="font-bold tabular-nums text-[10px] mt-0.5" style={{ color: theme.dot }}>
                    {i + 1}.
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="font-bold text-[11px] mb-1" style={{ color: theme.text }}>المسؤوليات</h4>
            <ul className="space-y-1 text-[#2A3D44]">
              {card.coreDuties.map((duty, i) => (
                <li key={i} className="flex items-start gap-1.5 leading-snug">
                  <span style={{ color: theme.dot }}>•</span>
                  <span>{duty}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-2 border-t border-[#ECEFEF]">
          <div>
            <h4 className="font-bold text-[10.5px] mb-1" style={{ color: theme.text }}>الصلاحيات والحدود المهنية</h4>
            <ul className="space-y-0.5 text-[#3A4D55] text-[10px]">
              {card.authorities.map((auth, i) => (
                <li key={i} className="flex items-start gap-1.5 leading-snug">
                  <span style={{ color: theme.dot }}>•</span>
                  <span>{auth}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h4 className="font-bold text-[10.5px] mb-1" style={{ color: theme.text }}>مؤشرات التقييم</h4>
            <ul className="space-y-0.5 text-[#3A4D55] text-[10px]">
              {card.kpis.map((kpi, i) => (
                <li key={i} className="flex items-start gap-1.5 leading-snug">
                  <span style={{ color: theme.dot }}>•</span>
                  <span>{kpi}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {card.note && (
          <p
            className="border rounded-lg px-3 py-2 text-[10px] leading-relaxed font-medium"
            style={{
              backgroundColor: 'var(--gold-soft)',
              borderColor: 'var(--gold-border)',
              color: 'var(--gold-deep)',
            }}
          >
            <strong>ملاحظة:</strong> {card.note}
          </p>
        )}
      </div>
    </article>
  );
};
