import type { Role } from "../../services/authService";

export type { Role };

/** ERPNext role that grants each Unified UI role (assigned on the ERPNext User form). */
export const ROLE_LABELS: Record<Role, string> = {
  admin: "UCP Admin",
  operations: "UCP Operations",
  marketing: "UCP Marketing",
  approver: "UCP Campaign Approver",
  order_approver: "UCP Order Approver",
  viewer: "UCP Viewer",
};

/** Short names for the header. */
export const ROLE_NAMES: Record<Role, string> = {
  admin: "Admin",
  operations: "Operations",
  marketing: "Marketing",
  approver: "Campaign Approver",
  order_approver: "Order Approver",
  viewer: "Viewer",
};

/** Every signed-in role may look at dashboards. */
export const ALL_ROLES: Role[] = ["admin", "operations", "marketing", "approver", "order_approver", "viewer"];

/** Admin may do everything; otherwise the user needs one of `allowed`. */
export function hasRole(roles: readonly Role[] | undefined, allowed: readonly Role[]): boolean {
  if (!roles) return false;
  return roles.includes("admin") || allowed.some((role) => roles.includes(role));
}

/** "Needs the UCP Operations role" for a disabled action's hint. */
export function needsRole(allowed: readonly Role[]): string {
  const names = allowed.filter((role) => role !== "admin").map((role) => ROLE_LABELS[role]);
  return `Needs the ${names.join(" or ") || ROLE_LABELS.admin} role in ERPNext.`;
}
