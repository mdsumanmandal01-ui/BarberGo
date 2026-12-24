export interface PaginatedResponse<T> {
  items: T[];
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
}

export interface ApiErrorResponse {
  error: {
    code: string;
    message: string;
    details?: unknown;
  };
}

export interface UserSummary {
  id: string;
  email: string;
  name: string;
  accountId: string;
  accountName: string;
  createdAt: string;
}

export interface ProjectSummary {
  id: string;
  name: string;
  slug: string;
  environment: string;
  retentionDays: number;
  role: string;
  createdAt: string;
  updatedAt: string;
}
