import { auth } from "@/auth";
import { hasAdminPermission } from "@/domain/auth/permissions";
import { AdminAccountsManager } from "@/presentation/components/admin/accounts/AdminAccountsManager";
import { listAdminAccountsAction } from "../_actions/accounts";

/**
 * 관리자 계정 관리 페이지 (admin 전용)
 *
 * 어드민에 Google 계정으로 로그인할 수 있는 이메일을 추가하고,
 * 역할(관리자/운영진)을 바꾸거나 삭제합니다.
 */
export default async function AdminAccountsPage() {
  const session = await auth();

  if (!hasAdminPermission(session?.user?.role, "accounts")) {
    return (
      <p className="py-12 text-center text-muted-foreground">
        관리자 계정 관리는 관리자(admin) 역할만 사용할 수 있습니다.
      </p>
    );
  }

  const accounts = await listAdminAccountsAction();

  return <AdminAccountsManager accounts={accounts} currentEmail={session?.user?.email ?? ""} />;
}
