// Công cụ dev: tạo kênh Telegram/Facebook/Zalo giả trong DB local và gửi webhook có chữ ký
// đúng + sai để kiểm tra luồng nhận tin. Token là giả nên bước GỬI trả lời sẽ báo lỗi (đúng như mong đợi).
// Dùng: npx tsx scripts/sim-webhooks.ts [--cleanup]
import "./env";
import { createCipheriv, createHash, createHmac, randomBytes } from "node:crypto";
import postgres from "postgres";

const BASE = process.env.SIM_BASE_URL || "http://localhost:3000";
const TAG = "SIM-";

function encrypt(plain: string) {
  const key = Buffer.from(process.env.ENCRYPTION_KEY!, "base64");
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key, iv);
  const enc = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), enc]).toString("base64");
}

async function main() {
  const sql = postgres(process.env.DATABASE_URL!, { max: 1, prepare: false, onnotice: () => {} });
  try {
    await sql`delete from channels where name like ${TAG + "%"}`;
    if (process.argv.includes("--cleanup")) return console.log("Đã xoá kênh giả.");

    const [bot] = await sql`select id from bots order by created_at limit 1`;
    const tg = { botToken: "1:fake", secretToken: "tg-secret-123" };
    const fb = { pageId: "111", pageAccessToken: "fake", appSecret: "a".repeat(32), verifyToken: "fb-verify-123" };
    const zl = { appId: "4242", appSecret: "fake", oaSecretKey: "oa-secret-xyz", accessToken: "fake", accessTokenExpiresAt: Date.now() + 3.6e6 };
    const add = async (type: string, cfg: object) => {
      const key = TAG + randomBytes(9).toString("base64url");
      await sql`insert into channels (bot_id, type, name, config, webhook_key, status)
        values (${bot.id}, ${type}, ${TAG + type}, ${sql.json({ enc: encrypt(JSON.stringify(cfg)) })}, ${key}, 'connected')`;
      return key;
    };
    const keys = { telegram: await add("telegram", tg), facebook: await add("facebook", fb), zalo: await add("zalo", zl) };

    const post = async (label: string, url: string, body: string, headers: Record<string, string>) => {
      const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json", ...headers }, body });
      console.log(`${label.padEnd(34)} → HTTP ${r.status}`);
    };

    // Telegram
    const tgUrl = `${BASE}/api/webhooks/telegram/${keys.telegram}`;
    const tgBody = JSON.stringify({ update_id: 1, message: { message_id: 10, chat: { id: 555, type: "private" }, from: { first_name: "Tài xế", last_name: "Thử" }, text: "Thuê xe 4 chỗ bao nhiêu 1 ngày?" } });
    await post("Telegram, secret sai", tgUrl, tgBody, { "X-Telegram-Bot-Api-Secret-Token": "wrong" });
    await post("Telegram, secret đúng", tgUrl, tgBody, { "X-Telegram-Bot-Api-Secret-Token": tg.secretToken });
    await post("Telegram, gửi trùng (dedupe)", tgUrl, tgBody, { "X-Telegram-Bot-Api-Secret-Token": tg.secretToken });

    // Facebook
    const fbUrl = `${BASE}/api/webhooks/facebook/${keys.facebook}`;
    const v = await fetch(`${fbUrl}?hub.mode=subscribe&hub.verify_token=${fb.verifyToken}&hub.challenge=CH123`);
    console.log(`${"Facebook, xác minh webhook".padEnd(34)} → HTTP ${v.status} ${await v.text()}`);
    const v2 = await fetch(`${fbUrl}?hub.mode=subscribe&hub.verify_token=sai&hub.challenge=CH123`);
    console.log(`${"Facebook, verify token sai".padEnd(34)} → HTTP ${v2.status}`);
    const fbBody = JSON.stringify({ object: "page", entry: [{ id: "111", time: Date.now(), messaging: [{ sender: { id: "PSID9" }, recipient: { id: "111" }, timestamp: Date.now(), message: { mid: "m_1", text: "Tôi muốn đưa xe vào HTX thì cần gì?" } }] }] });
    const sig = "sha256=" + createHmac("sha256", fb.appSecret).update(fbBody).digest("hex");
    await post("Facebook, chữ ký sai", fbUrl, fbBody, { "X-Hub-Signature-256": "sha256=00" });
    await post("Facebook, chữ ký đúng", fbUrl, fbBody, { "X-Hub-Signature-256": sig });

    // Zalo
    const zlUrl = `${BASE}/api/webhooks/zalo/${keys.zalo}`;
    const zlBody = JSON.stringify({ app_id: zl.appId, event_name: "user_send_text", sender: { id: "ZUSER7" }, recipient: { id: "OA1" }, message: { msg_id: "z1", text: "Công ty tôi cần thuê 5 xe 16 chỗ" }, timestamp: "1700000000000" });
    const mac = createHash("sha256").update(`${zl.appId}${zlBody}1700000000000${zl.oaSecretKey}`).digest("hex");
    await post("Zalo, chữ ký sai", zlUrl, zlBody, { "X-ZEvent-Signature": "mac=00" });
    await post("Zalo, chữ ký đúng", zlUrl, zlBody, { "X-ZEvent-Signature": `mac=${mac}` });

    console.log("\nĐợi bot xử lý…");
    await new Promise((r) => setTimeout(r, 15000));
    const rows = await sql`
      select ch.type, m.role, left(m.content, 90) as content
      from messages m join conversations c on c.id = m.conversation_id join channels ch on ch.id = c.channel_id
      where ch.name like ${TAG + "%"} order by ch.type, m.created_at`;
    for (const r of rows) console.log(`[${r.type}] ${r.role}: ${String(r.content).replace(/\n/g, " ")}`);
    const st = await sql`select type, status, status_message from channels where name like ${TAG + "%"} order by type`;
    for (const s of st) console.log(`Trạng thái ${s.type}: ${s.status} ${s.status_message ?? ""}`);
  } finally {
    await sql.end();
  }
}
main();
