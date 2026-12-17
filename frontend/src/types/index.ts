export interface ApiResponse<T> {
  code: number;
  message: string;
  data: T;
}

export interface UserProfile {
  id: number;
  username: string;
  displayName: string;
  role: 'ADMIN' | 'USER' | string;
  phone?: string;
}

export interface SystemHealth {
  backend: string;
  activeDrugCount: number;
  aiService: {
    status: string;
    drugCount: number;
    chunkCount: number;
    llmConfigured: boolean;
    llmModel: string;
  };
}

export interface CategoryItem {
  id: number;
  name: string;
  description?: string;
  sortOrder: number;
  drugCount: number;
}

export interface DrugItem {
  id: number;
  categoryId: number;
  categoryName: string;
  genericName: string;
  brandName?: string;
  approvalNo?: string;
  dosageForm?: string;
  specification?: string;
  manufacturer?: string;
  rxType: 'RX' | 'OTC_A' | 'OTC_B' | string;
  aliases?: string;
  indications: string;
  dosageUsage: string;
  contraindications: string;
  adverseReactions: string;
  precautions: string;
  interactions?: string;
  storage?: string;
  status: 'ACTIVE' | 'DRAFT' | 'ARCHIVED' | string;
  currentVersion: number;
  updatedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DrugVersionItem {
  id: number;
  drugId: number;
  versionNo: number;
  changeSummary: string;
  operator: string;
  snapshotJson: string;
  createdAt: string;
}

export interface CitationItem {
  chunkId: string;
  drugId: number;
  drugName: string;
  brandName?: string;
  categoryName?: string;
  versionNo: number;
  sectionKey: string;
  sectionLabel: string;
  content: string;
  score: number;
}

export interface AlertItem {
  drugId: number;
  drugName: string;
  versionNo: number;
  level: 'HIGH' | 'MEDIUM' | string;
  title: string;
  content: string;
}

export interface MatchedDrugItem {
  drugId: number;
  genericName: string;
  brandName?: string;
  categoryName?: string;
  versionNo: number;
  score: number;
}

export interface QaAnswer {
  consultationId: number;
  question: string;
  searchMode: string;
  answer: string;
  outOfScope: boolean;
  outOfScopeReason: string;
  confidenceScore: number;
  matchedDrugs: MatchedDrugItem[];
  citations: CitationItem[];
  contraindicationAlerts: AlertItem[];
  interactionAlerts: AlertItem[];
  personalInteractionAlerts: AlertItem[];
  checkedMedications: string[];
  llmMode: string;
  modelName: string;
  latencyMs: number;
  disclaimer: string;
  createdAt: string;
}

export interface ConsultationDetail {
  id: number;
  userId: number;
  username: string;
  question: string;
  searchMode: string;
  answer: string;
  matchedDrugs: MatchedDrugItem[];
  citations: CitationItem[];
  contraindicationAlerts: AlertItem[];
  interactionAlerts: AlertItem[];
  personalInteractionAlerts: AlertItem[];
  outOfScope: boolean;
  outOfScopeReason?: string;
  confidenceScore?: number;
  llmMode?: string;
  modelName?: string;
  latencyMs?: number;
  feedbackRating?: number | null;
  createdAt: string;
}

export interface UserMedicationItem {
  id: number;
  userId: number;
  drugId?: number | null;
  drugName: string;
  dosage?: string;
  frequency?: string;
  startDate?: string;
  notes?: string;
  active: boolean;
  createdAt: string;
}

export interface FeedbackItem {
  id: number;
  consultationId?: number | null;
  userId: number;
  username: string;
  rating: number;
  category: string;
  comment?: string;
  status: 'OPEN' | 'REVIEWED' | 'RESOLVED' | string;
  adminReply?: string;
  createdAt: string;
}

export interface KnowledgeGapItem {
  id: number;
  question: string;
  extractedTopic?: string;
  sourceType: string;
  hitCount: number;
  status: 'PENDING' | 'IN_PROGRESS' | 'RESOLVED' | 'IGNORED' | string;
  resolutionNote?: string;
  lastAskedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface OpsOverviewData {
  summary: {
    totalConsultations: number;
    todayConsultations: number;
    activeDrugCount: number;
    totalDrugCount: number;
    pendingGapCount: number;
    openFeedbackCount: number;
    outOfScopeCount: number;
    outOfScopeRate: number;
    satisfactionRate: number;
  };
  trend: Array<{ date: string; total: number; outOfScope: number }>;
  topQuestions: Array<{ question: string; count: number; outOfScope: boolean; lastAskedAt: string }>;
  topDrugs: Array<{ drugName: string; count: number }>;
  categoryStats: Array<{ name: string; value: number }>;
}
