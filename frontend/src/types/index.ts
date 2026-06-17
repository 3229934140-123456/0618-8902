export interface BasicInfo {
  name: string;
  gender: string;
  age: number;
  phone: string;
  email: string;
  education: string;
  major: string;
  workYears: number;
  currentCompany: string;
  currentPosition: string;
  expectedSalary: string;
  location: string;
  selfIntro: string;
}

export interface EducationItem {
  school: string;
  major: string;
  degree: string;
  startDate: string;
  endDate: string;
  description: string;
}

export interface WorkItem {
  company: string;
  position: string;
  startDate: string;
  endDate: string;
  description: string;
}

export interface ParsedResume {
  basicInfo: BasicInfo;
  educationList: EducationItem[];
  workList: WorkItem[];
  skills: string[];
}

export interface Candidate {
  id: number;
  resume_file?: string;
  resume_text?: string;
  name: string;
  gender: string;
  age: number;
  phone: string;
  email: string;
  education: string;
  major: string;
  work_years: number;
  current_company: string;
  current_position: string;
  expected_salary: string;
  location: string;
  self_intro: string;
  skills: string[];
  education_list: EducationItem[];
  work_list: WorkItem[];
  status: string;
  created_at: string;
  updated_at?: string;
}

export interface Job {
  id: number;
  title: string;
  department: string;
  location: string;
  salary: string;
  experience_required: string;
  education_required: string;
  description: string;
  requirements: string;
  benefits: string;
  skills_required: string[];
  created_by: string;
  created_at: string;
  updated_at?: string;
}

export interface MatchDetails {
  matchedPoints: string[];
  gapPoints: string[];
  skillMatchRate: number;
}

export interface MatchedCandidate {
  candidateId: number;
  name: string;
  gender: string;
  age: number;
  phone: string;
  email: string;
  education: string;
  major: string;
  workYears: number;
  currentCompany: string;
  currentPosition: string;
  location: string;
  status: string;
  skills: string[];
  matchScore: number;
  matchDetails: MatchDetails;
}

export interface MatchedCandidateResult {
  job: { id: number; title: string; department: string; location: string; salary: string };
  list: MatchedCandidate[];
  total: number;
  page: number;
  pageSize: number;
}

export interface Note {
  id: number;
  candidate_id: number;
  job_id?: number;
  content: string;
  created_by: string;
  created_at: string;
  job_title?: string;
}

export const STATUS_OPTIONS = ['待筛选', '初筛', '面试', '发Offer', '淘汰', '已入职'];

export const STATUS_COLORS: Record<string, string> = {
  '待筛选': 'default',
  '初筛': 'blue',
  '面试': 'cyan',
  '发Offer': 'green',
  '淘汰': 'red',
  '已入职': 'purple'
};
