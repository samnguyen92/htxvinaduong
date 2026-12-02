import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

/**
 * Mã hoá AES-256-GCM cho token/secret lưu trong DB (OpenRouter key, Zalo/Facebook token...).
 * Định dạng: base64(iv[12] | tag[16] | ciphertext)
 */
function key(): Buffer {
  const raw = process.env.ENCRYPTION_KEY;
  if (!raw) throw new Error("Thiếu ENCRYPTION_KEY");
  const buf = Buffer.from(raw, "base64");
  if (buf.length !== 32) throw new Error("ENCRYPTION_KEY phải là 32 byte (base64)");
  return buf;
}

export function encrypt(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const enc = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), enc]).toString("base64");
}

export function decrypt(payload: string): string {
  const buf = Buffer.from(payload, "base64");
  const decipher = createDecipheriv("aes-256-gcm", key(), buf.subarray(0, 12));
  decipher.setAuthTag(buf.subarray(12, 28));
  return Buffer.concat([decipher.update(buf.subarray(28)), decipher.final()]).toString("utf8");
}

/** Hiển thị dạng che: sk-or-v1-••••••abcd */
export function maskSecret(secret: string, visible = 4): string {
  if (secret.length <= visible * 2) return "••••••";
  return `${secret.slice(0, Math.min(9, secret.length - visible))}••••••${secret.slice(-visible)}`;
}
