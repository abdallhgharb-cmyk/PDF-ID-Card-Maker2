export type AccentTheme = 'teal' | 'lapis' | 'forest';

export type OrgChartVariant = 'hospital' | 'health_center';

export type StampPosition = 'top' | 'bottom' | 'both';

export type ActiveTab = 'preview' | 'orgchart' | 'cards' | 'images';

export interface StudentMeta {
  instituteName: string;
  departmentName: string;
  reportKicker: string;
  reportTitle: string;
  reportSubtitle: string;
  studentName: string;
  major: string;
  level: string;
  courseName: string;
  supervisorName: string;
  academicYear: string;
  submissionDate: string;
}

export interface JobCardData {
  id: string;
  roleTitle: string;
  englishTitle: string;
  department: string;
  gradeLevel: string;
  reportsTo: string;
  supervises: string;
  qualification: string;
  experience: string;
  skills: string;
  summary: string;
  responsibilities: string[];
  coreDuties: string[];
  authorities: string[];
  kpis: string[];
  note?: string;
}

export interface UploadedImageItem {
  id: string;
  dataUrl: string;
  title: string;
  caption: string;
  stampPosition: StampPosition;
  includeInPdf: boolean;
}

export interface IncludedSections {
  cover: boolean;
  importance: boolean;
  orgChart: boolean;
  jobCards: boolean;
  conclusion: boolean;
  uploadedImages: boolean;
}

export interface SupervisionConcept {
  jobDescDefinition: string;
  guidanceTitle: string;
  guidanceDefinition: string;
  guidanceItems: string[];
  supervisionTitle: string;
  supervisionDefinition: string;
  supervisorDutiesTitle: string;
  supervisorDuties: string[];
}

export interface ReportData {
  accent: AccentTheme;
  orgVariant: OrgChartVariant;
  assignmentText: string;
  meta: StudentMeta;
  introduction: string[];
  orgImportanceTitle: string;
  orgImportancePoints: string[];
  jobCardImportanceTitle: string;
  jobCardImportancePoints: string[];
  supervision: SupervisionConcept;
  hospitalOrgLabels: {
    topDirector: string;
    medicalDirector: string;
    adminDirector: string;
    midwiferyHead: string;
    obGynHead: string;
    supportDepts: string[];
    laborSupervisor: string;
    roles: string[];
  };
  healthCenterOrgLabels: {
    topDirector: string;
    medicalUnit: string;
    adminUnit: string;
    mchSupervisor: string;
    supportUnits: string[];
    roles: string[];
  };
  jobCards: JobCardData[];
  conclusionText: string;
  recommendations: string[];
  references: string[];
  includedSections: IncludedSections;
  uploadedImages: UploadedImageItem[];
}
