"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { encrypt, decrypt } from "@/lib/encryption";
import { publishInvalidate } from "@/lib/redis";

export async function getConnections() {
  const rows = await prisma.dbConnection.findMany({ orderBy: { createdAt: "desc" } });
  return rows.map((r) => ({ ...r, password: "••••••••" }));
}

export async function createConnection(data: {
  name: string; type: string; host: string;
  port: number; dbName: string; username: string; password: string;
}) {
  await prisma.dbConnection.create({ data: { ...data, password: encrypt(data.password) } });
  revalidatePath("/connections");
}

export async function updateConnection(id: string, data: {
  name: string; type: string; host: string;
  port: number; dbName: string; username: string; password?: string;
}) {
  const existing = await prisma.dbConnection.findUniqueOrThrow({ where: { id } });
  await prisma.dbConnection.update({
    where: { id },
    data: { ...data, password: data.password ? encrypt(data.password) : existing.password },
  });
  await publishInvalidate(`conn:${id}`);
  revalidatePath("/connections");
}

export async function deleteConnection(id: string) {
  await prisma.dbConnection.delete({ where: { id } });
  await publishInvalidate(`conn:${id}`);
  revalidatePath("/connections");
}

// Kaydetmeden önce form bilgileriyle anlık test
export async function testConnectionDetails(data: {
  type: string; host: string; port: number;
  dbName: string; username: string; password: string;
}): Promise<{ ok: boolean; message: string }> {
  try {
    const res = await fetch(`${process.env.GATEWAY_INTERNAL_URL}/admin-api/connections/test`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: data.type, host: data.host, port: data.port, dbName: data.dbName, username: data.username, password: data.password }),
      cache: "no-store",
    });
    const json = await res.json();
    return res.ok ? { ok: true, message: "Bağlantı başarılı" } : { ok: false, message: json.error ?? "Bağlantı başarısız" };
  } catch (e) {
    return { ok: false, message: `Gateway ulaşılamıyor: ${e}` };
  }
}

// Kayıtlı bağlantıyı test et (şifre çözerek)
export async function testConnection(id: string): Promise<{ ok: boolean; message: string }> {
  const conn = await prisma.dbConnection.findUniqueOrThrow({ where: { id } });
  return testConnectionDetails({ ...conn, password: decrypt(conn.password) });
}
