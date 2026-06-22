import { getEndpoints, getConnections } from "@/lib/actions/endpoints";
import EndpointsClient from "./EndpointsClient";

export const dynamic = "force-dynamic";

export default async function EndpointsPage() {
  const [endpoints, connections] = await Promise.all([getEndpoints(), getConnections()]);
  return <EndpointsClient initialEndpoints={endpoints as never} connections={connections} />;
}
