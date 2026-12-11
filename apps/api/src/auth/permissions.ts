import type { RoleKey } from '../generated/prisma/enums';

export const PERMISSIONS = [
  'games:read_all', 'games:write', 'games:publish', 'licenses:verify',
  'categories:write', 'reports:read', 'reports:write', 'audit:read', 'users:read',
] as const;
export type Permission = (typeof PERMISSIONS)[number];

const ALL = [...PERMISSIONS];
/** RBAC matrix. Enforced in the backend (PermissionGuard), never only in the UI. */
export const ROLE_PERMISSIONS: Record<RoleKey, readonly Permission[]> = {
  SUPER_ADMIN: ALL,
  ADMIN: ALL,
  GAME_MANAGER: ['games:read_all', 'games:write', 'games:publish', 'licenses:verify', 'categories:write', 'reports:read', 'reports:write'],
  CONTENT_EDITOR: ['games:read_all', 'games:write', 'categories:write'],
  SEO_MANAGER: ['games:read_all', 'games:write'],
  MODERATOR: ['games:read_all', 'reports:read', 'reports:write'],
  MARKETING_MANAGER: ['games:read_all'],
  DEVELOPER: [],
  ANALYST: ['games:read_all', 'reports:read'],
  SUPPORT: ['games:read_all', 'reports:read', 'users:read'],
  PLAYER: [],
};

export function hasPermission(roles: readonly RoleKey[], p: Permission): boolean {
  return roles.some((r) => ROLE_PERMISSIONS[r]?.includes(p));
}

/** Effective permissions for UI hints only; every endpoint still checks on the server. */
export function permissionsFor(roles: readonly RoleKey[]): Permission[] {
  return PERMISSIONS.filter((p) => hasPermission(roles, p));
}
