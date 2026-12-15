# Vinaduong CSKH

Chatbot chăm sóc khách hàng đa kênh cho **HTX Vận tải Vinaduong** (212B/32 Nguyễn Trãi, Q.1, TP.HCM · hotline 090.119.5816). Bot trả lời khách trên **Zalo OA, Facebook Messenger, Telegram và khung chat website**, dựa trên tài liệu và câu trả lời mẫu do HTX cung cấp. Nhân viên theo dõi và tiếp nhận trong một hộp thư chung.

📘 **Tài liệu**
- [Hướng dẫn triển khai](docs/huong-dan-trien-khai.md): Supabase, Hostinger hoặc Vercel, kết nối các kênh, cập nhật, sao lưu, xử lý sự cố.
- [Hướng dẫn sử dụng](docs/huong-dan-su-dung.md): dành cho quản trị viên và nhân viên.

---

## Tính năng

| Nhóm | Chức năng |
|---|---|
| **Trả lời tự động** | RAG trên tài liệu (PDF, DOCX, TXT, MD, CSV, link web, văn bản) và cặp hỏi – đáp (được ưu tiên). Hiểu câu hỏi tiếng Việt diễn đạt khác nhau. Tự nhận biết khi thiếu thông tin. |
| **Phân loại khách** | Sau mỗi tin, AI xếp khách vào nhóm *Tài xế thuê xe / Chủ xe gia nhập / Công ty thuê xe / Khác* và trích tên, SĐT, nhu cầu thành **Khách tiềm năng**. |
| **Chuyển nhân viên** | Tự chuyển khi khách đòi gặp người, phàn nàn, sẵn sàng chốt, hoặc bot lỗi. Bot **vẫn trả lời** cho tới khi một nhân viên bấm *Tiếp nhận* (hoặc nhắn cho khách), sau đó bot tạm dừng trên hội thoại đó. Nhân viên nhận **thông báo đẩy** trên điện thoại/máy tính (Web Push, nhắc lại sau 5 phút nếu chưa ai tiếp nhận), âm báo khi đang mở trang, và tin báo vào **một hoặc nhiều nhóm Telegram** (mỗi nhóm lọc theo loại tin, nhóm khách, kênh; có thể che SĐT), có nút **✋ Tiếp nhận** cho nhân viên đã liên kết Telegram, tin tự cập nhật khi có người nhận. Form đăng ký tư vấn trên website cũng báo vào nhóm. |
| **Hộp thư** | Mọi kênh một chỗ, lọc theo trạng thái/kênh/nhóm, tìm kiếm, tiếp nhận, trả cho bot, sửa thông tin khách, *Sửa & dạy bot*. |
| **Dạy bot** | Chat thử có hiển thị nguồn, sửa câu trả lời thành cặp hỏi – đáp, học từ ảnh chụp đoạn chat cũ (tự ẩn thông tin cá nhân), lịch sử chỉnh sửa. |
| **Tổng quan** | Hội thoại theo ngày và kênh, nhóm khách, khách tiềm năng, tỉ lệ chuyển nhân viên, chi phí AI (USD/VND), danh sách câu hỏi bot chưa có dữ liệu. |
| **Quản trị** | Chọn model (OpenRouter), system prompt, tin nhắn chào/chuyển; kết nối kênh; tài khoản admin/nhân viên. |
| **Song ngữ** | Website tiếng Việt (mặc định) và tiếng Anh dưới `/en`, có hreflang và sitemap cho cả hai. Bot tự nhận biết ngôn ngữ khách (`src/lib/lang.ts`): mặc định tiếng Việt, chỉ trả lời tiếng Anh khi khách viết tiếng Anh; tin chào/chuyển nhân viên có bản tiếng Anh. |
| **Website công khai** | Trang chủ, Giới thiệu, Dịch vụ, Tin tức, Liên hệ. Tin tức và thông tin liên hệ sửa trong mục Website. Form đăng ký tư vấn đổ vào Khách tiềm năng, nút chat của bot tự nhúng. Có `sitemap.xml`, `robots.txt`, ảnh chia sẻ Zalo/Facebook, dữ liệu doanh nghiệp (JSON-LD) cho Google. |

