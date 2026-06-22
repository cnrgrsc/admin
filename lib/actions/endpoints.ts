"use server";

import { revalidatePath } from "next/cache";
import { randomBytes } from "crypto";
import { prisma } from "@/lib/prisma";
import { decrypt } from "@/lib/encryption";
import { publishInvalidate } from "@/lib/redis";

export async function getEndpoints() {
  return prisma.endpoint.findMany({
    include: { dbConnection: { select: { id: true, name: true, type: true } } },
    orderBy: { createdAt: "desc" },
  });
}

export async function getConnections() {
  return prisma.dbConnection.findMany({
    select: { id: true, name: true, type: true },
    orderBy: { name: "asc" },
  });
}

export async function createEndpoint(data: {
  name: string;
  path: string;
  method: string;
  type: string;
  dbConnectionId?: string | null;
  sqlQuery?: string;
  codeSnippet?: string;
  parameters: unknown[];
  generateApiKey: boolean;
}) {
  const { generateApiKey, ...rest } = data;
  await prisma.endpoint.create({
    data: {
      ...rest,
      path: "/" + rest.path.replace(/^\/+/, ""),
      parameters: rest.parameters as never,
      apiKey: generateApiKey ? randomBytes(24).toString("hex") : null,
    },
  });
  revalidatePath("/endpoints");
}

export async function updateEndpoint(
  id: string,
  data: {
    name: string;
    path: string;
    method: string;
    type: string;
    dbConnectionId?: string | null;
    sqlQuery?: string;
    codeSnippet?: string;
    parameters: unknown[];
    isActive: boolean;
  }
) {
  const endpoint = await prisma.endpoint.update({
    where: { id },
    data: {
      ...data,
      path: "/" + data.path.replace(/^\/+/, ""),
      parameters: data.parameters as never,
    },
  });
  await publishInvalidate(`endpoint:${endpoint.path.toLowerCase()}:${endpoint.method.toUpperCase()}`);
  revalidatePath("/endpoints");
}

export async function deleteEndpoint(id: string) {
  const endpoint = await prisma.endpoint.delete({ where: { id } });
  await publishInvalidate(`endpoint:${endpoint.path.toLowerCase()}:${endpoint.method.toUpperCase()}`);
  revalidatePath("/endpoints");
}

export async function toggleEndpoint(id: string, isActive: boolean) {
  const endpoint = await prisma.endpoint.update({ where: { id }, data: { isActive } });
  await publishInvalidate(`endpoint:${endpoint.path.toLowerCase()}:${endpoint.method.toUpperCase()}`);
  revalidatePath("/endpoints");
}

export async function regenerateApiKey(id: string) {
  const endpoint = await prisma.endpoint.update({
    where: { id },
    data: { apiKey: randomBytes(24).toString("hex") },
  });
  await publishInvalidate(`endpoint:${endpoint.path.toLowerCase()}:${endpoint.method.toUpperCase()}`);
  revalidatePath("/endpoints");
}

// SQL sorguyu kaydetmeden test et — ilk 50 satırı döner
export async function testSqlQuery(
  connectionId: string,
  sql: string,
  params: Record<string, string> = {}
): Promise<{ ok: boolean; rows?: unknown[]; total?: number; error?: string }> {
  try {
    const conn = await prisma.dbConnection.findUniqueOrThrow({ where: { id: connectionId } });
    const password = decrypt(conn.password);

    const res = await fetch(`${process.env.GATEWAY_INTERNAL_URL}/admin-api/sql/test`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: conn.type, host: conn.host, port: conn.port,
        dbName: conn.dbName, username: conn.username,
        password, sqlQuery: sql, parameters: params,
      }),
      cache: "no-store",
    });

    const json = await res.json();
    return res.ok
      ? { ok: true, rows: json.rows, total: json.total }
      : { ok: false, error: json.error };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
}
