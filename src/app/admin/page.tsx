import { getPlatformStats } from "@/lib/store";
import { AdminConsole } from "@/components/AdminConsole";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const stats = await getPlatformStats();
  return <AdminConsole storageSummary={stats.storageUsed} />;
}
