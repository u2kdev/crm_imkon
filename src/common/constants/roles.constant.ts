export enum Role {
  CEO = 'ceo',
  ROP = 'rop',
  ADMIN = 'admin',
  OPERATOR = 'operator',
  USER = 'user',
}

export const ROLE_HIERARCHY: Record<Role, Role[]> = {
  [Role.CEO]: [Role.ADMIN, Role.ROP, Role.OPERATOR],
  [Role.ADMIN]: [Role.ROP, Role.OPERATOR],
  [Role.ROP]: [Role.OPERATOR],
  [Role.OPERATOR]: [],
  [Role.USER]: [],
};

export const ROLE_NAMES: Record<Role, string> = {
  [Role.CEO]: 'Bosh direktor',
  [Role.ROP]: "ROP (Savdo bo'limi boshlig'i)",
  [Role.ADMIN]: 'Administrator',
  [Role.OPERATOR]: 'Operator',
  [Role.USER]: 'Mijoz',
};

export const ROLE_PERMISSIONS: Record<Role, string[]> = {
  [Role.CEO]: [
    'view_all_leads',
    'view_all_employees',
    'view_financial_reports',
    'set_salary',
    'assign_tasks',
    'full_system_access',
  ],
  [Role.ADMIN]: [
    'manage_rops',
    'manage_leads_final',
    'create_user_panel',
    'manage_countries',
    'manage_jobs',
    'manage_questionnaires',
    'assign_vacancy_tasks',
    'view_reminders',
  ],
  [Role.ROP]: [
    'manage_operators',
    'assign_leads_to_operator',
    'verify_success_leads',
    'assign_leads_to_admin',
    'create_vacancy_links',
    'manage_vacancies',
    'view_operator_kpi',
    'monitor_calls',
    'send_notifications',
  ],
  [Role.OPERATOR]: [
    'view_assigned_leads',
    'update_lead_status',
    'add_notes',
    'upload_documents',
    'accept_payment',
    'schedule_callback',
  ],
  [Role.USER]: [
    'view_own_profile',
    'view_process_status',
    'upload_documents',
    'view_notifications',
    'change_password',
  ],
};
