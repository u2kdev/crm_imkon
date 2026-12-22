import type { ElementType } from 'react';
import {
  LayoutDashboard,
  Target,
  ClipboardList,
  BellRing,
  Users,
  Headphones,
  Phone,
  PhoneCall,
  TrendingUp,
  DollarSign,
  FileText,
  Bell,
  Settings,
  MessageSquare,
  UserCog,
  Briefcase,
  MapPin,
  FolderOpen,
  FileCheck,
} from 'lucide-react';

export interface MenuItem {
  labelKey: string;
  href: string;
  icon: ElementType;
  badge?: number;
}

export interface MenuGroup {
  titleKey: string;
  items: MenuItem[];
}

/**
 * Single source of truth for role navigation (desktop sidebar + mobile shell).
 * Groups follow the same top-down order for every role:
 * Work → People → Telephony → Analytics → Service.
 */
export const menuGroupsByRole: Record<string, MenuGroup[]> = {
  ceo: [
    {
      titleKey: 'nav_group_main',
      items: [
        { labelKey: 'nav_dashboard', href: '/ceo', icon: LayoutDashboard },
        { labelKey: 'nav_leads', href: '/ceo/leads', icon: Target },
        { labelKey: 'nav_tasks', href: '/ceo/tasks', icon: ClipboardList },
        { labelKey: 'nav_reminders', href: '/ceo/reminders', icon: BellRing },
      ],
    },
    {
      titleKey: 'nav_group_team',
      items: [
        { labelKey: 'nav_employees', href: '/ceo/employees', icon: Users },
        { labelKey: 'nav_operators', href: '/ceo/operators', icon: Headphones },
      ],
    },
    {
      titleKey: 'nav_group_telephony',
      items: [{ labelKey: 'nav_calls', href: '/ceo/calls', icon: Phone }],
    },
    {
      titleKey: 'nav_group_analytics',
      items: [
        { labelKey: 'nav_kpi', href: '/ceo/kpi', icon: TrendingUp },
        { labelKey: 'nav_finance', href: '/ceo/finance', icon: DollarSign },
        { labelKey: 'nav_reports', href: '/ceo/reports', icon: FileText },
      ],
    },
    {
      titleKey: 'nav_group_system',
      items: [
        { labelKey: 'nav_notifications', href: '/ceo/notifications', icon: Bell },
        { labelKey: 'nav_settings', href: '/ceo/settings', icon: Settings },
      ],
    },
  ],
  rop: [
    {
      titleKey: 'nav_group_main',
      items: [
        { labelKey: 'nav_dashboard', href: '/rop', icon: LayoutDashboard },
        { labelKey: 'nav_leads', href: '/rop/leads', icon: Target },
        { labelKey: 'nav_tasks', href: '/rop/tasks', icon: ClipboardList },
        { labelKey: 'nav_reminders', href: '/rop/reminders', icon: BellRing },
      ],
    },
    {
      titleKey: 'nav_group_team',
      items: [
        { labelKey: 'nav_operators', href: '/rop/operators', icon: Headphones },
        { labelKey: 'nav_panels', href: '/rop/user-panels', icon: Users },
        { labelKey: 'nav_admins', href: '/rop/admins', icon: UserCog },
      ],
    },
    {
      titleKey: 'nav_group_telephony',
      items: [{ labelKey: 'nav_calls', href: '/rop/calls', icon: Phone }],
    },
    {
      titleKey: 'nav_group_analytics',
      items: [
        { labelKey: 'nav_kpi', href: '/rop/kpi-settings', icon: TrendingUp },
      ],
    },
    {
      titleKey: 'nav_group_content',
      items: [
        { labelKey: 'nav_vacancies', href: '/rop/vacancies', icon: Briefcase },
        { labelKey: 'nav_links', href: '/rop/links', icon: FileText },
      ],
    },
    {
      titleKey: 'nav_group_system',
      items: [
        { labelKey: 'nav_notifications', href: '/rop/notifications', icon: Bell },
        { labelKey: 'nav_settings', href: '/rop/settings', icon: Settings },
      ],
    },
  ],
  admin: [
    {
      titleKey: 'nav_group_main',
      items: [
        { labelKey: 'nav_dashboard', href: '/admin', icon: LayoutDashboard },
        { labelKey: 'nav_leads', href: '/admin/leads', icon: Target },
        { labelKey: 'nav_tasks', href: '/admin/tasks', icon: ClipboardList },
        { labelKey: 'nav_reminders', href: '/admin/reminders', icon: BellRing },
      ],
    },
    {
      titleKey: 'nav_group_comm',
      items: [
        { labelKey: 'nav_chats', href: '/admin/messages', icon: MessageSquare },
        { labelKey: 'nav_panels', href: '/admin/user-panels', icon: Users },
        { labelKey: 'nav_rops', href: '/admin/rops', icon: UserCog },
      ],
    },
    {
      titleKey: 'nav_group_telephony',
      items: [{ labelKey: 'nav_calls', href: '/admin/voip', icon: Phone }],
    },
    {
      titleKey: 'nav_group_content',
      items: [
        { labelKey: 'nav_doc_types', href: '/admin/document-types', icon: FolderOpen },
        { labelKey: 'nav_questionnaires', href: '/admin/questionnaires', icon: FileText },
        { labelKey: 'nav_countries', href: '/admin/countries', icon: MapPin },
        { labelKey: 'nav_jobs', href: '/admin/jobs', icon: Briefcase },
      ],
    },
    {
      titleKey: 'nav_group_system',
      items: [
        { labelKey: 'nav_notifications', href: '/admin/notifications', icon: Bell },
        { labelKey: 'nav_settings', href: '/admin/settings', icon: Settings },
      ],
    },
  ],
  operator: [
    {
      titleKey: 'nav_group_main',
      items: [
        { labelKey: 'nav_dashboard', href: '/operator', icon: LayoutDashboard },
        { labelKey: 'nav_leads', href: '/operator/leads', icon: Target },
        { labelKey: 'nav_reminders', href: '/operator/reminders', icon: BellRing },
        { labelKey: 'nav_payments', href: '/operator/payments', icon: DollarSign },
        { labelKey: 'nav_documents', href: '/operator/documents', icon: FileText },
      ],
    },
    {
      titleKey: 'nav_group_telephony',
      items: [
        { labelKey: 'nav_calls', href: '/operator/calls', icon: Phone },
        { labelKey: 'nav_callbacks', href: '/operator/callbacks', icon: PhoneCall },
      ],
    },
    {
      titleKey: 'nav_group_analytics',
      items: [{ labelKey: 'nav_kpi', href: '/operator/kpi', icon: TrendingUp }],
    },
    {
      titleKey: 'nav_group_system',
      items: [
        { labelKey: 'nav_notifications', href: '/operator/notifications', icon: Bell },
        { labelKey: 'nav_settings', href: '/operator/settings', icon: Settings },
      ],
    },
  ],
  user: [
    {
      titleKey: 'nav_group_main',
      items: [
        { labelKey: 'nav_dashboard', href: '/user', icon: LayoutDashboard },
        { labelKey: 'nav_progress', href: '/user/progress', icon: FileCheck },
        { labelKey: 'nav_documents', href: '/user/documents', icon: FileText },
        { labelKey: 'nav_payments', href: '/user/payments', icon: DollarSign },
      ],
    },
    {
      titleKey: 'nav_group_comm',
      items: [
        { labelKey: 'nav_messages', href: '/user/messages', icon: MessageSquare },
        { labelKey: 'nav_user_notifications', href: '/user/notifications', icon: Bell },
      ],
    },
    {
      titleKey: 'nav_group_system',
      items: [{ labelKey: 'nav_settings', href: '/user/settings', icon: Settings }],
    },
  ],
};

