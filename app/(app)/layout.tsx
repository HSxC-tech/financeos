import { AppShell } from "@/components/layout/app-shell";
import { requireCurrentUserId } from "@/lib/auth/current-user";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await requireCurrentUserId();
  return <AppShell>{children}</AppShell>;
}