## Kiến trúc

```mermaid
flowchart LR
  subgraph Kênh
    Z[Zalo OA]
    F[Facebook Messenger]
    T[Telegram]
    W[Widget website]
  end
  subgraph App["Next.js (Hostinger hoặc Vercel)"]
    WH["/api/webhooks/*<br/>/api/widget/*"]
    IN["inbound.ts<br/>lưu tin · quyết định bot/nhân viên"]
    EN["engine.ts<br/>tìm kiếm + soạn trả lời"]
    AN["analyze.ts (chạy nền)<br/>nhóm khách · khách tiềm năng"]
    UI["Trang quản trị<br/>Tổng quan · Hộp thư · Dạy bot · Cài đặt"]
    CR["/api/cron/maintenance<br/>làm mới token Zalo"]
  end
  DB[("Supabase Postgres<br/>+ pgvector")]
  OR[OpenRouter<br/>LLM + embedding]

  Z & F & T & W --> WH --> IN --> EN
  EN <--> OR
  EN -->|trả lời| WH
  IN --> AN --> OR
  IN & EN & AN & UI <--> DB
  UI -->|nhân viên trả lời| WH
```

**Luồng một tin nhắn:**
1. Nền tảng gọi webhook; chữ ký hoặc secret được kiểm tra; tin được lưu, trùng lặp bị bỏ qua.
2. Nếu nhân viên đã tiếp nhận hội thoại, bot im lặng và tin hiện trong Hộp thư.
3. Nếu không, `engine.ts` nhúng câu hỏi thành vector, tìm các đoạn tài liệu và cặp hỏi – đáp gần nhất trong pgvector, rồi gọi LLM qua OpenRouter.
4. Câu trả lời gửi lại qua API của kênh. Nếu có dấu hiệu chuyển nhân viên, hội thoại chuyển sang *Chờ tiếp nhận* (bot vẫn trả lời) và hệ thống gửi thông báo đẩy cho nhân viên.
5. Sau khi phản hồi xong, `after()` chạy phân tích nền, cập nhật nhóm khách và khách tiềm năng, rồi ghi chi phí vào `ai_usage`.

## Công nghệ

- **Next.js 16** (App Router, Server Actions, `proxy.ts`), React 19, TypeScript
- **Tailwind CSS 4** + shadcn/ui (Base UI)
- **Drizzle ORM** + `postgres.js`, **PostgreSQL 16 + pgvector** (Supabase khi chạy thật, Docker khi dev)
- **OpenRouter**: một API key dùng cho mọi model (mặc định Claude Haiku để trả lời, model embedding đa ngôn ngữ để tìm kiếm)
- `iron-session` cho phiên đăng nhập; AES-256-GCM để mã hoá token kênh và API key trong DB
- `unpdf`, `mammoth` để đọc PDF/DOCX

## Cấu trúc thư mục

