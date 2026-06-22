import Link from "next/link";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

export default async function Dashboard() {
  const [connectionCount, endpointCount, activeCount] = await Promise.all([
    prisma.dbConnection.count(),
    prisma.endpoint.count(),
    prisma.endpoint.count({ where: { isActive: true } }),
  ]);

  return (
    <div>
      <h1 className="text-2xl font-bold mb-6">Dashboard</h1>
      <div className="grid grid-cols-3 gap-4 mb-8">
        <Stat label="DB Connections" value={connectionCount} href="/connections" />
        <Stat label="Total Endpoints" value={endpointCount} href="/endpoints" />
        <Stat label="Active Endpoints" value={activeCount} href="/endpoints" />
      </div>
      <div className="flex gap-3">
        <Link href="/connections" className="btn-primary">+ New Connection</Link>
        <Link href="/endpoints" className="btn-primary">+ New Endpoint</Link>
      </div>
    </div>
  );
}

function Stat({ label, value, href }: { label: string; value: number; href: string }) {
  return (
    <Link href={href} className="bg-white rounded-lg border p-5 hover:shadow-md transition-shadow">
      <div className="text-3xl font-bold text-blue-600">{value}</div>
      <div className="text-sm text-gray-500 mt-1">{label}</div>
    </Link>
  );
}
