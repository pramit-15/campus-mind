import { getRequests, getSubjects } from "@/lib/store";
import { RequestsBoard } from "@/components/RequestsBoard";

export const dynamic = "force-dynamic";

export default async function RequestsPage() {
  const [requests, subjects] = await Promise.all([getRequests(), getSubjects()]);
  return <RequestsBoard initialRequests={requests} subjects={subjects} />;
}