```
src/
  app/
    login/                 Đăng nhập
    (app)/                 Các trang cần đăng nhập (layout có sidebar)
      dashboard/           Tổng quan + biểu đồ
      inbox/               Hộp thư: nhân viên trả lời, tiếp nhận, dạy bot
      leads/               Khách tiềm năng, xuất CSV
      train/               playground (Chat thử) · qa (Cặp hỏi – đáp) · knowledge (Tài liệu)
      settings/            ai · channels · users
      website/posts/       Quản lý tin tức website (soạn Markdown, tải ảnh)
      website/settings/    Thông tin chung của website (hotline, địa chỉ, Zalo...), lưu trong bảng settings
    api/
      webhooks/            telegram | facebook | zalo /[key]: nhận tin
      widget/[key]/        API cho khung chat website
      channels/zalo/       OAuth callback của Zalo
      inbox/ leads/        API cho hộp thư (polling) và xuất CSV
      cron/maintenance/    Tác vụ định kỳ (cần CRON_SECRET)
      health/              Kiểm tra cấu hình sau khi triển khai
    w/[key]/ widget.js/    Khung chat nhúng website
    (site)/                Website công khai: trang chủ, giới thiệu, dịch vụ, tin tức, liên hệ, chính sách bảo mật
    media/[id]/            Ảnh website lưu trong CSDL (bảng media), cache lâu dài
  components/              UI dùng chung (shadcn trong components/ui)
  db/schema.ts             Toàn bộ bảng dữ liệu
  lib/
    ai/                    openrouter, knowledge (chia đoạn, embedding), engine (RAG), analyze, usage
    channels/              telegram, facebook, zalo, web; inbound.ts xử lý tin đến; store.ts
    auth.ts session.ts crypto.ts   Đăng nhập, phiên, mã hoá
    push.ts notify-groups.ts       Thông báo đẩy và tin báo vào nhóm Telegram (liên kết bằng lệnh /lienket)
    telegram-staff.ts              Liên kết Telegram của nhân viên, nút Tiếp nhận trong nhóm
    inbox.ts leads.ts stats.ts     Truy vấn cho Hộp thư, Khách tiềm năng, Tổng quan
  proxy.ts                 Trang quản trị: chuyển về /login khi chưa đăng nhập
scripts/                   migrate, seed, env (đọc ENV_FILE), probe-retrieval, sim-webhooks
drizzle/                   File migration SQL (0004 bật RLS cho Supabase; bảng mới cũng bật RLS trong migration của nó)
docs/                      Hướng dẫn triển khai và sử dụng
vercel.json                Region Singapore + Cron hằng ngày
```

## Chạy trên máy

Cần **Node.js 22+** và **Docker**.

```bash
cp .env.example .env.local
```

Điền `SESSION_PASSWORD`, `ENCRYPTION_KEY` (tạo bằng `openssl rand -base64 32`) và `ADMIN_PASSWORD`.

```bash
docker compose up -d
```

```bash
npm install
```

```bash
npm run db:setup
```

```bash
npm run dev
```

Mở http://localhost:3000, đăng nhập bằng `ADMIN_EMAIL` / `ADMIN_PASSWORD`, rồi vào **Cài đặt → AI & Model** nhập OpenRouter API key.

> ⚠️ Không đặt thư mục dự án trong **Desktop/Documents khi bật đồng bộ iCloud**. iCloud làm `node_modules` và `.next` bị đọc chậm hoặc treo (lỗi `ETIMEDOUT`, `ECANCELED`) và sinh file trùng `* 2.ts`. Hãy để dự án ở ví dụ `~/Projects`.

## Biến môi trường

| Biến | Bắt buộc | Ý nghĩa |
|---|:-:|---|
| `DATABASE_URL` | ✓ | Chuỗi kết nối Postgres. Supabase: **Transaction pooler** (cổng 6543) |
| `DIRECT_URL` | | Kết nối cho migration. Supabase: **Session pooler** (cổng 5432). Trống thì dùng `DATABASE_URL` |
| `SESSION_PASSWORD` | ✓ | Khoá mã hoá cookie phiên, ít nhất 32 ký tự |
| `ENCRYPTION_KEY` | ✓ | 32 byte base64, mã hoá token kênh và API key. **Không bao giờ đổi** sau khi đã lưu dữ liệu |
| `APP_URL` | ✓* | URL công khai (https) để tạo URL webhook. *Trên Vercel tự lấy từ tên miền production nếu để trống |
| `CRON_SECRET` | ✓ | Khoá cho `/api/cron/maintenance` (≥16 ký tự, `openssl rand -hex 24`) |
| `ADMIN_EMAIL` `ADMIN_NAME` `ADMIN_PASSWORD` | seed | Tài khoản quản trị đầu tiên do `db:seed` tạo |
| `ZALO_SITE_VERIFICATION` | | Mã thẻ meta xác thực tên miền của Zalo |
| `USD_VND_RATE` | | Tỉ giá ước tính chi phí AI (mặc định 26000) |
| `ENV_FILE` | | Chỉ cho script: đọc **duy nhất** file này, ví dụ `ENV_FILE=.env.supabase npm run db:migrate` |
| `BUILD_STANDALONE` | | `1` để build dạng `standalone` (dùng qua `npm run build:standalone`) |

