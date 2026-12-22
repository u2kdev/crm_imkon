import axios, { AxiosError, InternalAxiosRequestConfig } from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || '/api/v1';

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// BUG-10: unified token storage helpers.
// Tokens may live in localStorage (remember me) or sessionStorage (rememberMe=false).
const isImpersonateSession = () =>
  typeof window !== 'undefined' &&
  !!sessionStorage.getItem('is_impersonate');

const getAccessToken = () => {
  if (typeof window === 'undefined') return null;
  if (isImpersonateSession()) return sessionStorage.getItem('access_token');
  return (
    localStorage.getItem('access_token') ||
    sessionStorage.getItem('access_token')
  );
};
const getRefreshToken = () => {
  if (typeof window === 'undefined') return null;
  if (isImpersonateSession()) return sessionStorage.getItem('refresh_token');
  return (
    localStorage.getItem('refresh_token') ||
    sessionStorage.getItem('refresh_token')
  );
};
const setTokens = (accessToken: string, refreshToken: string) => {
  if (typeof window === 'undefined') return;
  if (isImpersonateSession()) {
    sessionStorage.setItem('access_token', accessToken);
    sessionStorage.setItem('refresh_token', refreshToken);
    return;
  }
  // Keep writing to whichever storage currently holds the session
  const useSession =
    !localStorage.getItem('access_token') &&
    !localStorage.getItem('refresh_token') &&
    !!sessionStorage.getItem('access_token');
  const storage = useSession ? sessionStorage : localStorage;
  storage.setItem('access_token', accessToken);
  storage.setItem('refresh_token', refreshToken);
};
const clearTokens = () => {
  if (typeof window === 'undefined') return;
  localStorage.removeItem('access_token');
  localStorage.removeItem('refresh_token');
  sessionStorage.removeItem('access_token');
  sessionStorage.removeItem('refresh_token');
  sessionStorage.removeItem('is_impersonate');
};

// Request interceptor
api.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const token = getAccessToken();
    if (token && config.headers) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error),
);

// Refresh token mutex — prevent multiple concurrent refresh attempts
let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (error: unknown) => void;
}> = [];

// BUG-10: single shared refresh promise used by both proactive timer and 401
// interceptor, so they can never race each other.
let refreshPromise: Promise<string> | null = null;

const processQueue = (error: unknown, token: string | null = null) => {
  const queue = failedQueue;
  failedQueue = [];
  queue.forEach((prom) => {
    if (error) prom.reject(error);
    else prom.resolve(token!);
  });
};

// Proactive token refresh — refresh 1 hour before expiry
// M6: Store timeout ID to prevent timer leak
let proactiveRefreshTimer: ReturnType<typeof setTimeout> | null = null;

const refreshAccessToken = (): Promise<string> => {
  if (refreshPromise) return refreshPromise;
  refreshPromise = (async () => {
    const refreshToken = getRefreshToken();
    if (!refreshToken) {
      throw new Error('No refresh token');
    }
    const response = await axios.post(`${API_URL}/auth/refresh`, {
      refreshToken,
    });
    const { accessToken, refreshToken: newRefreshToken } = response.data;
    setTokens(accessToken, newRefreshToken);
    scheduleProactiveRefresh();
    return accessToken as string;
  })().finally(() => {
    refreshPromise = null;
  });
  return refreshPromise;
};

const redirectToLogin = () => {
  if (typeof window === 'undefined') return;
  if (isImpersonateSession()) {
    window.location.href = '/user-login';
    return;
  }
  try {
    const authData = JSON.parse(localStorage.getItem('auth-storage') || '{}');
    const role = authData?.state?.user?.role;
    window.location.href = role === 'user' ? '/user-login' : '/login';
  } catch {
    window.location.href = '/login';
  }
};

const scheduleProactiveRefresh = () => {
  // Clear any existing timer
  if (proactiveRefreshTimer) {
    clearTimeout(proactiveRefreshTimer);
    proactiveRefreshTimer = null;
  }
  const token = getAccessToken();
  if (!token) return;
  try {
    // M6: Proper Base64URL decode
    const base64 = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const payload = JSON.parse(atob(base64));
    const expiresAt = payload.exp * 1000;
    const refreshAt = expiresAt - 60 * 60 * 1000; // 1 soat oldin
    const delay = refreshAt - Date.now();
    if (delay > 0 && delay < 25 * 60 * 60 * 1000) {
      proactiveRefreshTimer = setTimeout(async () => {
        try {
          await refreshAccessToken();
        } catch {
          /* silent — interceptor will handle on next 401 */
        }
      }, delay);
    }
  } catch {
    /* invalid token — skip */
  }
};

// Start proactive refresh on load
if (typeof window !== 'undefined') {
  scheduleProactiveRefresh();
}

