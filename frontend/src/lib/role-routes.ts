/**
 * Single source of truth for role -> home route mapping and route access.
 * Used by the root redirect (app/page.tsx), the dashboard route guard
 * (app/(dashboard)/layout.tsx) and the login redirect.
 */
export type AppRole = 'ceo' | 'rop' | 'admin' | 'operator' | 'user';

export const ROLE_ROUTES: Record<AppRole, string> = {
  ceo: '/ceo',
  rop: '/rop',
  admin: '/admin',
  operator: '/operator',
  user: '/user',
};

export const ROLE_ALLOWED_PATHS: Record<AppRole, string[]> = {
  ceo: ['/ceo'],
  rop: ['/rop'],
  admin: ['/admin'],
  operator: ['/operator'],
  user: ['/user'],
};

export function getRoleHomePath(
  role: string | null | undefined,
  fallback = '/login',
): string {
  if (role && Object.prototype.hasOwnProperty.call(ROLE_ROUTES, role)) {
    return ROLE_ROUTES[role as AppRole];
  }
  return fallback;
}

export function isPathAllowedForRole(
  role: string | null | undefined,
  pathname: string,
): boolean {
  if (!role || !Object.prototype.hasOwnProperty.call(ROLE_ALLOWED_PATHS, role)) {
    return false;
  }
  const allowed = ROLE_ALLOWED_PATHS[role as AppRole];
  return allowed.some(
    (prefix) => pathname === prefix || pathname.startsWith(prefix + '/'),
  );
}