OpenRouter API key và token các kênh **không** nằm trong biến môi trường: chúng được nhập trong giao diện và lưu mã hoá trong DB.

## Lệnh npm

| Lệnh | Tác dụng |
|---|---|
| `npm run dev` | Chạy dev tại http://localhost:3000 |
| `npm run build` / `npm start` | Build và chạy production (Hostinger, Vercel dùng lệnh này) |
| `npm run build:standalone` / `npm run start:standalone` | Build gói `standalone` tự chứa, chạy bằng `node server.js` (cho VPS) |
| `npm run db:generate` | Sinh migration sau khi sửa `src/db/schema.ts` |
| `npm run db:migrate` | Chạy migration (tự bật extension `vector`) |
| `npm run db:seed` | Tạo admin đầu tiên và bot mặc định (chạy lại không sao) |
| `npm run db:setup` | `db:migrate` rồi `db:seed` |
| `npm run db:studio` | Xem dữ liệu bằng Drizzle Studio |
| `npm run typecheck` / `npm run lint` | Kiểm tra code |
| `npm run ai:probe` | Thử tìm kiếm: xem câu hỏi khớp những đoạn nào, điểm bao nhiêu |
| `npx tsx scripts/sim-webhooks.ts` | Gửi webhook giả (có chữ ký) của Telegram/Facebook/Zalo vào máy local; `--cleanup` để xoá kênh giả |

## Triển khai

Cả hai cách đều **tự build lại khi push lên nhánh `main` của GitHub**, dùng chung một CSDL Supabase.

| | Hostinger Business (Node.js Web App) | Vercel |
|---|---|---|
| Phù hợp | Đã có gói Hostinger, chi phí cố định | Nhanh, ít cấu hình, preview cho mỗi nhánh |
| Thời gian chạy | Server chạy liên tục | Serverless, tối đa 60 giây mỗi yêu cầu (đã cấu hình) |
| Upload tài liệu | Tối đa 10 MB | Tối đa **4,5 MB** mỗi file (giới hạn của Vercel) |
| Cron làm mới token Zalo | Tự tạo trong hPanel → Cron Jobs | Có sẵn trong `vercel.json` |
| Lưu ý | | Gói Hobby chỉ cho mục đích phi thương mại; dùng cho HTX nên chọn **Pro** |

Tóm tắt:
1. Tạo project **Supabase** (region Singapore), lấy hai chuỗi kết nối.
2. Trên máy: tạo `.env.supabase`, rồi chạy `ENV_FILE=.env.supabase npm run db:setup`.
3. Kết nối repo vào **Hostinger** hoặc **Vercel**, nhập biến môi trường, deploy.
4. Mở `https://<tên-miền>/api/health`: tất cả phải `ok`.
5. Đăng nhập → nhập OpenRouter key → thêm tài liệu → kết nối kênh.

Chi tiết từng bước: **[docs/huong-dan-trien-khai.md](docs/huong-dan-trien-khai.md)**.

### Kênh kết nối

| Kênh | Webhook | Ghi chú |
|---|---|---|
| Telegram | `/api/webhooks/telegram/<key>` | Tự đăng ký webhook khi lưu token, xác thực bằng `secret_token`. Trong nhóm chỉ đọc lệnh `/lienket` để liên kết nhóm nhận báo; nhận lượt bấm nút *Tiếp nhận*; `/start lk_…` trong chat riêng để nhân viên liên kết tài khoản |
| Facebook | `/api/webhooks/facebook/<key>` | Verify token + chữ ký `X-Hub-Signature-256`. Cần App Review quyền `pages_messaging` để khách ngoài nhắn được |
| Zalo OA | `/api/webhooks/zalo/<key>` | OAuth v4 + PKCE, callback `/api/channels/zalo/callback`. Token tự làm mới (khi nhận tin và qua cron hằng ngày) |
| Website | `/widget.js` + `/w/<key>` | Dán mã nhúng vào website; giới hạn domain được phép nhúng |

