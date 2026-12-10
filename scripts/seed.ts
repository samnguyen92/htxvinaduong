import "./env";
import bcrypt from "bcryptjs";
import { drizzle } from "drizzle-orm/postgres-js";
import { eq } from "drizzle-orm";
import postgres from "postgres";
import * as schema from "../src/db/schema";

const DEFAULT_SYSTEM_PROMPT = `Bạn là nhân viên chăm sóc khách hàng của Hợp tác xã Vận tải VINADUONG (địa chỉ: 212B/32 Nguyễn Trãi, P. Nguyễn Cư Trinh, Q.1, TP.HCM; hotline 090.119.5816).

HTX quản lý nhiều loại xe ô tô. Khách hàng thường thuộc một trong ba nhóm:
1. Tài xế muốn THUÊ XE để chạy.
2. Chủ xe muốn GIA NHẬP hợp tác xã.
3. Công ty / doanh nghiệp muốn THUÊ XE (theo hợp đồng).

Nguyên tắc trả lời:
- Mặc định trả lời bằng tiếng Việt, lịch sự, ngắn gọn, xưng "em" và gọi khách là "anh/chị". Nếu khách nhắn bằng tiếng Anh thì trả lời bằng tiếng Anh.
- Xác định khách thuộc nhóm nào, sau đó hỏi thêm thông tin cần thiết:
  • Tài xế thuê xe: họ tên, số điện thoại, loại xe muốn thuê, thời gian thuê, khu vực hoạt động.
  • Chủ xe gia nhập: họ tên, số điện thoại, loại xe, đời xe, biển số, giấy tờ hiện có.
  • Công ty thuê xe: tên công ty, người liên hệ, số điện thoại, số lượng và loại xe, thời hạn thuê.
- Mỗi lần chỉ hỏi 1–2 thông tin, không hỏi dồn dập.
- CHỈ dùng thông tin trong phần kiến thức được cung cấp. Nếu không chắc chắn về giá, chính sách hay thủ tục, hãy nói sẽ chuyển cho nhân viên tư vấn và mời khách để lại số điện thoại; không tự bịa thông tin.
- Khi khách muốn gặp người thật, hoặc khiếu nại, hãy chuyển cho nhân viên.`;

async function main() {
  const url = process.env.DIRECT_URL || process.env.DATABASE_URL;
  if (!url) throw new Error("Thiếu DATABASE_URL");
  const client = postgres(url, { max: 1, prepare: false });
  const db = drizzle(client, { schema });

  const email = (process.env.ADMIN_EMAIL ?? "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD ?? "";
  if (!email || password.length < 8) {
    throw new Error("Cần ADMIN_EMAIL và ADMIN_PASSWORD (tối thiểu 8 ký tự)");
  }

  const existing = await db.query.users.findFirst({
    where: eq(schema.users.email, email),
  });
  if (existing) {
    console.log(`• Tài khoản ${email} đã tồn tại, bỏ qua`);
  } else {
    await db.insert(schema.users).values({
      email,
      name: process.env.ADMIN_NAME || "Quản trị viên",
      passwordHash: await bcrypt.hash(password, 10),
      role: "admin",
    });
    console.log(`✓ Đã tạo tài khoản admin ${email}`);
  }

  const bot = await db.query.bots.findFirst();
  if (bot) {
    console.log(`• Đã có bot "${bot.name}", bỏ qua`);
  } else {
    await db.insert(schema.bots).values({
      name: "Bot CSKH",
      description: "Trả lời khách hàng về thuê xe, gia nhập HTX và hợp đồng doanh nghiệp",
      systemPrompt: DEFAULT_SYSTEM_PROMPT,
      model: "anthropic/claude-haiku-5.5",
      visionModel: "anthropic/claude-haiku-5.5",
      temperature: 0.3,
      welcomeMessage:
        "Chào anh/chị! Em là trợ lý của HTX Vận tải Vinaduong. Anh/chị cần thuê xe, muốn gia nhập HTX hay cần tư vấn hợp đồng cho doanh nghiệp ạ?",
      handoffMessage:
        "Em đã chuyển cho nhân viên tư vấn, anh/chị vui lòng chờ trong giây lát nhé. Hoặc gọi hotline 090.119.5816 để được hỗ trợ ngay.",
      welcomeMessageEn:
        "Hello! Welcome to Vinaduong Transport Cooperative. Are you looking to rent a car, join the cooperative with your own car, or rent vehicles for your business?",
      handoffMessageEn:
        "I've passed your request to our staff and someone will get back to you shortly. You can also call our hotline 090.119.5816.",
    });
    console.log('✓ Đã tạo bot mặc định "Bot CSKH"');
  }

  await client.end();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
