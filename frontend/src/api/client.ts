import axios from 'axios';
import type {
  ApiResponse,
  CategoryItem,
  ConsultationDetail,
  DrugItem,
  DrugVersionItem,
  FeedbackItem,
  KnowledgeGapItem,
  OpsOverviewData,
  QaAnswer,
  SystemHealth,
  UserMedicationItem,
  UserProfile,
  CitationItem,
} from '../types';

export const TOKEN_KEY = 'pharmacy_rag_token';
export const USER_KEY = 'pharmacy_rag_user';

export const http = axios.create({
  baseURL: '/api',
  timeout: 45000,
});

http.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

http.interceptors.response.use(
  (resp) => resp,
  (err) => {
    if (err.response?.status === 401 && !window.location.pathname.includes('/login')) {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
      window.location.href = '/login';
    }
    const msg =
      err.response?.data?.message ||
      err.message ||
      '网络请求失败，请检查服务是否正常';
    return Promise.reject(new Error(msg));
  }
);

async function unwrap<T>(promise: Promise<{ data: ApiResponse<T> }>): Promise<T> {
  const res = await promise;
  if (res.data.code !== 0) {
    throw new Error(res.data.message || '操作失败');
  }
  return res.data.data;
}

export const api = {
  getHealth: () => unwrap<SystemHealth>(http.get('/health')),

  login: (username: string, password: string) =>
    unwrap<{ token: string; user: UserProfile }>(
      http.post('/auth/login', { username, password })
    ),

  register: (payload: {
    username: string;
    password: string;
    displayName: string;
    phone?: string;
  }) =>
    unwrap<{ token: string; user: UserProfile }>(
      http.post('/auth/register', payload)
    ),

  me: () => unwrap<UserProfile>(http.get('/auth/me')),

  listCategories: () => unwrap<CategoryItem[]>(http.get('/categories')),
  createCategory: (payload: { name: string; description?: string; sortOrder?: number }) =>
    unwrap<CategoryItem>(http.post('/categories', payload)),
  updateCategory: (id: number, payload: { name: string; description?: string; sortOrder?: number }) =>
    unwrap<CategoryItem>(http.put(`/categories/${id}`, payload)),
  deleteCategory: (id: number) => unwrap<null>(http.delete(`/categories/${id}`)),

  listDrugs: (params: {
    keyword?: string;
    categoryId?: number;
    status?: string;
    rxType?: string;
    page?: number;
    size?: number;
  }) =>
    unwrap<{ items: DrugItem[]; total: number; page: number; size: number }>(
      http.get('/drugs', { params })
    ),

  getDrug: (id: number) => unwrap<DrugItem>(http.get(`/drugs/${id}`)),
  createDrug: (payload: Record<string, unknown>) =>
    unwrap<DrugItem>(http.post('/drugs', payload)),
  updateDrug: (id: number, payload: Record<string, unknown>) =>
    unwrap<DrugItem>(http.put(`/drugs/${id}`, payload)),
  deleteDrug: (id: number) => unwrap<null>(http.delete(`/drugs/${id}`)),
  listDrugVersions: (id: number) =>
    unwrap<DrugVersionItem[]>(http.get(`/drugs/${id}/versions`)),
  rollbackDrugVersion: (drugId: number, versionId: number) =>
    unwrap<DrugItem>(http.post(`/drugs/${drugId}/versions/${versionId}/rollback`)),
  getDrugChunks: (id: number) =>
    unwrap<CitationItem[]>(http.get(`/drugs/${id}/chunks`)),
  syncIndex: () => unwrap<SystemHealth['aiService']>(http.post('/drugs/sync-index')),

  askQuestion: (payload: {
    question: string;
    searchMode: 'AUTO' | 'DRUG' | 'SYMPTOM';
    focusDrugId?: number;
    includePersonalMeds: boolean;
  }) => unwrap<QaAnswer>(http.post('/qa/ask', payload)),

  listConsultations: (params: { keyword?: string; page?: number; size?: number }) =>
    unwrap<{ items: ConsultationDetail[]; total: number; page: number; size: number }>(
      http.get('/records/consultations', { params })
    ),
  deleteConsultation: (id: number) =>
    unwrap<null>(http.delete(`/records/consultations/${id}`)),

  listMedications: () =>
    unwrap<UserMedicationItem[]>(http.get('/records/medications')),
  createMedication: (payload: Record<string, unknown>) =>
    unwrap<UserMedicationItem>(http.post('/records/medications', payload)),
  updateMedication: (id: number, payload: Record<string, unknown>) =>
    unwrap<UserMedicationItem>(http.put(`/records/medications/${id}`, payload)),
  deleteMedication: (id: number) =>
    unwrap<null>(http.delete(`/records/medications/${id}`)),

  listMyFeedbacks: () => unwrap<FeedbackItem[]>(http.get('/records/feedbacks')),
  submitFeedback: (payload: {
    consultationId?: number | null;
    rating: number;
    category: string;
    comment?: string;
  }) => unwrap<FeedbackItem>(http.post('/records/feedbacks', payload)),

  getOpsOverview: (days = 7) =>
    unwrap<OpsOverviewData>(http.get('/ops/overview', { params: { days } })),
  listAuditLogs: (params: {
    keyword?: string;
    outOfScope?: boolean;
    feedbackRating?: number;
    page?: number;
    size?: number;
  }) =>
    unwrap<{ items: ConsultationDetail[]; total: number; page: number; size: number }>(
      http.get('/ops/audit-logs', { params })
    ),
  exportAuditCsv: async () => {
    const resp = await http.get('/ops/audit-logs/export', { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([resp.data], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'pharmacy_audit_logs.csv');
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  },

  listKnowledgeGaps: (status?: string) =>
    unwrap<KnowledgeGapItem[]>(http.get('/ops/knowledge-gaps', { params: { status } })),
  createKnowledgeGap: (payload: { question: string; extractedTopic?: string }) =>
    unwrap<KnowledgeGapItem>(http.post('/ops/knowledge-gaps', payload)),
  updateKnowledgeGap: (id: number, payload: { status: string; resolutionNote?: string }) =>
    unwrap<KnowledgeGapItem>(http.put(`/ops/knowledge-gaps/${id}`, payload)),

  listAllFeedbacks: () => unwrap<FeedbackItem[]>(http.get('/ops/feedbacks')),
  replyFeedback: (id: number, payload: { status: string; adminReply?: string }) =>
    unwrap<FeedbackItem>(http.put(`/ops/feedbacks/${id}`, payload)),
};