export function getMenuGroupsForRole(role: string | null | undefined): MenuGroup[] {
  if (role && Object.prototype.hasOwnProperty.call(menuGroupsByRole, role)) {
    return menuGroupsByRole[role];
  }
  return menuGroupsByRole.user;
}

export function getMenuItemsForRole(role: string | null | undefined): MenuItem[] {
  return getMenuGroupsForRole(role).flatMap((group) => group.items);
}

/**
 * Bottom tab bar on mobile stays the same 4 operational tabs per role;
 * every other menu item is available in the "More" sheet.
 */
export const mobilePrimaryHrefsByRole: Record<string, string[]> = {
  ceo: ['/ceo', '/ceo/leads', '/ceo/tasks', '/ceo/reminders'],
  rop: ['/rop', '/rop/leads', '/rop/calls', '/rop/tasks'],
  admin: ['/admin', '/admin/leads', '/admin/tasks', '/admin/reminders'],
  operator: ['/operator', '/operator/leads', '/operator/calls', '/operator/reminders'],
  user: ['/user', '/user/progress', '/user/documents', '/user/payments'],
};

export function getMobileTabsForRole(role: string | null | undefined): {
  allTabs: MenuItem[];
  visibleTabs: MenuItem[];
  moreTabs: MenuItem[];
} {
  const allTabs = getMenuItemsForRole(role);
  const effectiveRole =
    role && Object.prototype.hasOwnProperty.call(menuGroupsByRole, role) ? role : 'user';
  const wanted = mobilePrimaryHrefsByRole[effectiveRole] || [];
  const primary = wanted
    .map((href) => allTabs.find((item) => item.href === href))
    .filter((item): item is MenuItem => Boolean(item));
  const visibleTabs = primary.length ? primary : allTabs.slice(0, 4);
  const moreTabs = allTabs.filter((item) => !visibleTabs.includes(item));
  return { allTabs, visibleTabs, moreTabs };
}
