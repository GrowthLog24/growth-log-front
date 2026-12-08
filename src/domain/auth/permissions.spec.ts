import { describe, expect, it } from "vitest";
import {
  ADMIN_PERMISSIONS,
  hasAdminPermission,
  type AdminPermissionGroup,
} from "./permissions";

const GROUPS = Object.keys(ADMIN_PERMISSIONS) as AdminPermissionGroup[];
const SHARED_GROUPS = GROUPS.filter((group) => group !== "accounts");

describe("hasAdminPermission", () => {
  it.each(SHARED_GROUPS)("%s 그룹은 admin과 editor에게 열려 있다", (group) => {
    expect(hasAdminPermission("admin", group)).toBe(true);
    expect(hasAdminPermission("editor", group)).toBe(true);
  });

  it.each(GROUPS)("%s 그룹은 viewer에게 닫혀 있다", (group) => {
    expect(hasAdminPermission("viewer", group)).toBe(false);
  });

  it("accounts 그룹은 admin에게만 열려 있다", () => {
    expect(hasAdminPermission("admin", "accounts")).toBe(true);
    expect(hasAdminPermission("editor", "accounts")).toBe(false);
  });

  it("역할이 없으면 거부한다", () => {
    expect(hasAdminPermission(undefined, "content")).toBe(false);
    expect(hasAdminPermission(null, "content")).toBe(false);
  });
});