// Response interceptor
api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & {
      _retry?: boolean;
    };

    if (!originalRequest) return Promise.reject(error);

    const url = originalRequest.url || '';
    const isAuthEndpoint =
      url.includes('/auth/login') ||
      url.includes('/auth/user-panel-login') ||
      url.includes('/auth/refresh') ||
      url.includes('/auth/logout');

    if (
      error.response?.status === 401 &&
      !originalRequest._retry &&
      !isAuthEndpoint
    ) {
      if (isRefreshing) {
        // Queue this request — wait for ongoing refresh
        return new Promise((resolve, reject) => {
          failedQueue.push({
            resolve: (token: string) => {
              if (originalRequest.headers) {
                originalRequest.headers.Authorization = `Bearer ${token}`;
              }
              resolve(api(originalRequest));
            },
            reject,
          });
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        const accessToken = await refreshAccessToken();

        if (originalRequest.headers) {
          originalRequest.headers.Authorization = `Bearer ${accessToken}`;
        }

        processQueue(null, accessToken);
        return api(originalRequest);
      } catch (refreshError) {
        // BUG-10: always release queued requests, even if refresh token missing
        processQueue(refreshError, null);
        clearTokens();
        redirectToLogin();
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    return Promise.reject(error);
  },
);

// File URL builder - uploads are served from root, not under /api/v1
const BASE_URL = process.env.NEXT_PUBLIC_API_URL?.replace('/api/v1', '') || '';
export const getFileUrl = (url?: string): string => {
  if (!url) return '';
  if (url.startsWith('http')) return url;
  // Remove leading slash to avoid double-slash
  const cleanUrl = url.startsWith('/') ? url.slice(1) : url;
  return `${BASE_URL}/${cleanUrl}`;
};

// Auth API
export const authApi = {
  login: (data: { login: string; password: string }) =>
    api.post('/auth/login', data),
  userPanelLogin: (data: { login: string; password: string }) =>
    api.post('/auth/user-panel-login', data),
  telegramLogin: (data: { initData: string }) =>
    api.post('/auth/telegram-login', data),
  getTelegramLink: () => api.get('/auth/telegram/link'),
  createTelegramLinkCode: () => api.post('/auth/telegram/link-code'),
  createTelegramInvite: (userId: string) =>
    api.post(`/auth/telegram/invite/${userId}`),
  unlinkTelegram: () => api.delete('/auth/telegram/link'),
  logout: (refreshToken: string) => api.post('/auth/logout', { refreshToken }),
  getProfile: () => api.get('/auth/profile'),
  updateProfile: (data: any) => api.put('/auth/profile', data),
  changePassword: (data: { currentPassword: string; newPassword: string }) =>
    api.post('/auth/change-password', data),
  uploadAvatar: (data: FormData) =>
    api.post('/auth/avatar', data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  refreshToken: (refreshToken: string) =>
    api.post('/auth/refresh', { refreshToken }),
  getSessions: () => api.get('/auth/sessions'),
  revokeSession: (id: string) => api.delete(`/auth/sessions/${id}`),
  revokeAllSessions: () => api.delete('/auth/sessions'),
};

// CEO API
export const ceoApi = {
  // Dashboard
  getDashboard: (params?: { period?: string }) =>
    api.get('/ceo/dashboard', { params }),
  getMonthlyBreakdown: (year?: number) =>
    api.get('/ceo/finance/monthly-breakdown', { params: { year } }),
  getOperatorPerformance: (period?: string) =>
    api.get('/ceo/operator-performance', { params: { period } }),
  // Employees
  getEmployees: (params?: any) => api.get('/ceo/employees', { params }),
  getEmployee: (id: string) => api.get(`/ceo/employees/${id}`),
  getEmployeeStats: (id: string) => api.get(`/ceo/employees/${id}/stats`),
  sendMessageToEmployee: (
    id: string,
    data: { title: string; message: string },
  ) => api.post(`/ceo/employees/${id}/message`, data),
  createEmployee: (data: any) => api.post('/ceo/employees', data),
  updateEmployee: (id: string, data: any) =>
    api.put(`/ceo/employees/${id}`, data),
  deleteEmployee: (id: string) => api.delete(`/ceo/employees/${id}`),
  setSalary: (id: string, salary: number) =>
    api.patch(`/ceo/employees/${id}/salary`, { salary }),

  // Leads
  getLeads: (params?: any) => api.get('/ceo/leads', { params }),
  getLeadDetails: (id: string) => api.get(`/ceo/leads/${id}`),

  // Finance
  getExpenses: (params?: any) => api.get('/ceo/expenses', { params }),
  createExpense: (data: any) => api.post('/ceo/expenses', data),
  updateExpense: (id: string, data: any) => api.put(`/ceo/expenses/${id}`, data),
  deleteExpense: (id: string) => api.delete(`/ceo/expenses/${id}`),
  getIncomes: (params?: any) => api.get('/ceo/incomes', { params }),
  createIncome: (data: any) => api.post('/ceo/incomes', data),
  updateIncome: (id: string, data: any) => api.put(`/ceo/incomes/${id}`, data),
  deleteIncome: (id: string) => api.delete(`/ceo/incomes/${id}`),
  getFinanceReport: (params?: any) =>
    api.get('/ceo/finance/report', { params }),

  // KPI & Analytics
  getKpiData: (params?: any) => api.get('/ceo/kpi', { params }),
  getOperatorKpi: (params?: any) => api.get('/ceo/kpi/operators', { params }),
  getRopKpi: (params?: any) => api.get('/ceo/kpi/rops', { params }),
  getAdminKpi: (params?: any) => api.get('/ceo/kpi/admins', { params }),
  getRopKpiSettings: () => api.get('/ceo/kpi/settings'),
  updateRopKpiSettings: (ropId: string, data: any) =>
    api.put(`/ceo/kpi/settings/${ropId}`, data),
  getLeadAnalytics: (params?: any) =>
    api.get('/ceo/analytics/leads', { params }),
  getEmployeeAnalytics: (params?: any) =>
    api.get('/ceo/analytics/employees', { params }),

  // Reports
  getReports: (params?: any) => api.get('/ceo/reports', { params }),
  getReportsEnhanced: (params?: any) =>
    api.get('/ceo/reports/enhanced', { params }),
  exportReport: (type: string, params?: any) =>
    api.get(`/ceo/reports/export/${type}`, { params, responseType: 'blob' }),

  // Other
  broadcastNotification: (data: any) =>
    api.post('/ceo/notifications/broadcast', data),
  getActivityLogs: (params?: any) => api.get('/ceo/activity-logs', { params }),
  getOrganizationTree: () => api.get('/ceo/organization/tree'),

  // Reminders
  getReminders: () => api.get('/ceo/reminders'),
  createReminder: (data: any) => api.post('/ceo/reminders', data),
  completeReminder: (id: string) => api.put(`/ceo/reminders/${id}/complete`),
  deleteReminder: (id: string) => api.delete(`/ceo/reminders/${id}`),

  // Operators
  getOperators: (params?: any) => api.get('/ceo/operators', { params }),
  getOperatorDetail: (id: string) => api.get(`/ceo/operators/${id}`),
  createTaskForOperator: (operatorId: string, data: any) =>
    api.post(`/ceo/operators/${operatorId}/tasks`, data),
  sendNotificationToOperator: (operatorId: string, data: any) =>
    api.post(`/ceo/operators/${operatorId}/notifications`, data),

  // Countries
  getCountries: () => api.get('/ceo/countries'),

  // Staff list (for filters)
  getStaffList: () => api.get('/ceo/staff-list'),

  // Enhanced endpoints
  getEmployeesEnhanced: (params?: any) =>
    api.get('/ceo/employees-enhanced', { params }),
  getOperatorsEnhanced: (params?: any) =>
    api.get('/ceo/operators-enhanced', { params }),
  getOperatorDetailFull: (id: string, params?: any) =>
    api.get(`/ceo/operators/${id}/full`, { params }),

  // Tasks
  getTasks: (params?: any) => api.get('/ceo/tasks', { params }),
  getTaskDetail: (id: string) => api.get(`/ceo/tasks/${id}`),
  updateTaskStatus: (id: string, status: string) =>
    api.put(`/ceo/tasks/${id}/status`, { status }),

  // Notifications
  getNotifications: (params?: any) => api.get('/ceo/notifications', { params }),
  markNotificationRead: (id: string) =>
    api.put(`/ceo/notifications/${id}/read`),
  markAllNotificationsRead: () => api.put('/ceo/notifications/read-all'),
};

// ROP API
export const ropApi = {
  // Dashboard
  getDashboard: (params?: { period?: string; customDate?: string }) =>
    api.get('/rop/dashboard', { params }),
  getStats: () => api.get('/rop/dashboard'),

  // Leads
  getLeads: (params?: any) => api.get('/rop/leads', { params }),
  getLeadDetails: (id: string) => api.get(`/rop/leads/${id}`),
  assignToOperator: (leadId: string, operatorId: string) =>
    api.put(`/rop/leads/${leadId}/assign-operator`, { operatorId }),
  autoDistributeLeads: () => api.post('/rop/leads/auto-distribute'),
  updateLeadStatus: (
    leadId: string,
    data: { status: string; comment?: string },
  ) => api.put(`/rop/leads/${leadId}/update-status`, data),
  uploadCheckImage: (leadId: string, data: FormData) =>
    api.post(`/rop/leads/${leadId}/check-image`, data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  // Rad etilgan ustundagi leadlarni butunlay o'chirish.
  // leadIds berilmasa — barcha rad etilgan leadlar o'chiriladi.
  deleteRejectedLeads: (leadIds?: string[]) =>
    api.delete('/rop/leads/rejected', { data: { leadIds } }),

  // Operators
  getOperators: (params?: any) => api.get('/rop/operators', { params }),
  getSipLines: () => api.get('/rop/sip-lines'),
  getOperator: (id: string) => api.get(`/rop/operators/${id}`),
  getOperatorDetail: (id: string, params?: any) => api.get(`/rop/operators/${id}/detail`, { params }),
  getOperatorLeads: (id: string, params?: any) => api.get(`/rop/operators/${id}/leads`, { params }),
  createOperator: (data: any) => api.post('/rop/operators', data),
  updateOperator: (id: string, data: any) =>
    api.put(`/rop/operators/${id}`, data),
  deleteOperator: (id: string) => api.delete(`/rop/operators/${id}`),
  getOperatorKpi: (id: string) => api.get(`/rop/operators/${id}/kpi`),
  getOperatorSalaryHistory: (id: string) => api.get(`/rop/operators/${id}/salary-history`),
  // Operator task & notification
  createTaskForOperator: (operatorId: string, data: any) =>
    api.post(`/rop/operators/${operatorId}/tasks`, data),
  getTasksForOperator: (operatorId: string) =>
    api.get(`/rop/operators/${operatorId}/tasks`),
  sendNotificationToOperator: (operatorId: string, data: any) =>
    api.post(`/rop/operators/${operatorId}/notifications`, data),

  // KPI Settings
  getKpiSettings: () => api.get('/rop/kpi-settings'),
  updateKpiSettings: (data: any) => api.put('/rop/kpi-settings', data),

  // Vacancies
  getVacancies: (params?: any) => api.get('/rop/vacancies', { params }),
  getVacancy: (id: string) => api.get(`/rop/vacancies/${id}`),
  createVacancy: (data: any) => api.post('/rop/vacancies', data),
  updateVacancy: (id: string, data: any) =>
    api.put(`/rop/vacancies/${id}`, data),
  deleteVacancy: (id: string) => api.delete(`/rop/vacancies/${id}`),

  // Links (vacancy-links)
  getLinks: (params?: any) => api.get('/rop/vacancy-links', { params }),
  generateLink: (data: any) => api.post('/rop/vacancy-links', data),
  getLinkStats: (linkId: string) =>
    api.get(`/rop/vacancy-links/${linkId}/stats`),
  toggleLink: (linkId: string) =>
    api.put(`/rop/vacancy-links/${linkId}/toggle`),
  deleteLink: (id: string) => api.delete(`/rop/vacancy-links/${id}`),

  // Calls
  getCalls: (params?: any) => api.get('/rop/calls', { params }),
  getCallDetails: (id: string) => api.get(`/rop/calls/${id}`),
  getCallStats: () => api.get('/rop/calls/stats'),

  // Notifications
  sendNotification: (data: any) => api.post('/rop/notifications', data),
  getNotifications: () => api.get('/rop/notifications'),
  markNotificationRead: (id: string) =>
    api.put(`/rop/notifications/${id}/read`),
  markAllNotificationsRead: () => api.put('/rop/notifications/read-all'),

  // Tasks
  getTasks: (params?: any) => api.get('/rop/tasks', { params }),
  getTask: (id: string) => api.get(`/rop/tasks/${id}`),
  updateTaskStatus: (id: string, data: any) =>
    api.put(`/rop/tasks/${id}/status`, data),

  // Reminders
  getReminders: () => api.get('/rop/reminders'),
  createReminder: (data: any) => api.post('/rop/reminders', data),
  updateReminder: (id: string, data: any) =>
    api.put(`/rop/reminders/${id}`, data),
  deleteReminder: (id: string) => api.delete(`/rop/reminders/${id}`),
  completeReminder: (id: string) => api.put(`/rop/reminders/${id}/complete`),

  // Reports
  getReports: (params?: any) => api.get('/rop/reports', { params }),
  getStatistics: (params?: any) => api.get('/rop/statistics', { params }),

  // Admins
  getAdmins: () => api.get('/rop/admins'),
  createAdmin: (data: any) => api.post('/rop/admins', data),
  updateAdmin: (id: string, data: any) => api.put(`/rop/admins/${id}`, data),
  deleteAdmin: (id: string) => api.delete(`/rop/admins/${id}`),
  assignToAdmin: (leadId: string, adminId: string) =>
    api.put(`/rop/leads/${leadId}/assign-admin`, { adminId }),

  // Countries & Jobs
  getCountries: () => api.get('/rop/countries'),
  getJobs: (countryId?: string) =>
    api.get('/rop/jobs', { params: countryId ? { countryId } : {} }),
  createJob: (data: { title: string; countryId: string }) =>
    api.post('/rop/jobs', data),

  // Categories
  getCategories: () => api.get('/rop/categories'),
  createCategory: (data: {
    name: string;
    color?: string;
    icon?: string;
    sortOrder?: number;
  }) => api.post('/rop/categories', data),
  updateCategory: (
    id: string,
    data: { name?: string; color?: string; icon?: string; sortOrder?: number },
  ) => api.put(`/rop/categories/${id}`, data),
  deleteCategory: (id: string) => api.delete(`/rop/categories/${id}`),
  assignCategory: (leadId: string, categoryId: string | null) =>
    api.put(`/rop/leads/${leadId}/category`, { categoryId }),

  // User Panels
  getUserPanels: (params?: any) => api.get('/rop/user-panels', { params }),
  impersonateUserPanel: (id: string) =>
    api.post(`/rop/user-panels/${id}/impersonate`),
};

// Admin API
export const adminApi = {
  // Dashboard
  getDashboard: (params?: { period?: string; filter?: string }) =>
    api.get('/admin/dashboard', { params }),
  getStats: () => api.get('/admin/dashboard'),

  // Leads
  getLeads: (params?: any) => api.get('/admin/leads', { params }),
  getLeadDetails: (id: string) => api.get(`/admin/leads/${id}`),
  updateLead: (id: string, data: any) =>
    api.put(`/admin/leads/${id}/edit`, data),
  updateLeadStatus: (id: string, data: any) =>
    api.put(`/admin/leads/${id}/status`, data),
  updatePaymentPercent: (id: string, data: { paymentPercent: number; depositAmount?: number; paymentDate?: string }) =>
    api.put(`/admin/leads/${id}/payment-percent`, data),

  // Notes
  addNote: (leadId: string, content: string) =>
    api.post(`/admin/leads/${leadId}/notes`, { content }),

  // Admin Manual Leads (admin o'zi yaratgan)
  createManualLead: (data: any) => api.post('/admin/leads/manual', data),
  updateManualLead: (id: string, data: any) =>
    api.put(`/admin/leads/manual/${id}`, data),
  deleteManualLead: (id: string) => api.delete(`/admin/leads/manual/${id}`),
  getManualLeadDetails: (id: string) => api.get(`/admin/leads/manual/${id}`),

  // User Panels
  getUserPanels: (params?: any) => api.get('/admin/user-panels', { params }),
  getUserPanel: (id: string) => api.get(`/admin/user-panels/${id}`),
  createUserPanel: (data: any) => api.post('/admin/user-panels', data),
  resetUserPanelPassword: (id: string) =>
    api.post(`/admin/user-panels/${id}/reset-password`),
  updateUserPanel: (id: string, data: any) =>
    api.put(`/admin/user-panels/${id}`, data),
  deleteUserPanel: (id: string) => api.delete(`/admin/user-panels/${id}`),

  // ROPs
  getRops: (params?: any) => api.get('/admin/rops', { params }),
  getRop: (id: string) => api.get(`/admin/rops/${id}/detail`),
  createRop: (data: any) => api.post('/admin/rops', data),
  updateRop: (id: string, data: any) => api.put(`/admin/rops/${id}`, data),
  deleteRop: (id: string) => api.delete(`/admin/rops/${id}`),
  getRopStats: (id: string) => api.get(`/admin/rops/${id}/stats`),

  // Countries
  getCountries: (params?: any) => api.get('/admin/countries', { params }),
  getCountry: (id: string) => api.get(`/admin/countries/${id}`),
  createCountry: (data: any) => api.post('/admin/countries', data),
  updateCountry: (id: string, data: any) =>
    api.put(`/admin/countries/${id}`, data),
  deleteCountry: (id: string) => api.delete(`/admin/countries/${id}`),

  // Jobs/Vacancies
  getJobs: (params?: any) => api.get('/admin/jobs', { params }),
  getJob: (id: string) => api.get(`/admin/jobs/${id}`),
  createJob: (data: any) => api.post('/admin/jobs', data),
  updateJob: (id: string, data: any) => api.put(`/admin/jobs/${id}`, data),
  deleteJob: (id: string) => api.delete(`/admin/jobs/${id}`),

  // Job Types (Ish turlari)
  getJobTypes: (jobId: string) => api.get(`/admin/jobs/${jobId}/job-types`),
  createJobType: (jobId: string, data: any) =>
    api.post(`/admin/jobs/${jobId}/job-types`, data),
  updateJobType: (id: string, data: any) =>
    api.put(`/admin/job-types/${id}`, data),
  deleteJobType: (id: string) => api.delete(`/admin/job-types/${id}`),

  // Questionnaires
  getQuestionnaires: (params?: any) =>
    api.get('/admin/questionnaires', { params }),
  getQuestionnaire: (id: string) => api.get(`/admin/questionnaires/${id}`),
  createQuestionnaire: (data: any) => api.post('/admin/questionnaires', data),
  updateQuestionnaire: (id: string, data: any) =>
    api.put(`/admin/questionnaires/${id}`, data),
  deleteQuestionnaire: (id: string) =>
    api.delete(`/admin/questionnaires/${id}`),

  // Reminders
  getReminders: (params?: any) => api.get('/admin/reminders', { params }),
  getReminder: (id: string) => api.get(`/admin/reminders/${id}`),
  createReminder: (data: any) => api.post('/admin/reminders', data),
  updateReminder: (id: string, data: any) =>
    api.put(`/admin/reminders/${id}`, data),
  deleteReminder: (id: string) => api.delete(`/admin/reminders/${id}`),
  completeReminder: (id: string) => api.put(`/admin/reminders/${id}/complete`),

  // Analytics
  getAnalytics: (params?: {
    dateFrom?: string;
    dateTo?: string;
    groupBy?: string;
  }) => api.get('/admin/analytics', { params }),

  // Notifications
  getNotifications: () => api.get('/admin/notifications'),
  markNotificationRead: (id: string) =>
    api.put(`/admin/notifications/${id}/read`),
  markAllNotificationsRead: () => api.put('/admin/notifications/read-all'),
  deleteNotification: (id: string) => api.delete(`/admin/notifications/${id}`),
  deleteAllNotifications: () => api.delete('/admin/notifications'),

  // Document Templates (для lead / user panel)
  getLeadDocuments: (leadId: string) =>
    api.get(`/admin/leads/${leadId}/documents`),
  uploadLeadDocument: (leadId: string, data: FormData) =>
    api.post(`/admin/leads/${leadId}/documents`, data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  deleteLeadDocument: (leadId: string, docId: string) =>
    api.delete(`/admin/leads/${leadId}/documents/${docId}`),
  getLeadTemplates: (leadId: string) =>
    api.get(`/admin/leads/${leadId}/templates`),
  uploadLeadTemplate: (leadId: string, data: FormData) =>
    api.post(`/admin/leads/${leadId}/templates`, data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  deleteLeadTemplate: (leadId: string, templateId: string) =>
    api.delete(`/admin/leads/${leadId}/templates/${templateId}`),

  // Required Document Types (admin manages required doc types for user panel)
  getDocumentTypes: () => api.get('/admin/document-types'),
  createDocumentType: (data: FormData) =>
    api.post('/admin/document-types', data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  updateDocumentType: (id: string, data: FormData) =>
    api.put(`/admin/document-types/${id}`, data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  deleteDocumentType: (id: string) => api.delete(`/admin/document-types/${id}`),
  uploadDocumentTypeTemplate: (id: string, data: FormData) =>
    api.post(`/admin/document-types/${id}/template`, data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  removeDocumentTypeTemplate: (id: string) =>
    api.delete(`/admin/document-types/${id}/template`),

  // User Document Status
  updateUserDocumentStatus: (
    docId: string,
    data: { status: string; rejectionReason?: string },
  ) => api.put(`/admin/user-documents/${docId}/status`, data),

  // Tasks (admin → ROP)
  createTask: (data: any) => api.post('/admin/tasks', data),
  getTasks: (params?: any) => api.get('/admin/tasks', { params }),

  // Kanban Stages (sub-stages)
  getKanbanStages: () => api.get('/admin/kanban-stages'),
  createKanbanStage: (data: any) => api.post('/admin/kanban-stages', data),
  updateKanbanStage: (id: string, data: any) =>
    api.put(`/admin/kanban-stages/${id}`, data),
  deleteKanbanStage: (id: string) => api.delete(`/admin/kanban-stages/${id}`),
  reorderKanbanStages: (stages: { id: string; position: number }[]) =>
    api.put('/admin/kanban-stages/reorder', { stages }),

  // Lead sub-stage
  updateLeadStage: (leadId: string, stageSlug: string | null) =>
    api.put(`/admin/leads/${leadId}/stage`, { stageSlug }),

  // Messaging
  getConversations: () => api.get('/admin/messages/conversations'),
  getTotalUnreadCount: () => api.get('/admin/messages/unread-count'),
  getUserPanelMessages: (userPanelId: string) =>
    api.get(`/admin/messages/${userPanelId}`),
  sendMessageToUserPanel: (
    userPanelId: string,
    data: { message: string; attachmentUrl?: string },
  ) => api.post(`/admin/messages/${userPanelId}`, data),
  markMessageRead: (id: string) => api.patch(`/admin/messages/${id}/read`),
  deleteConversation: (userPanelId: string) =>
    api.delete(`/admin/messages/${userPanelId}`),
  uploadChatFile: (data: FormData) =>
    api.post('/admin/messages/upload/file', data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
};

// Operator API
export const operatorApi = {
  // Dashboard
  getDashboard: (params?: { period?: string; customDate?: string }) =>
    api.get('/operator/dashboard', { params }),

  // Stats
  getMyStats: () => api.get('/operator/stats'),

  // Leads
  getLeads: (params?: any) => api.get('/operator/leads', { params }),
  getLeadDetails: (id: string) => api.get(`/operator/leads/${id}`),
  getLead: (id: string) => api.get(`/operator/leads/${id}`),
  createLead: (data: any) => api.post('/operator/leads/manual', data),
  updateLeadStatus: (id: string, data: any) =>
    api.put(`/operator/leads/${id}/status`, data),
  editLead: (id: string, data: any) =>
    api.put(`/operator/leads/${id}/edit`, data),
  getReprocessLeads: () => api.get('/operator/leads/reprocess'),

  // Callbacks
  getCallbacks: (params?: any) => api.get('/operator/callbacks', { params }),

  // Documents
  getDocuments: (params?: any) => api.get('/operator/documents', { params }),
  getDocument: (id: string) => api.get(`/operator/documents/${id}`),
  reviewDocument: (id: string, data: any) =>
    api.put(`/operator/documents/${id}/review`, data),
  uploadDocument: (leadId: string, data: FormData) =>
    api.post(`/operator/leads/${leadId}/documents`, data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  getLeadDocuments: (leadId: string) =>
    api.get(`/operator/leads/${leadId}/documents`),

  // Payments
  getPayments: (params?: any) => api.get('/operator/payments', { params }),
  getPayment: (id: string) => api.get(`/operator/payments/${id}`),
  confirmPayment: (id: string, data: any) =>
    api.put(`/operator/payments/${id}/confirm`, data),
  rejectPayment: (id: string, data: any) =>
    api.put(`/operator/payments/${id}/reject`, data),

  // KPI
  getKpi: () => api.get('/operator/kpi'),
  getKpiDetails: (params?: any) => api.get('/operator/kpi/details', { params }),
  getSalaryHistory: () => api.get('/operator/salary-history'),
  getSuccessLeads: (params?: any) =>
    api.get('/operator/success-leads', { params }),

  // Reminders
  getReminders: (params?: any) => api.get('/operator/reminders', { params }),
  createReminder: (data: any) => api.post('/operator/reminders', data),
  deleteReminder: (id: string) => api.delete(`/operator/reminders/${id}`),
  completeReminder: (id: string) =>
    api.put(`/operator/reminders/${id}/complete`),

  // Notifications
  getNotifications: () => api.get('/operator/notifications'),
  markNotificationRead: (id: string) =>
    api.put(`/operator/notifications/${id}/read`),
  markAllNotificationsRead: () => api.put('/operator/notifications/read-all'),

  // Check image
  uploadCheckImage: (leadId: string, data: FormData) =>
    api.post(`/operator/leads/${leadId}/check-image`, data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),

  // Notes
  addNote: (leadId: string, data: any) =>
    api.post(`/operator/leads/${leadId}/notes`, data),
  getLeadNotes: (leadId: string) => api.get(`/operator/leads/${leadId}/notes`),

  // Payments
  acceptPayment: (leadId: string, data: any) =>
    api.post(`/operator/leads/${leadId}/payment`, data),

  // SIP / Asterisk
  getSipTrunkStatus: () => api.get('/asterisk/sip-status'),

  // Countries (admin yaratgan davlatlar)
  getCountries: () => api.get('/operator/countries'),
};

// User Panel API (for USER role)
export const userApi = {
  // Dashboard
  getDashboard: () => api.get('/user-panel/dashboard'),
  getStatus: () => api.get('/user-panel/status'),

  // Profile
  getProfile: () => api.get('/user-panel/profile'),
  updateProfile: (data: any) => api.put('/user-panel/profile', data),
  changePassword: (data: { currentPassword: string; newPassword: string }) =>
    api.post('/user-panel/change-password', data),

  // Documents
  getDocuments: () => api.get('/user-panel/documents'),
  getRequiredDocuments: () => api.get('/user-panel/documents/required'),
  getTemplateDocuments: () => api.get('/user-panel/documents/templates'),
  uploadDocument: (data: FormData) =>
    api.post('/user-panel/documents/upload', data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  deleteDocument: (id: string) => api.delete(`/user-panel/documents/${id}`),

  // Progress
  getProgress: () => api.get('/user-panel/progress'),

  // Questionnaires
  getQuestionnaires: () => api.get('/user-panel/questionnaires'),
  getQuestionnaireDetails: (id: string) =>
    api.get(`/user-panel/questionnaires/${id}`),
  submitQuestionnaire: (id: string, data: any) =>
    api.post(`/user-panel/questionnaires/${id}/submit`, data),

  // Messages
  getMessages: (params?: { before?: string; limit?: number }) =>
    api.get('/user-panel/messages', { params }),
  sendMessage: (data: any) => api.post('/user-panel/messages', data),
  markMessageRead: (id: string) => api.patch(`/user-panel/messages/${id}/read`),
  uploadChatFile: (data: FormData) =>
    api.post('/user-panel/messages/upload', data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),

  // Notifications
  getNotifications: () => api.get('/user-panel/notifications'),
  markNotificationRead: (id: string) =>
    api.patch(`/user-panel/notifications/${id}/read`),
  markAllNotificationsRead: () =>
    api.patch('/user-panel/notifications/read-all'),
  deleteNotification: (id: string) =>
    api.delete(`/user-panel/notifications/${id}`),
  deleteMessageNotifications: () =>
    api.delete('/user-panel/notifications/messages'),

  // Payments
  getPayments: () => api.get('/user-panel/payments'),
  getPaymentSummary: () => api.get('/user-panel/payments/summary'),
};

// Public API
export const publicApi = {
  getFormConfig: async () => {
    const res = await api.get('/public/apply/config');
    return res.data;
  },
  getJobsByCountry: async (countryId: string) => {
    const res = await api.get(`/public/jobs/${countryId}`);
    return res.data;
  },
  getQuestionnaires: async (jobId: string) => {
    const res = await api.get(`/public/questionnaires/${jobId}`);
    return res.data;
  },
  submitLead: async (data: any) => {
    const res = await api.post('/public/apply', data);
    return res.data;
  },
  checkStatus: async (params: { phone: string; passportNumber: string }) => {
    const res = await api.get('/public/check-status', { params });
    return res.data;
  },

  // Vacancy link (apply/:code)
  getVacancyLinkConfig: async (code: string) => {
    const res = await api.get(`/public/apply/${code}`);
    return res.data;
  },
  submitVacancyLink: async (code: string, data: any) => {
    const res = await api.post(`/public/apply/${code}`, data);
    return res.data;
  },
};

export default api;

// Asterisk VoIP API
export const asteriskApi = {
  // Status & Monitoring
  getStatus: () => api.get('/asterisk/status'),
  getLogs: (count = 200) => api.get('/asterisk/logs', { params: { count } }),
  clearLogs: () => api.post('/asterisk/logs/clear'),
  reconnect: () => api.post('/asterisk/reconnect'),
  getEndpoints: () => api.get('/asterisk/endpoints'),
  getEndpointDetail: (name: string) => api.get(`/asterisk/endpoints/${name}`),
  getAorStatus: (name: string) => api.get(`/asterisk/aors/${name}`),
  getRegistrations: () => api.get('/asterisk/registrations'),
  getTransports: () => api.get('/asterisk/transports'),
  getActiveChannels: () => api.get('/asterisk/channels'),

  // Qualify
  qualifyAor: (name: string) => api.post(`/asterisk/qualify/${name}`),

  // SIP Logger
  toggleSipLogger: (enable: boolean) =>
    api.post('/asterisk/sip-logger', { enable }),

  // Call
  originateCall: (
    from: string,
    to: string,
    trunk?: string,
    leadId?: string,
    leadName?: string,
    webrtc?: boolean,
    type?: 'incoming' | 'outgoing',
    contact?: string,
  ) =>
    api.post('/asterisk/call', {
      from,
      to,
      trunk,
      leadId,
      leadName,
      webrtc,
      type,
      contact,
    }),

  // WebRTC config
  getWebRTCConfig: () => api.get('/asterisk/webrtc-config'),
  getWebRTCStatus: () => api.get('/asterisk/webrtc-status'),

  // Call Records
  completeCall: (
    callId: string,
    data: { status?: string; comment?: string; duration?: number },
  ) => api.post(`/asterisk/calls/${callId}/complete`, data),
  addCallComment: (callId: string, comment: string) =>
    api.put(`/asterisk/calls/${callId}/comment`, { comment }),
  getRecentCalls: (params?: {
    page?: number;
    limit?: number;
    operatorId?: string;
    status?: string;
    type?: string;
    search?: string;
    dateFilter?: string;
  }) => api.get('/asterisk/calls/recent', { params }),
  getCallStats: (operatorId?: string, dateFilter?: string) =>
    api.get('/asterisk/calls/stats', { params: { operatorId, dateFilter } }),
  getCallsByLead: (leadId: string) => api.get(`/asterisk/calls/lead/${leadId}`),
  getCallDetail: (callId: string) => api.get(`/asterisk/calls/${callId}`),

  // Missed calls
  getMissedCalls: (params?: {
    page?: number;
    limit?: number;
    callbackStatus?: string;
    dateFilter?: string;
  }) => api.get('/asterisk/calls/missed', { params }),
  markCallbackDone: (callId: string) =>
    api.post(`/asterisk/calls/${callId}/callback-done`),

  // Lead lookup by phone
  lookupLead: (phone: string) =>
    api.get('/asterisk/lookup-lead', { params: { phone } }),

  // Recordings
  listRecordings: (params?: { date?: string; search?: string }) =>
    api.get('/asterisk/recordings/list', { params }),
  getRecordingForCall: (callId: string) =>
    api.get(`/asterisk/recordings/call/${callId}`),
  getRecordingUrl: (filename: string) => {
    const token =
      typeof window !== 'undefined'
        ? localStorage.getItem('access_token') ||
          sessionStorage.getItem('access_token')
        : null;
    const base = `/api/v1/asterisk/recordings/play/${encodeURIComponent(filename)}`;
    return token ? `${base}?token=${encodeURIComponent(token)}` : base;
  },

  // Diagnostics
  getTrunkDiagnostics: () => api.get('/asterisk/diagnostics/trunk'),
  executeCommand: (command: string) =>
    api.post('/asterisk/diagnostics/command', { command }),

  // Config
  getPjsipConfig: () => api.get('/asterisk/config/pjsip'),
  getExtensionsConfig: () => api.get('/asterisk/config/extensions'),
  deployDefaultConfig: () => api.post('/asterisk/config/deploy-default'),
  deployConfig: (data?: {
    trunk: {
      providerIp: string;
      providerPort: number;
      asteriskIp: string;
      asteriskPort: number;
      transport: string;
      codecs: string[];
      trunkName: string;
      contextInbound: string;
    };
    extensions: {
      name: string;
      username: string;
      password: string;
      callerid: string;
      codecs: string[];
      maxContacts: number;
    }[];
  }) =>
    data
      ? api.post('/asterisk/config/deploy', data)
      : api.post('/asterisk/config/deploy-default'),
  deployDialplan: (trunkName?: string, defaultExtension?: string) =>
    api.post('/asterisk/config/deploy-dialplan', {
      trunkName: trunkName || 'uztelecom',
      defaultExtension: defaultExtension || 'operator1',
    }),

  // Reload
  reloadPjsip: () => api.post('/asterisk/reload/pjsip'),
  reloadDialplan: () => api.post('/asterisk/reload/dialplan'),
  restartAsterisk: () => api.post('/asterisk/restart'),

  // Debug
  getDebugSettings: () => api.get('/asterisk/debug/settings'),
};
