"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { ConfirmDialog } from "@/presentation/components/admin/common";
import {
  ADMIN_ACCOUNT_ROLES,
  USER_ROLE_LABELS,
  isAdminAccountRole,
  normalizeEmail,
  type AdminAccountRole,
  type AdminAccountSummary,
} from "@/domain/auth/adminAccounts";
import {
  addAdminAccountAction,
  deleteAdminAccountAction,
  updateAdminAccountRoleAction,
  type AccountActionResult,
} from "@/app/admin/_actions/accounts";

interface AdminAccountsManagerProps {
  /** 서버에서 조회한 계정 목록 */
  accounts: AdminAccountSummary[];
  /** 지금 로그인한 관리자 이메일 (본인 행은 변경 불가) */
  currentEmail: string;
}

/** 역할 선택지 설명 */
const ROLE_DESCRIPTIONS: Record<AdminAccountRole, string> = {
  admin: "모든 메뉴 + 관리자 계정 관리",
  editor: "관리자 계정 관리를 제외한 모든 메뉴",
};

/** "2026.12.08" 형식 날짜 */
function formatDate(iso: string | null): string {
  if (!iso) return "-";
  return new Date(iso).toLocaleDateString("ko-KR", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
}

/**
 * 관리자 계정 목록·추가·역할 변경·삭제 화면
 */
export function AdminAccountsManager({ accounts, currentEmail }: AdminAccountsManagerProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [newEmail, setNewEmail] = useState("");
  const [newRole, setNewRole] = useState<AdminAccountRole>("editor");
  const [deleteTarget, setDeleteTarget] = useState<AdminAccountSummary | null>(null);

  const me = normalizeEmail(currentEmail);

  /** Server Action 결과를 알리고, 성공하면 목록을 다시 불러옵니다. */
  const run = (action: () => Promise<AccountActionResult>, successMessage: string, onSuccess?: () => void) => {
    startTransition(async () => {
      try {
        const result = await action();
        if (!result.ok) {
          toast.error(result.error);
          return;
        }
        toast.success(successMessage);
        onSuccess?.();
        router.refresh();
      } catch (error) {
        console.error("Account action failed:", error);
        toast.error("처리에 실패했습니다. 권한을 확인해 주세요.");
      }
    });
  };

  const handleAdd = (event: React.FormEvent) => {
    event.preventDefault();
    if (!newEmail.trim()) {
      toast.error("이메일을 입력해 주세요.");
      return;
    }
    run(() => addAdminAccountAction(newEmail, newRole), "계정을 추가했습니다.", () => {
      setNewEmail("");
      setNewRole("editor");
    });
  };

  const handleRoleChange = (account: AdminAccountSummary, role: string) => {
    if (!isAdminAccountRole(role) || role === account.role) return;
    run(
      () => updateAdminAccountRoleAction(account.email, role),
      `${account.email} 역할을 ${USER_ROLE_LABELS[role]}(으)로 바꿨습니다.`
    );
  };

  const handleDelete = () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    run(() => deleteAdminAccountAction(target.email), "계정을 삭제했습니다.", () =>
      setDeleteTarget(null)
    );
  };

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        여기에 등록된 Google 계정만 어드민에 로그인할 수 있습니다. 이름과 프로필 사진은 첫
        로그인 때 채워집니다.
      </p>

      <Card>
        <CardHeader>
          <CardTitle>계정 추가</CardTitle>
          <CardDescription>로그인에 사용할 Google 계정 이메일을 입력하세요.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleAdd} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-2">
              <Label htmlFor="new-account-email">이메일</Label>
              <Input
                id="new-account-email"
                type="email"
                autoComplete="off"
                placeholder="example@gmail.com"
                value={newEmail}
                onChange={(event) => setNewEmail(event.target.value)}
                disabled={isPending}
              />
            </div>
            <div className="space-y-2 sm:w-56">
              <Label>역할</Label>
              <Select
                value={newRole}
                onValueChange={(value) => isAdminAccountRole(value) && setNewRole(value)}
                disabled={isPending}
              >
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {ADMIN_ACCOUNT_ROLES.map((role) => (
                    <SelectItem key={role} value={role}>
                      {USER_ROLE_LABELS[role]} · {ROLE_DESCRIPTIONS[role]}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button type="submit" disabled={isPending}>
              <Plus className="h-4 w-4" />
              추가
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>등록된 계정 ({accounts.length})</CardTitle>
          <CardDescription>
            본인 계정은 바꿀 수 없습니다. 다른 관리자에게 요청하세요.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {accounts.length === 0 ? (
            <p className="py-8 text-center text-muted-foreground">등록된 계정이 없습니다.</p>
          ) : (
            <div className="overflow-x-auto rounded-md border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>계정</TableHead>
                    <TableHead className="w-44">역할</TableHead>
                    <TableHead className="w-28">등록일</TableHead>
                    <TableHead className="w-16 text-right">삭제</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {accounts.map((account) => {
                    const isMe = normalizeEmail(account.email) === me;
                    return (
                      <TableRow key={account.email}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span className="font-medium">{account.name || "(첫 로그인 전)"}</span>
                            {isMe && <Badge variant="secondary">나</Badge>}
                          </div>
                          <div className="text-xs text-muted-foreground">{account.email}</div>
                        </TableCell>
                        <TableCell>
                          {isMe ? (
                            <span className="text-sm">{USER_ROLE_LABELS[account.role]}</span>
                          ) : (
                            <Select
                              value={account.role}
                              onValueChange={(value) => handleRoleChange(account, value)}
                              disabled={isPending}
                            >
                              <SelectTrigger className="w-full">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {ADMIN_ACCOUNT_ROLES.map((role) => (
                                  <SelectItem key={role} value={role}>
                                    {USER_ROLE_LABELS[role]}
                                  </SelectItem>
                                ))}
                                {!isAdminAccountRole(account.role) && (
                                  <SelectItem value={account.role} disabled>
                                    {USER_ROLE_LABELS[account.role]}
                                  </SelectItem>
                                )}
                              </SelectContent>
                            </Select>
                          )}
                        </TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {formatDate(account.createdAt)}
                        </TableCell>
                        <TableCell className="text-right">
                          {!isMe && (
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`${account.email} 삭제`}
                              onClick={() => setDeleteTarget(account)}
                              disabled={isPending}
                            >
                              <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => !open && setDeleteTarget(null)}
        title="계정 삭제"
        description={`${deleteTarget?.email ?? ""} 계정을 삭제하면 이 계정으로 더 이상 어드민에 로그인할 수 없습니다.`}
        confirmText="삭제"
        variant="destructive"
        loading={isPending}
        onConfirm={handleDelete}
      />
    </div>
  );
}
