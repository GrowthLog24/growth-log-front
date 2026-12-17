import { describe, expect, it } from "vitest";
import { ShieldCheck } from "lucide-react";
import { ADMIN_NAV_GROUPS, ADMIN_NAV_HOME, ADMIN_PAGE_TITLES } from "@/shared/constants/admin";
import type { AdminNavGroup } from "@/shared/constants/admin";
import {
  filterAdminNavGroups,
  findActiveAdminNavGroupId,
  getArchivedSectionKey,
  isAdminNavItemActive,
  parseAdminNavOpenState,
  splitArchivedAdminNavItems,
} from "./adminNav";

describe("isAdminNavItemActive", () => {
  it("같은 경로와 하위 경로를 활성으로 본다", () => {
    expect(isAdminNavItemActive("/admin/notices", "/admin/notices")).toBe(true);
    expect(isAdminNavItemActive("/admin/notices/abc/edit", "/admin/notices")).toBe(true);
  });

  it("이름만 비슷한 경로는 활성이 아니다", () => {
    expect(isAdminNavItemActive("/admin/promotion-qr", "/admin/promotion")).toBe(false);
  });

  it("대시보드는 정확히 같을 때만 활성이다", () => {
    expect(isAdminNavItemActive("/admin", "/admin")).toBe(true);
    expect(isAdminNavItemActive("/admin/faqs", "/admin")).toBe(false);
  });
});

describe("filterAdminNavGroups", () => {
  const groups: AdminNavGroup[] = [
    {
      id: "admin-only",
      title: "관리자 전용",
      icon: ShieldCheck,
      items: [{ title: "계정", href: "/admin/accounts", icon: ShieldCheck, roles: ["admin"] }],
    },
    {
      id: "mixed",
      title: "혼합",
      icon: ShieldCheck,
      items: [
        { title: "공개", href: "/admin/a", icon: ShieldCheck },
        { title: "관리자", href: "/admin/b", icon: ShieldCheck, roles: ["admin"] },
      ],
    },
  ];

  it("admin에게는 모든 메뉴를 보여 준다", () => {
    const result = filterAdminNavGroups(groups, "admin");
    expect(result.map((group) => group.items.length)).toEqual([1, 2]);
  });

  it("editor에게는 admin 전용 메뉴를 숨기고, 빈 그룹은 뺀다", () => {
    const result = filterAdminNavGroups(groups, "editor");
    expect(result.map((group) => group.id)).toEqual(["mixed"]);
    expect(result[0].items.map((item) => item.href)).toEqual(["/admin/a"]);
  });

  it("역할이 없으면 roles가 지정된 메뉴를 숨긴다", () => {
    expect(filterAdminNavGroups(groups, undefined).map((group) => group.id)).toEqual(["mixed"]);
  });

  it("원본 그룹을 변경하지 않는다", () => {
    filterAdminNavGroups(groups, "editor");
    expect(groups[1].items).toHaveLength(2);
  });
});

describe("findActiveAdminNavGroupId", () => {
  it("하위 페이지가 속한 그룹을 찾는다", () => {
    expect(findActiveAdminNavGroupId(ADMIN_NAV_GROUPS, "/admin/faqs/create")).toBe("content");
    expect(findActiveAdminNavGroupId(ADMIN_NAV_GROUPS, "/admin/members/abc")).toBe("members");
  });

  it("보관된 메뉴 페이지도 자기 그룹을 찾는다", () => {
    expect(findActiveAdminNavGroupId(ADMIN_NAV_GROUPS, "/admin/hackathon")).toBe("events");
  });

  it("대시보드는 어느 그룹에도 속하지 않는다", () => {
    expect(findActiveAdminNavGroupId(ADMIN_NAV_GROUPS, "/admin")).toBeNull();
  });
});

describe("splitArchivedAdminNavItems", () => {
  it("보관 메뉴를 따로 모으고 순서를 유지한다", () => {
    const items = [
      { title: "a", href: "/admin/a", icon: ShieldCheck },
      { title: "b", href: "/admin/b", icon: ShieldCheck, archived: true },
      { title: "c", href: "/admin/c", icon: ShieldCheck },
      { title: "d", href: "/admin/d", icon: ShieldCheck, archived: true },
    ];
    const { current, archived } = splitArchivedAdminNavItems(items);
    expect(current.map((item) => item.title)).toEqual(["a", "c"]);
    expect(archived.map((item) => item.title)).toEqual(["b", "d"]);
  });

  it("보관 목록 저장 키는 그룹 ID와 겹치지 않는다", () => {
    const ids = ADMIN_NAV_GROUPS.map((group) => group.id);
    for (const id of ids) {
      expect(ids).not.toContain(getArchivedSectionKey(id));
    }
  });
});

describe("parseAdminNavOpenState", () => {
  it("boolean 값만 남긴다", () => {
    expect(parseAdminNavOpenState('{"content":true,"x":"y","members":false}')).toEqual({
      content: true,
      members: false,
    });
  });

  it.each([null, "", "broken", "[]", "null", "1"])("%s 는 빈 객체", (raw) => {
    expect(parseAdminNavOpenState(raw)).toEqual({});
  });
});

describe("ADMIN_NAV_GROUPS", () => {
  const allItems = [ADMIN_NAV_HOME, ...ADMIN_NAV_GROUPS.flatMap((group) => group.items)];

  it("메뉴 경로와 그룹 ID가 겹치지 않는다", () => {
    const hrefs = allItems.map((item) => item.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
    const ids = ADMIN_NAV_GROUPS.map((group) => group.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("모든 메뉴에 페이지 제목이 있다", () => {
    for (const item of allItems) {
      expect(ADMIN_PAGE_TITLES[item.href], item.href).toBeDefined();
    }
  });
});
