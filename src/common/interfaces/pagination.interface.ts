export interface PaginationParams {
  page: number;
  limit: number;
}

export interface PaginatedResult<T> {
  data: T[];
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export interface FilterParams {
  status?: string;
  dateFrom?: Date;
  dateTo?: Date;
  assigneeId?: string;
  search?: string;
}
