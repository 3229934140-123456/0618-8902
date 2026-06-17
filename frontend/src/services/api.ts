import { request } from '../utils/request';
import type { Candidate, Job, MatchedCandidateResult, Note, ParsedResume } from '../types';

interface UploadResponse {
  id: number;
  message: string;
  resumeFile: string;
  parsedData: ParsedResume;
}

interface ListResponse<T> {
  list: T[];
  total: number;
  page: number;
  pageSize: number;
}

export const candidateApi = {
  upload: (file: File): Promise<UploadResponse> => {
    const formData = new FormData();
    formData.append('resume', file);
    return request({
      url: '/candidates/upload',
      method: 'POST',
      data: formData,
      headers: { 'Content-Type': 'multipart/form-data' }
    });
  },

  list: (params?: {
    page?: number;
    pageSize?: number;
    status?: string;
    keyword?: string;
    location?: string;
  }): Promise<ListResponse<Candidate>> => {
    return request({ url: '/candidates', method: 'GET', params });
  },

  get: (id: number): Promise<Candidate> => {
    return request({ url: `/candidates/${id}`, method: 'GET' });
  },

  update: (id: number, data: Partial<Candidate>): Promise<{ message: string }> => {
    return request({ url: `/candidates/${id}`, method: 'PUT', data });
  },

  updateStatus: (id: number, status: string): Promise<{ message: string; status: string }> => {
    return request({ url: `/candidates/${id}/status`, method: 'PATCH', data: { status } });
  },

  remove: (id: number): Promise<{ message: string }> => {
    return request({ url: `/candidates/${id}`, method: 'DELETE' });
  }
};

export const jobApi = {
  create: (data: Partial<Job>): Promise<{ id: number; message: string }> => {
    return request({ url: '/jobs', method: 'POST', data });
  },

  list: (params?: {
    page?: number;
    pageSize?: number;
    keyword?: string;
    location?: string;
    department?: string;
  }): Promise<ListResponse<Job>> => {
    return request({ url: '/jobs', method: 'GET', params });
  },

  get: (id: number): Promise<Job> => {
    return request({ url: `/jobs/${id}`, method: 'GET' });
  },

  update: (id: number, data: Partial<Job>): Promise<{ message: string }> => {
    return request({ url: `/jobs/${id}`, method: 'PUT', data });
  },

  remove: (id: number): Promise<{ message: string }> => {
    return request({ url: `/jobs/${id}`, method: 'DELETE' });
  }
};

export const matchApi = {
  getMatchesByJob: (jobId: number, params?: {
    page?: number;
    pageSize?: number;
    status?: string;
    minScore?: number;
    maxScore?: number;
    sortBy?: string;
    sortOrder?: string;
  }): Promise<MatchedCandidateResult> => {
    return request({ url: `/matches/job/${jobId}`, method: 'GET', params });
  },

  refreshMatches: (jobId: number): Promise<{ message: string; matchedCount: number }> => {
    return request({ url: `/matches/job/${jobId}/refresh`, method: 'POST' });
  },

  exportExcel: (jobId: number, params?: {
    status?: string;
    minScore?: number;
    maxScore?: number;
    limit?: number;
  }) => {
    const query = new URLSearchParams();
    if (params?.status) query.append('status', params.status);
    if (params?.minScore !== undefined) query.append('minScore', String(params.minScore));
    if (params?.maxScore !== undefined) query.append('maxScore', String(params.maxScore));
    if (params?.limit !== undefined) query.append('limit', String(params.limit));
    const queryStr = query.toString() ? `?${query.toString()}` : '';
    window.open(`/api/matches/job/${jobId}/export${queryStr}`, '_blank');
  },

  getMatchesByCandidate: (candidateId: number) => {
    return request({ url: `/matches/candidate/${candidateId}`, method: 'GET' });
  }
};

export const noteApi = {
  create: (data: {
    candidate_id: number;
    job_id?: number;
    content: string;
    created_by?: string;
  }): Promise<{ id: number; message: string }> => {
    return request({ url: '/notes', method: 'POST', data });
  },

  listByCandidate: (candidateId: number, jobId?: number): Promise<{ list: Note[] }> => {
    return request({
      url: `/notes/candidate/${candidateId}`,
      method: 'GET',
      params: jobId ? { job_id: jobId } : undefined
    });
  },

  update: (id: number, content: string): Promise<{ message: string }> => {
    return request({ url: `/notes/${id}`, method: 'PUT', data: { content } });
  },

  remove: (id: number): Promise<{ message: string }> => {
    return request({ url: `/notes/${id}`, method: 'DELETE' });
  }
};