Các trang công khai (không cần đăng nhập): website `/`, `/gioi-thieu`, `/dich-vu/*`, `/tin-tuc/*`, `/lien-he`, `/privacy`; khung chat `/w/*`, `/widget.js`. Ảnh website `/media/*` cũng công khai. Nội dung giới thiệu, dịch vụ nằm trong `src/lib/site/content.ts`; thông tin liên hệ lưu ở `settings` (khoá `site_info`, sửa trong Website → Thông tin chung); form Đăng ký tư vấn tạo bản ghi `leads`; website tự nhúng widget của kênh web nếu kênh đang bật; tin tức do người dùng soạn trong mục Website → Tin tức (bảng `posts`, ảnh trong bảng `media`). `proxy.ts` chỉ chạy cho trang quản trị (`/dashboard`, `/inbox`, `/leads`, `/train`, `/settings`, `/website`), đường dẫn không tồn tại báo 404. Mọi `/api/*` không đi qua `proxy.ts`; mỗi route tự kiểm tra: webhook bằng chữ ký, cron bằng `CRON_SECRET`, API nội bộ (`/api/inbox`, `/api/leads`) bằng phiên đăng nhập.

## Bảo mật

- Mật khẩu băm bằng bcrypt. Phiên lưu trong cookie mã hoá (`iron-session`, httpOnly).
- Token kênh, App Secret và OpenRouter key được mã hoá AES-256-GCM bằng `ENCRYPTION_KEY`.
- Webhook xác thực chữ ký hoặc secret theo từng nền tảng. Widget giới hạn domain nhúng và tần suất gửi.
- Supabase: migration `0004` bật **Row Level Security** cho mọi bảng, nên Data API công khai không đọc được gì. Ứng dụng kết nối trực tiếp bằng chủ sở hữu bảng nên không bị ảnh hưởng.
- `/api/health` chỉ trả về ok/lỗi, không lộ giá trị bí mật.

## Lộ trình

- [x] **Giai đoạn 0**: khung dự án, đăng nhập, phân quyền, cấu trúc DB
- [x] **Giai đoạn 1**: OpenRouter, kho tài liệu, cặp hỏi – đáp, Chat thử
- [x] **Giai đoạn 2**: Telegram, Facebook Messenger, Zalo OA, widget website
- [x] **Giai đoạn 3**: Hộp thư, chuyển nhân viên, khách tiềm năng
- [x] **Giai đoạn 4**: Tổng quan theo kênh, nhóm khách và chi phí AI
- [x] **Giai đoạn 5**: triển khai Hostinger/Vercel + Supabase, health check, cron, RLS, tài liệu
- [x] **Website công khai**: trang giới thiệu, dịch vụ, tin tức (quản trị được), form đăng ký tư vấn → khách tiềm năng, nút chat của bot, SEO

## Hạn chế đã biết

- **Chữ ký webhook Zalo:** định dạng `X-ZEvent-Signature` lấy theo tài liệu công khai, chưa được kiểm chứng với OA thật. Nếu tin Zalo không vào, xem mục xử lý sự cố trong hướng dẫn triển khai.
- **Facebook:** trước khi App Review được duyệt, chỉ tài khoản có vai trò trong app nhắn được cho Page.
- **Hộp thư** cập nhật bằng polling (vài giây), không phải realtime.
- **Nội dung website mẫu:** phần giới thiệu và 3 trang dịch vụ (`src/lib/site/content.ts`) là nội dung mẫu, cần HTX xác nhận. Sửa nội dung này hiện phải sửa code.
- **Supabase gói Free** tạm dừng project sau 7 ngày không có truy cập; dùng thật nên chọn gói Pro.
- PDF dạng ảnh scan không được nhận dạng chữ (OCR): hãy dán văn bản.
