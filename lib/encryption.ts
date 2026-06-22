import crypto from "crypto";

const KEY = crypto
  .createHash("sha256")
  .update(process.env.ENCRYPTION_KEY ?? "DefaultKey32CharactersLongHere!!")
  .digest();

export function encrypt(text: string): string {
  const iv = crypto.randomBytes(16);
  const cipher = crypto.createCipheriv("aes-256-cbc", KEY, iv);
  const encrypted = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
  return Buffer.concat([iv, encrypted]).toString("base64");
}

export function decrypt(cipherText: string): string {
  const buf = Buffer.from(cipherText, "base64");
  const iv = buf.subarray(0, 16);
  const encrypted = buf.subarray(16);
  const decipher = crypto.createDecipheriv("aes-256-cbc", KEY, iv);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString("utf8");
}
