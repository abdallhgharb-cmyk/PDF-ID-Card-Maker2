import React from 'react';
import { ReportData } from '../types/report';

interface OrgChartDiagramProps {
  data: ReportData;
  compact?: boolean;
}

export const OrgChartDiagram: React.FC<OrgChartDiagramProps> = ({ data, compact = false }) => {
  const { orgVariant, hospitalOrgLabels, healthCenterOrgLabels } = data;

  if (orgVariant === 'hospital') {
    const h = hospitalOrgLabels;
    return (
      <div className={`w-full select-none ${compact ? 'text-[11px]' : 'text-[12px]'}`}>
        {/* Level 1: Top Director (Vibrant Teal Gradient) */}
        <div className="flex flex-col items-center">
          <div
            className="text-white px-8 py-3.5 rounded-xl font-bold text-center min-w-[230px] shadow-sm"
            style={{
              background: 'linear-gradient(135deg, var(--accent-deep) 0%, var(--accent) 100%)',
            }}
          >
            <div className={compact ? 'text-[13px]' : 'text-[15px]'}>{h.topDirector}</div>
            <div className="text-[10px] text-white/85 font-normal mt-0.5">الإدارة العليا</div>
          </div>
          <div className="w-0.5 h-6 bg-[#7D9AA4]" />
        </div>

        {/* Horizontal rail for Level 2 */}
        <div className="relative px-3">
          <div className="grid grid-cols-3 gap-4 relative">
            <div
              className="absolute top-0 right-[16.66%] left-[16.66%] h-0.5 bg-[#7D9AA4]"
              aria-hidden="true"
            />

            {/* Column 1: Medical Director (Royal Blue) */}
            <div className="flex flex-col items-center">
              <div className="w-0.5 h-5 bg-[#7D9AA4]" />
              <div className="w-full rounded-xl px-3 py-2.5 text-center text-white font-bold shadow-xs" style={{ backgroundColor: 'var(--royal)' }}>
                <div>{h.medicalDirector}</div>
              </div>
              <div className="w-0.5 h-5 bg-[#8EACD2]" />
              <div
                className="w-full border rounded-xl px-3 py-2.5 text-center"
                style={{ backgroundColor: 'var(--royal-soft)', borderColor: 'var(--royal-border)' }}
              >
                <div className="font-bold" style={{ color: 'var(--royal-deep)' }}>{h.obGynHead}</div>
                <div className="text-[10px] mt-0.5" style={{ color: 'var(--royal)' }}>إشراف طبي وتخصصي</div>
              </div>
              <div className="w-0.5 h-4 bg-[#8EACD2]" />
              <div
                className="w-full border rounded-xl p-2.5"
                style={{ backgroundColor: 'var(--emerald-soft)', borderColor: 'var(--emerald-border)' }}
              >
                <div
                  className="text-[10.5px] font-bold text-center pb-1.5 mb-1.5 border-b"
                  style={{ color: 'var(--emerald-deep)', borderColor: 'var(--emerald-border)' }}
                >
                  الأقسام الطبية المساندة
                </div>
                <ul className="space-y-1 text-[10.5px]" style={{ color: 'var(--emerald-deep)' }}>
                  {h.supportDepts.map((dept, i) => (
                    <li key={i} className="flex items-start gap-1.5 leading-snug font-medium">
                      <span style={{ color: 'var(--emerald)' }}>•</span>
                      <span>{dept}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Column 2: Midwifery & Nursing Leadership (Maternal Rose / Coral) */}
            <div className="flex flex-col items-center">
              <div className="w-0.5 h-5 bg-[#7D9AA4]" />
              <div
                className="w-full border rounded-xl px-3 py-2.5 text-center font-bold"
                style={{ backgroundColor: 'var(--rose-soft)', borderColor: 'var(--rose-border)', color: 'var(--rose-deep)' }}
              >
                {h.midwiferyHead}
              </div>
              <div className="w-0.5 h-5 bg-[#D99AA8]" />
              <div
                className="w-full text-white rounded-xl px-3 py-2.5 text-center shadow-xs"
                style={{ background: 'linear-gradient(135deg, var(--rose-deep) 0%, var(--rose) 100%)' }}
              >
                <div className="font-bold">{h.laborSupervisor}</div>
                <div className="text-[10px] text-white/85 mt-0.5">إشراف ميداني وتنسيق مباشر</div>
              </div>
              <div className="w-0.5 h-5 bg-[#D99AA8]" />
              <div
                className="w-full border rounded-xl p-2.5"
                style={{ backgroundColor: '#FFF9FA', borderColor: 'var(--rose-border)' }}
              >
                <div
                  className="text-[10.5px] font-bold text-center pb-1.5 mb-2 border-b"
                  style={{ color: 'var(--rose-deep)', borderColor: 'var(--rose-border)' }}
                >
                  فريق قسم القبالة والتوليد
                </div>
                <div className="space-y-1.5">
                  {h.roles.map((role, i) => {
                    const roleStyles = [
                      { bg: 'var(--accent-soft)', border: 'var(--accent-border)', text: 'var(--accent-deep)' },
                      { bg: 'var(--rose-soft)', border: 'var(--rose-border)', text: 'var(--rose-deep)' },
                      { bg: 'var(--emerald-soft)', border: 'var(--emerald-border)', text: 'var(--emerald-deep)' },
                    ];
                    const st = roleStyles[i] || roleStyles[0];
                    return (
                      <div
                        key={i}
                        className="rounded-lg px-2.5 py-2 text-center border font-semibold"
                        style={{ backgroundColor: st.bg, borderColor: st.border, color: st.text }}
                      >
                        <div className="text-[10.5px] leading-snug">{role}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Column 3: Administrative Director (Warm Amber / Gold) */}
            <div className="flex flex-col items-center">
              <div className="w-0.5 h-5 bg-[#7D9AA4]" />
              <div
                className="w-full rounded-xl px-3 py-2.5 text-center text-white font-bold shadow-xs"
                style={{ backgroundColor: 'var(--gold)' }}
              >
                {h.adminDirector}
              </div>
              <div className="w-0.5 h-5 bg-[#E0C070]" />
              <div
                className="w-full border rounded-xl p-2.5"
                style={{ backgroundColor: 'var(--gold-soft)', borderColor: 'var(--gold-border)' }}
              >
                <div
                  className="text-[10.5px] font-bold text-center pb-1.5 mb-1.5 border-b"
                  style={{ color: 'var(--gold-deep)', borderColor: 'var(--gold-border)' }}
                >
                  الدعم الإداري واللوجستي
                </div>
                <ul className="space-y-1 text-[10.5px] font-medium" style={{ color: 'var(--gold-deep)' }}>
                  <li className="flex items-start gap-1.5 leading-snug">
                    <span style={{ color: 'var(--gold)' }}>•</span>
                    <span>شؤون الموظفين والجدولة</span>
                  </li>
                  <li className="flex items-start gap-1.5 leading-snug">
                    <span style={{ color: 'var(--gold)' }}>•</span>
                    <span>التموين الطبي والمستلزمات</span>
                  </li>
                  <li className="flex items-start gap-1.5 leading-snug">
                    <span style={{ color: 'var(--gold)' }}>•</span>
                    <span>التسجيل والإحصاء الصحي</span>
                  </li>
                  <li className="flex items-start gap-1.5 leading-snug">
                    <span style={{ color: 'var(--gold)' }}>•</span>
                    <span>الجودة ومكافحة العدوى</span>
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>

        {/* Colorful legend */}
        <div className="mt-5 pt-3 border-t border-[#E4EAEB] flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[10.5px] text-[#43555C]">
          <div className="flex items-center gap-1.5">
            <span className="inline-block w-3 h-3 rounded-sm accent-bg" />
            <span>الإدارة العليا وفني القبالة</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="inline-block w-3 h-3 rounded-sm" style={{ backgroundColor: 'var(--rose)' }} />
            <span>قسم القبالة والولادة</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="inline-block w-3 h-3 rounded-sm" style={{ backgroundColor: 'var(--royal)' }} />
            <span>الإدارة الطبية</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="inline-block w-3 h-3 rounded-sm" style={{ backgroundColor: 'var(--emerald)' }} />
            <span>الأقسام المساندة</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="inline-block w-3 h-3 rounded-sm" style={{ backgroundColor: 'var(--gold)' }} />
            <span>الشؤون الإدارية</span>
          </div>
        </div>
      </div>
    );
  }

  // Health Center Variant (Colorful)
  const c = healthCenterOrgLabels;
  return (
    <div className={`w-full select-none ${compact ? 'text-[11px]' : 'text-[12px]'}`}>
      <div className="flex flex-col items-center">
        <div
          className="text-white px-8 py-3.5 rounded-xl font-bold text-center min-w-[230px] shadow-sm"
          style={{
            background: 'linear-gradient(135deg, var(--accent-deep) 0%, var(--accent) 100%)',
          }}
        >
          <div className={compact ? 'text-[13px]' : 'text-[15px]'}>{c.topDirector}</div>
          <div className="text-[10px] text-white/85 font-normal mt-0.5">إدارة المركز الصحي</div>
        </div>
        <div className="w-0.5 h-6 bg-[#7D9AA4]" />
      </div>

      <div className="grid grid-cols-3 gap-4 relative px-3">
        <div
          className="absolute top-0 right-[16.66%] left-[16.66%] h-0.5 bg-[#7D9AA4]"
          aria-hidden="true"
        />

        <div className="flex flex-col items-center">
          <div className="w-0.5 h-5 bg-[#7D9AA4]" />
          <div
            className="w-full rounded-xl px-3 py-2.5 text-center font-bold text-white"
            style={{ backgroundColor: 'var(--royal)' }}
          >
            {c.medicalUnit}
          </div>
          <div className="w-0.5 h-5 bg-[#8EACD2]" />
          <div
            className="w-full border rounded-xl p-3"
            style={{ backgroundColor: 'var(--emerald-soft)', borderColor: 'var(--emerald-border)' }}
          >
            <div
              className="text-[10.5px] font-bold text-center pb-1.5 mb-1.5 border-b"
              style={{ color: 'var(--emerald-deep)', borderColor: 'var(--emerald-border)' }}
            >
              الوحدات المساندة
            </div>
            <ul className="space-y-1.5 text-[10.5px] font-medium" style={{ color: 'var(--emerald-deep)' }}>
              {c.supportUnits.map((unit, i) => (
                <li key={i} className="flex items-start gap-1.5">
                  <span style={{ color: 'var(--emerald)' }}>•</span>
                  <span>{unit}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="flex flex-col items-center">
          <div className="w-0.5 h-5 bg-[#7D9AA4]" />
          <div
            className="w-full text-white rounded-xl px-3 py-2.5 text-center shadow-xs"
            style={{ background: 'linear-gradient(135deg, var(--rose-deep) 0%, var(--rose) 100%)' }}
          >
            <div className="font-bold leading-snug">{c.mchSupervisor}</div>
            <div className="text-[10px] text-white/85 mt-0.5">نقطة الارتكاز لصحة الأم والوليد</div>
          </div>
          <div className="w-0.5 h-5 bg-[#D99AA8]" />
          <div
            className="w-full space-y-2 border rounded-xl p-3"
            style={{ backgroundColor: '#FFF9FA', borderColor: 'var(--rose-border)' }}
          >
            {c.roles.map((role, i) => (
              <div
                key={i}
                className="rounded-lg px-3 py-2.5 text-center font-semibold text-[10.5px] leading-snug border"
                style={{
                  backgroundColor: i === 0 ? 'var(--accent-soft)' : 'var(--rose-soft)',
                  borderColor: i === 0 ? 'var(--accent-border)' : 'var(--rose-border)',
                  color: i === 0 ? 'var(--accent-deep)' : 'var(--rose-deep)',
                }}
              >
                {role}
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col items-center">
          <div className="w-0.5 h-5 bg-[#7D9AA4]" />
          <div
            className="w-full rounded-xl px-3 py-2.5 text-center font-bold text-white"
            style={{ backgroundColor: 'var(--gold)' }}
          >
            {c.adminUnit}
          </div>
          <div className="w-0.5 h-5 bg-[#E0C070]" />
          <div
            className="w-full border rounded-xl p-3 text-[10.5px] font-medium space-y-1.5"
            style={{ backgroundColor: 'var(--gold-soft)', borderColor: 'var(--gold-border)', color: 'var(--gold-deep)' }}
          >
            <div
              className="text-[10.5px] font-bold text-center pb-1.5 mb-1.5 border-b"
              style={{ borderColor: 'var(--gold-border)' }}
            >
              مهام التنظيم والإسناد
            </div>
            <div>• سجلات المواليد والمتابعة</div>
            <div>• الإمداد بالمستلزمات والأدوية</div>
            <div>• تنسيق الإحالة للمستشفى</div>
          </div>
        </div>
      </div>
    </div>
  );
};
