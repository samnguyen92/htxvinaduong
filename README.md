# Vinaduong CSKH

Chatbot chăm sóc khách hàng đa kênh (Zalo OA, Facebook Messenger, Telegram, widget website) cho **HTX Vận tải Vinaduong**, kèm dashboard quản trị, trang dạy bot và cài đặt kết nối.

**Công nghệ:** Next.js 16 (App Router) · TypeScript · Tailwind 4 + shadcn/ui · Drizzle ORM · PostgreSQL + pgvector (Supabase) · OpenRouter

## Chạy trên máy

Cần có Node.js 22+ và Docker.

```bash
cp .env.example .env.local     # rồi điền SESSION_PASSWORD, ENCRYPTION_KEY, ADMIN_PASSWORD
docker compose up -d           # Postgres + pgvector tại cổng 54329
npm install
npm run db:migrate             # tạo bảng
npm run db:seed                # tạo tài khoản admin + Bot CSKH mặc định
npm run dev                    # http://localhost:3000
```

Tạo khoá ngẫu nhiên: `openssl rand -base64 32`

## Lệnh hữu ích

| Lệnh | Tác dụng |
|---|---|
| `npm run db:generate` | Sinh migration mới sau khi sửa `src/db/schema.ts` |
| `npm run db:migrate` | Chạy migration (bật extension `vector` nếu chưa có) |
| `npm run db:seed` | Tạo admin đầu tiên và bot mặc định (chạy lại không sao) |
| `npm run db:studio` | Xem dữ liệu bằng Drizzle Studio |
| `npm run typecheck` / `npm run lint` | Kiểm tra code |

## Triển khai: Supabase + Hostinger Business Web Hosting

1. **Supabase:** tạo project (chọn region Singapore cho gần Việt Nam). Vào *Project Settings → Database → Connection string*:
   - `DATABASE_URL` = **Transaction pooler** (cổng 6543)
   - `DIRECT_URL` = **Session pooler** (cổng 5432), dùng cho migration
2. Trên máy, trỏ `.env.local` (hoặc biến môi trường) tới Supabase rồi chạy `npm run db:migrate` và `npm run db:seed`.
3. **Hostinger:** *Websites → Add website → Node.js Web App*, kết nối repo GitHub `htxvinaduong`, nhánh `main`.
   - Framework: Next.js · Node 22 · Build: `npm run build` · Start: `npm start`
   - Environment variables: `DATABASE_URL`, `SESSION_PASSWORD`, `ENCRYPTION_KEY`, `APP_URL` (ví dụ `https://bot.vinaduong.vn`)
4. Gắn tên miền và bật SSL. Webhook của Zalo/Facebook bắt buộc phải có HTTPS.

## Cấu trúc thư mục

```
src/
  app/
    login/              Đăng nhập
    (app)/              Các trang cần đăng nhập (layout có sidebar)
      dashboard/        Tổng quan
      inbox/ leads/     Hộp thư, khách tiềm năng           (Giai đoạn 3)
      train/            Chat thử, cặp hỏi–đáp, tài liệu
      settings/         AI & Model, kênh kết nối, người dùng
  components/           UI dùng chung (shadcn/ui trong components/ui)
  db/schema.ts          Toàn bộ bảng dữ liệu
  lib/                  auth, session, mã hoá secret
  lib/ai/               OpenRouter, trích xuất văn bản, tạo chỉ mục, engine trả lời (RAG)
  proxy.ts              Chuyển hướng về /login khi chưa có phiên
scripts/                migrate, seed
drizzle/                File migration SQL
```

## Lộ trình

- [x] **Giai đoạn 0:** khung dự án, CSDL, đăng nhập, phân quyền Admin/Nhân viên, giao diện theo màu thương hiệu
- [x] **Giai đoạn 1:** OpenRouter + chọn model, kho tài liệu (RAG), cặp hỏi–đáp + lịch sử, học từ ảnh chụp chat, trang Chat thử
- [ ] **Giai đoạn 2:** Telegram, widget website, Facebook Messenger, Zalo OA (kèm hướng dẫn lấy key)
- [ ] **Giai đoạn 3:** Hộp thư, chuyển cho nhân viên, khách tiềm năng
- [ ] **Giai đoạn 4:** Dashboard thống kê theo kênh, nhóm khách, chi phí AI
- [ ] **Giai đoạn 5:** Triển khai production
