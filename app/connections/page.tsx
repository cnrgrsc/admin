import { getConnections } from "@/lib/actions/connections";
import ConnectionsClient from "./ConnectionsClient";

export const dynamic = "force-dynamic";

export default async function ConnectionsPage() {
  const connections = await getConnections();
  return <ConnectionsClient initialData={connections} />;
}
