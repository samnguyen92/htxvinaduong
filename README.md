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
| `npx tsx scripts/sim-webhooks.ts` | Gửi webhook giả (có chữ ký) của Telegram/Facebook/Zalo vào máy local để thử luồng nhận tin; thêm `--cleanup` để xoá kênh giả |

## Triển khai: Supabase + Hostinger Business Web Hosting

1. **Supabase:** tạo project (chọn region Singapore cho gần Việt Nam). Vào *Project Settings → Database → Connection string*:
   - `DATABASE_URL` = **Transaction pooler** (cổng 6543)
   - `DIRECT_URL` = **Session pooler** (cổng 5432), dùng cho migration
2. Trên máy, trỏ `.env.local` (hoặc biến môi trường) tới Supabase rồi chạy `npm run db:migrate` và `npm run db:seed`.
3. **Hostinger:** *Websites → Add website → Node.js Web App*, kết nối repo GitHub `htxvinaduong`, nhánh `main`.
   - Framework: Next.js · Node 22 · Build: `npm run build` · Start: `npm start`
   - Environment variables: `DATABASE_URL`, `SESSION_PASSWORD`, `ENCRYPTION_KEY`, `APP_URL` (ví dụ `https://bot.vinaduong.vn`)
4. Gắn tên miền và bật SSL. Webhook của Zalo/Facebook/Telegram bắt buộc phải có HTTPS, và `APP_URL` phải đúng tên miền này.
5. Vào **Cài đặt → Kênh kết nối** và làm theo hướng dẫn trong từng thẻ. Zalo yêu cầu xác thực tên miền bằng thẻ meta: đặt mã vào biến `ZALO_SITE_VERIFICATION` (thẻ được chèn vào trang chủ `/`).

### Kênh kết nối

| Kênh | Webhook | Ghi chú |
|---|---|---|
| Telegram | `/api/webhooks/telegram/<key>` | Tự đăng ký webhook khi lưu token, xác thực bằng `secret_token` |
| Facebook | `/api/webhooks/facebook/<key>` | Verify token + chữ ký `X-Hub-Signature-256` (App Secret). Cần duyệt quyền `pages_messaging` để khách ngoài nhắn được |
| Zalo OA | `/api/webhooks/zalo/<key>` | OAuth v4 + PKCE, callback `/api/channels/zalo/callback`. Access token tự làm mới khi cần |
| Website | `/widget.js` + `/w/<key>` | Dán mã nhúng vào website; giới hạn domain được phép nhúng |

Các trang công khai (không cần đăng nhập): `/`, `/privacy`, `/w/*`, `/widget.js`, `/api/*`.

## Cấu trúc thư mục

```
src/
  app/
    login/              Đăng nhập
    (app)/              Các trang cần đăng nhập (layout có sidebar)
      dashboard/        Tổng quan
      inbox/ leads/     Hộp thư (nhân viên trả lời, tiếp quản), khách tiềm năng
      train/            Chat thử, cặp hỏi–đáp, tài liệu
      settings/         AI & Model, kênh kết nối, người dùng
  components/           UI dùng chung (shadcn/ui trong components/ui)
  db/schema.ts          Toàn bộ bảng dữ liệu (ai_usage: chi phí mỗi lần gọi AI)
  lib/                  auth, session, mã hoá secret
  lib/ai/               OpenRouter, trích xuất văn bản, tạo chỉ mục, engine trả lời (RAG)
  lib/stats.ts          Số liệu trang Tổng quan (theo giờ Việt Nam)
  lib/ai/analyze.ts     Phân loại nhóm khách, trích khách tiềm năng, quy tắc chuyển nhân viên
  lib/channels/         Telegram, Facebook, Zalo, widget web; inbound.ts xử lý tin đến
  app/api/webhooks/     Webhook nhận tin từ các nền tảng
  app/w/, app/widget.js Khung chat nhúng website
  proxy.ts              Chuyển hướng về /login khi chưa có phiên
scripts/                migrate, seed, công cụ dev (probe-retrieval, sim-webhooks)
drizzle/                File migration SQL
```

## Lộ trình

- [x] **Giai đoạn 0:** khung dự án, CSDL, đăng nhập, phân quyền Admin/Nhân viên, giao diện theo màu thương hiệu
- [x] **Giai đoạn 1:** OpenRouter + chọn model, kho tài liệu (RAG), cặp hỏi–đáp + lịch sử, học từ ảnh chụp chat, trang Chat thử
- [x] **Giai đoạn 2:** Telegram, widget website, Facebook Messenger, Zalo OA (kèm hướng dẫn lấy key)
- [x] **Giai đoạn 3:** Hộp thư, chuyển cho nhân viên, khách tiềm năng
- [x] **Giai đoạn 4:** Dashboard thống kê theo kênh, nhóm khách, chi phí AI
- [ ] **Giai đoạn 5:** Triển khai production
