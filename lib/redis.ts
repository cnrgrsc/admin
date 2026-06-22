import { createClient } from "redis";

let client: ReturnType<typeof createClient> | null = null;

async function getClient() {
  if (!client) {
    client = createClient({ url: process.env.REDIS_URL ?? "redis://localhost:6380" });
    client.on("error", (e) => console.error("Redis error", e));
    await client.connect();
  }
  return client;
}

export async function publishInvalidate(key: string) {
  try {
    const c = await getClient();
    await c.publish("apigen:config:invalidate", key);
  } catch (e) {
    console.error("Redis publish failed", e);
  }
}
