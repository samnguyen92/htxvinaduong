# Hướng dẫn triển khai

Tài liệu này hướng dẫn đưa hệ thống **Vinaduong CSKH** lên Internet để Zalo, Facebook và Telegram gửi được tin nhắn về, từ con số 0 tới lúc bot trả lời khách thật.

Có hai lựa chọn máy chủ, **cả hai đều tự lấy code từ GitHub** (`samnguyen92/htxvinaduong`, nhánh `main`) và tự triển khai lại mỗi khi có commit mới:

| | **Hostinger Business Web Hosting** | **Vercel** |
|---|---|---|
| Kiểu chạy | Một máy chủ Node.js chạy liên tục | Serverless (hàm chạy theo yêu cầu) |
| Chi phí | Đã có trong gói Business | Gói Hobby miễn phí **chỉ cho mục đích phi thương mại**; dùng cho doanh nghiệp cần gói Pro |
| Tác vụ định kỳ | Cron Jobs trong hPanel (tự thêm, xem [Bước 4B](#4b-tác-vụ-định-kỳ-trên-hostinger)) | Tự động theo `vercel.json` |
| Giới hạn tải file | Theo cấu hình ứng dụng (15 MB) | **4,5 MB mỗi lần tải** (giới hạn của Vercel) |
| Vị trí máy chủ | Theo trung tâm dữ liệu của gói | Singapore (`sin1`, đặt sẵn trong `vercel.json`) |

Cơ sở dữ liệu dùng **Supabase** cho cả hai lựa chọn.

> Chỉ chọn **một** nơi chạy chính thức. Nếu chạy cả hai cùng lúc với cùng một CSDL, mỗi kênh chỉ gửi webhook về một địa chỉ (`APP_URL`), nên nơi còn lại chỉ dùng để quản trị.

---

## Mục lục

1. [Chuẩn bị](#1-chuẩn-bị)
2. [Tạo cơ sở dữ liệu trên Supabase](#2-tạo-cơ-sở-dữ-liệu-trên-supabase)
3. [Tạo bảng và tài khoản quản trị](#3-tạo-bảng-và-tài-khoản-quản-trị)
4. [Triển khai lên Hostinger](#4-triển-khai-lên-hostinger) **hoặc** [Triển khai lên Vercel](#5-triển-khai-lên-vercel)
6. [Kiểm tra sau triển khai](#6-kiểm-tra-sau-triển-khai)
7. [Cấu hình trong ứng dụng](#7-cấu-hình-trong-ứng-dụng)
8. [Kết nối các kênh](#8-kết-nối-các-kênh)
9. [Cập nhật phiên bản mới](#9-cập-nhật-phiên-bản-mới)
10. [Sao lưu và bảo mật](#10-sao-lưu-và-bảo-mật)
11. [Xử lý sự cố](#11-xử-lý-sự-cố)

---

## 1. Chuẩn bị

- Quyền truy cập repo GitHub `samnguyen92/htxvinaduong`.
- Tài khoản [Supabase](https://supabase.com) (gói Free là đủ để bắt đầu).
- Tài khoản Hostinger (gói Business) **hoặc** [Vercel](https://vercel.com).
- Một tên miền hoặc tên miền phụ cho hệ thống, ví dụ `cskh.vinaduong.vn`. Zalo bắt buộc xác thực tên miền; Facebook và Telegram bắt buộc HTTPS.
- Trên máy tính cá nhân: Node.js 22 trở lên và bản sao của repo (dùng để chạy lệnh tạo bảng ở Bước 3).
- API key [OpenRouter](https://openrouter.ai/keys) đã nạp tiền (khoảng 5 USD dùng được rất lâu với ~100 tin/ngày).

### Tạo các khoá bí mật

Chạy trên máy tính (macOS/Linux hoặc Git Bash trên Windows), **mỗi lệnh ra một khoá khác nhau**, lưu lại vào trình quản lý mật khẩu:

```bash
openssl rand -base64 32
```

```bash
openssl rand -hex 24
```

| Biến | Tạo bằng | Ghi chú |
|---|---|---|
| `SESSION_PASSWORD` | `openssl rand -base64 32` | Mã hoá cookie đăng nhập. Đổi khoá = mọi người bị đăng xuất. |
| `ENCRYPTION_KEY` | `openssl rand -base64 32` (khác khoá trên) | Mã hoá token Zalo/Facebook/Telegram và OpenRouter key trong CSDL. **Không bao giờ được đổi hoặc làm mất**: mất khoá là mất toàn bộ token đã lưu, phải nhập lại hết. |
| `CRON_SECRET` | `openssl rand -hex 24` | Bảo vệ đường dẫn tác vụ định kỳ. |

---

## 2. Tạo cơ sở dữ liệu trên Supabase

1. Vào [supabase.com/dashboard](https://supabase.com/dashboard) → **New project**.
   - **Region:** *Southeast Asia (Singapore)* để gần Việt Nam và gần máy chủ Vercel `sin1`.
   - **Database password:** đặt mật khẩu mạnh, **chỉ dùng chữ và số** để khỏi phải mã hoá ký tự đặc biệt trong chuỗi kết nối. Lưu lại.
2. Đợi project khởi tạo xong, bấm nút **Connect** ở đầu trang.
3. Sao chép hai chuỗi kết nối (thay `[YOUR-PASSWORD]` bằng mật khẩu ở bước 1):
   - **Transaction pooler** (cổng `6543`) → dùng làm `DATABASE_URL` cho ứng dụng.
   - **Session pooler** (cổng `5432`) → dùng làm `DIRECT_URL` cho lệnh tạo bảng.

   Dạng chuỗi: `postgresql://postgres.<mã-project>:<mật-khẩu>@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres`
4. **Khuyến nghị:** vào **Project Settings → Data API** và tắt Data API. Ứng dụng kết nối thẳng vào Postgres, không dùng REST API của Supabase. Migration của hệ thống cũng đã bật Row Level Security cho mọi bảng để chặn truy cập qua API này, tắt đi là thêm một lớp an toàn.

> Nếu mật khẩu có ký tự đặc biệt (`@ : / ? # %`…), phải mã hoá URL, ví dụ `@` → `%40`.

---

## 3. Tạo bảng và tài khoản quản trị

Làm **một lần** từ máy tính cá nhân, trong thư mục repo:

```bash
npm install
```

Tạo file `.env.supabase` (đã nằm trong `.gitignore`, không bị đưa lên GitHub; đặt tên này thay vì `.env.production.local` để Next.js không tự nạp nó khi build trên máy) với nội dung:

```bash
DATABASE_URL=<Transaction pooler, cổng 6543>
DIRECT_URL=<Session pooler, cổng 5432>
ADMIN_EMAIL=admin@vinaduong.vn
ADMIN_NAME=Quản trị viên
ADMIN_PASSWORD=<mật khẩu đăng nhập đầu tiên, ít nhất 8 ký tự>
```

Chạy lệnh tạo bảng (bật pgvector, tạo bảng, bật RLS) và tạo tài khoản admin + Bot CSKH mặc định:

```bash
ENV_FILE=.env.supabase npm run db:setup
```

Kết quả mong đợi: `✓ Đã chạy migration` rồi thông báo đã tạo admin và bot. Chạy lại lệnh này nhiều lần cũng không sao: bảng đã có thì bỏ qua, admin đã có thì giữ nguyên.

> Sau mỗi lần cập nhật code có migration mới (thư mục `drizzle/` có file mới), chạy lại `ENV_FILE=.env.supabase npm run db:migrate` **trước** khi triển khai bản mới.

---

## 4. Triển khai lên Hostinger

### 4A. Tạo ứng dụng Node.js từ GitHub

1. Đăng nhập [hPanel](https://hpanel.hostinger.com) → **Websites** → **Add Website** → chọn **Node.js web app**.
2. Chọn **Import Git repository** / kết nối GitHub, cấp quyền cho Hostinger đọc repo `samnguyen92/htxvinaduong`.
3. Hostinger tự nhận diện Next.js. Kiểm tra lại các thông số:

   | Thông số | Giá trị |
   |---|---|
   | Framework | Next.js |
   | Branch | `main` |
   | Node.js version | **22** (hoặc 24) |
   | Build command | `npm run build` |
   | Output directory | `.next` (mặc định) |

   Hostinger tự bật chế độ `output: "standalone"` khi build và vẫn giữ các thiết lập trong `next.config.ts` của dự án, không cần sửa gì.
4. Mở phần **Environment variables** và thêm:

   | Biến | Giá trị |
   |---|---|
   | `DATABASE_URL` | Chuỗi **Transaction pooler** (cổng 6543) |
   | `SESSION_PASSWORD` | khoá đã tạo |
   | `ENCRYPTION_KEY` | khoá đã tạo |
   | `CRON_SECRET` | khoá đã tạo |
   | `APP_URL` | `https://cskh.vinaduong.vn` (tên miền thật, không có `/` ở cuối) |
   | `ZALO_SITE_VERIFICATION` | để trống, điền ở [Bước 8.3](#83-zalo-official-account) |
   | `USD_VND_RATE` | (tuỳ chọn) `26000` |

   Không cần `DIRECT_URL`, `ADMIN_*` trên máy chủ.
5. Bấm **Deploy** và theo dõi log build (thường 2–5 phút).
6. Gắn tên miền: trong trang quản lý website → **Domains**, trỏ tên miền/tên miền phụ về website này theo hướng dẫn DNS của Hostinger, đợi SSL được cấp (biểu tượng ổ khoá). Sau khi có tên miền chính thức, đảm bảo `APP_URL` trùng với tên miền đó rồi **Settings and redeploy**.

Mỗi lần push lên nhánh `main`, Hostinger tự build lại. Khi đổi biến môi trường, vào **Settings and redeploy** để áp dụng.

### 4B. Tác vụ định kỳ trên Hostinger

Tác vụ `/api/cron/maintenance` chạy mỗi ngày để:
- làm mới token Zalo OA trước khi hết hạn (nếu OA lâu không có tin nhắn, refresh token sẽ hết hạn và phải cấp quyền lại);
- xử lý lại tài liệu bị kẹt ở trạng thái "đang xử lý" nếu máy chủ khởi động lại giữa chừng.

Cách đặt lịch:

1. hPanel → **Advanced** → **Cron Jobs**.
2. Chọn **Custom** và nhập lệnh (thay tên miền và khoá):
   ```bash
   curl -s "https://cskh.vinaduong.vn/api/cron/maintenance?key=<CRON_SECRET>"
   ```
3. Lịch chạy: mỗi ngày một lần, ví dụ 3 giờ sáng (biểu thức `0 3 * * *`).
4. Lưu, đợi tới giờ chạy rồi bấm **View Output**: kết quả đúng có dạng `{"ok":true,"report":[...]}`.

**Nhắc nhân viên khi khách chờ lâu.** Thêm một cron job nữa chạy **mỗi 5 phút** (biểu thức `*/5 * * * *`):
```bash
curl -s "https://cskh.vinaduong.vn/api/cron/reminders?key=<CRON_SECRET>"
```
Kết quả đúng có dạng `{"ok":true,"reminded":0}`. Xem thêm [Bước 7.1](#71-thông-báo-cho-nhân-viên).

> Ô lệnh của hPanel giới hạn 255 ký tự và không chấp nhận ký tự chuyển hướng như `>/dev/null`. Nếu cần, tạo file `.sh` chứa lệnh trong File Manager rồi cho cron chạy file đó.

---

## 5. Triển khai lên Vercel

1. Vào [vercel.com/new](https://vercel.com/new) → **Import Git Repository** → chọn `samnguyen92/htxvinaduong`.
2. **Framework Preset:** Next.js (tự nhận). Giữ nguyên Build Command và Output Directory mặc định.
3. Mở **Environment Variables**, thêm cho môi trường *Production*:

   | Biến | Giá trị |
   |---|---|
   | `DATABASE_URL` | Chuỗi **Transaction pooler** (cổng 6543) |
   | `SESSION_PASSWORD` | khoá đã tạo |
   | `ENCRYPTION_KEY` | khoá đã tạo |
   | `CRON_SECRET` | khoá đã tạo (Vercel tự gửi kèm khi chạy Cron) |
   | `APP_URL` | `https://cskh.vinaduong.vn`. Nếu chưa có tên miền riêng có thể bỏ trống: hệ thống tự dùng tên miền production `*.vercel.app` của dự án. |
   | `ZALO_SITE_VERIFICATION` | để trống, điền ở Bước 8.3 |
4. Bấm **Deploy**.
5. Gắn tên miền: **Project → Settings → Domains → Add**, làm theo hướng dẫn DNS. Cập nhật `APP_URL` cho khớp rồi **Redeploy**.

Các thiết lập đã có sẵn trong repo, không cần làm tay:
- `vercel.json` đặt vùng chạy **Singapore** (`sin1`), gần Supabase Singapore để truy vấn nhanh.
- `vercel.json` khai báo **Cron** gọi `/api/cron/maintenance` mỗi ngày lúc 03:00 giờ Việt Nam (20:00 UTC). Xem tại **Project → Settings → Cron Jobs**.
- Các webhook và trang gọi AI đã đặt `maxDuration = 60` giây.

**Nhắc nhân viên khi khách chờ lâu (tuỳ chọn).** Gói Hobby của Vercel chỉ cho cron chạy mỗi ngày một lần, nên không đưa lịch 5 phút vào `vercel.json` (deploy sẽ lỗi). Dùng dịch vụ miễn phí [cron-job.org](https://cron-job.org):
1. Tạo tài khoản, bấm **Create cronjob**.
2. **URL:** `https://<tên-miền>/api/cron/reminders?key=<CRON_SECRET>`; **Schedule:** Every 5 minutes.
3. Lưu, bấm **Test run**: kết quả đúng có dạng `{"ok":true,"reminded":0}`.

Không đặt cron này thì việc nhắc lại vẫn chạy mỗi khi có người đang mở trang quản trị, chỉ không chạy lúc không ai mở.

Lưu ý riêng cho Vercel:
- **Tải tài liệu/ảnh tối đa 4,5 MB mỗi lần** (giới hạn cứng của Vercel). File PDF lớn hơn hãy tách nhỏ hoặc dán nội dung dạng văn bản.
- Bộ nhớ đệm (danh sách model, giới hạn tần suất widget) nằm trong từng phiên bản hàm nên có thể bị đặt lại; không ảnh hưởng chức năng.
- Mỗi Pull Request có bản Preview riêng **dùng chung CSDL production** nếu bạn cấp biến môi trường cho Preview. Khuyến nghị chỉ khai báo biến cho *Production*.

---

## 6. Kiểm tra sau triển khai

Mở trình duyệt:

1. **`https://<tên-miền>/api/health`** phải trả về `"ok": true`. Nếu có mục `false`, đọc `detail` để biết cần sửa gì:

   | Mục | Ý nghĩa khi lỗi |
   |---|---|
   | `env` | Thiếu biến môi trường (liệt kê tên biến) |
   | `sessionPassword` / `encryptionKey` | Khoá sai định dạng |
   | `https` | `APP_URL` chưa phải `https://` |
   | `database` | Sai `DATABASE_URL` hoặc chưa tạo bảng |
   | `pgvector`, `seed` | Chưa chạy Bước 3 |
   | `openrouter` | Chưa nhập API key (làm ở Bước 7, sau đó mục này sẽ đạt) |
2. **`https://<tên-miền>/`** hiện trang giới thiệu HTX; **`/privacy`** hiện Chính sách bảo mật.
3. **`https://<tên-miền>/login`** đăng nhập bằng `ADMIN_EMAIL` / `ADMIN_PASSWORD` ở Bước 3, rồi **đổi mật khẩu ngay**: Cài đặt → Người dùng → nút ⋯ ở dòng của bạn → Đặt lại mật khẩu.

---

## 7. Cấu hình trong ứng dụng

Theo thứ tự trong khung **Thiết lập ban đầu** trên trang Tổng quan:

1. **Cài đặt → AI & Model:** dán OpenRouter API key, chọn model trả lời (mặc định `anthropic/claude-haiku-5.5`) và model đọc ảnh.
2. **Dạy bot → Tài liệu:** tải bảng giá, quy định thuê xe, điều kiện gia nhập HTX (PDF, Word, trang web hoặc dán văn bản).
3. **Dạy bot → Cặp hỏi – đáp:** nhập các câu hỏi thường gặp, hoặc tải ảnh chụp đoạn chat cũ để bot tự tách.
4. **Dạy bot → Chat thử:** hỏi thử như khách, sửa câu nào sai.
5. **Cài đặt → Người dùng:** tạo tài khoản cho nhân viên (vai trò *Nhân viên*: xem, trả lời, dạy bot; không vào được phần Cài đặt).

Website công khai (trang chủ của tên miền):

6. **Website → Thông tin chung:** nhập hotline, địa chỉ, link Zalo OA, fanpage, mã số thuế.
7. **Cài đặt → Kênh kết nối → Chat trên website:** lưu kênh để website hiện nút chat của bot.
8. **Website → Tin tức:** đăng vài tin đầu tiên.
9. Khai báo website với Google: vào [Google Search Console](https://search.google.com/search-console), thêm tên miền, rồi gửi sitemap `https://<tên-miền>/sitemap.xml`.
10. Kiểm tra ảnh chia sẻ: dán link website vào [Facebook Sharing Debugger](https://developers.facebook.com/tools/debug/) hoặc gửi thử link qua Zalo.

Chi tiết từng màn hình xem [Hướng dẫn sử dụng](huong-dan-su-dung.md).

---

### 7.1. Thông báo cho nhân viên

Khi bot chuyển khách cho người, hệ thống gửi **thông báo đẩy** tới điện thoại/máy tính của nhân viên, kể cả khi không mở trang quản trị. Không cần đăng ký dịch vụ hay nhập khoá: khoá tự tạo ở lần đầu.

Mỗi nhân viên làm một lần trên từng thiết bị: **Cài đặt → Thông báo → Bật thông báo trên thiết bị này**, rồi **Gửi thông báo thử**.
- **Android, Windows, Mac:** dùng Chrome, Edge, Cốc Cốc, Firefox hoặc Safari. Cho phép khi trình duyệt hỏi.
- **iPhone/iPad (iOS 16.4+):** mở trang bằng Safari → nút Chia sẻ → **Thêm vào MH chính**, mở biểu tượng Vinaduong vừa tạo, đăng nhập rồi mới bật. Thông báo không hoạt động khi mở trong tab Safari thường.
- Thông báo đẩy cần **HTTPS** (Vercel và Hostinger đều có sẵn).

**Nhóm Telegram nhận báo:** quản trị viên có thể cho bot Telegram nhắn vào một hoặc nhiều nhóm chat của nhân viên, mỗi nhóm lọc theo loại tin, nhóm khách và kênh (**Cài đặt → Thông báo → Nhóm Telegram nhận báo**, chi tiết trong Hướng dẫn sử dụng). Chỉ cần đã kết nối bot Telegram ở [8.2](#82-telegram); không cần cấu hình thêm trên máy chủ. Nút **✋ Tiếp nhận** trong nhóm cần webhook nhận thêm lượt bấm nút (`callback_query`): bot kết nối từ bản cũ được tự đăng ký lại khi quản trị viên bấm *Liên kết nhóm mới*, khi nhân viên bấm *Liên kết Telegram*, hoặc khi bấm *Kiểm tra kết nối* ở thẻ Telegram (tin khách chưa giao không bị mất).

Để nhắc lại sau 5 phút chạy cả khi không ai mở trang quản trị, đặt cron `/api/cron/reminders` (xem [4B](#4b-tác-vụ-định-kỳ-trên-hostinger) hoặc [mục Vercel](#5-triển-khai-lên-vercel)).

## 8. Kết nối các kênh

Mọi kênh đều thiết lập tại **Cài đặt → Kênh kết nối**. Mỗi thẻ có hướng dẫn từng bước, đường dẫn để sao chép và nút **Kiểm tra kết nối**. Phần dưới đây tóm tắt và nêu các điểm dễ vướng.

### 8.1. Chat trên website (nhanh nhất)

1. Bấm **Tạo khung chat**, đặt tên hiển thị, màu và (khuyến nghị) danh sách domain được phép nhúng, ví dụ `vinaduong.vn`.
2. Sao chép **Mã nhúng** và dán trước thẻ `</body>` của website HTX (WordPress: plugin chèn mã header/footer; Hostinger Website Builder: *Settings → Integrations → Custom code*).
3. Bấm **Xem thử** để chat thử ngay.

### 8.2. Telegram

1. Trong Telegram, nhắn [@BotFather](https://t.me/BotFather) lệnh `/newbot`, đặt tên, nhận **token**.
2. Dán token, bấm **Lưu và kết nối**. Hệ thống tự đăng ký webhook.
3. Bấm **Mở bot** và nhắn thử.
4. (Tuỳ chọn) Thêm bot vào nhóm chat của nhân viên để nhận báo khi khách cần người: xem [7.1](#71-thông-báo-cho-nhân-viên). Bot chỉ đọc lệnh `/lienket`, không trả lời khách trong nhóm.

### 8.3. Zalo Official Account

Cần là quản trị viên của Zalo OA.

1. [developers.zalo.me](https://developers.zalo.me) → tạo ứng dụng → liên kết với OA của HTX.
2. **Xác thực tên miền:** chọn cách xác thực bằng thẻ meta, sao chép phần `content` của thẻ, đặt vào biến môi trường `ZALO_SITE_VERIFICATION` trên Hostinger/Vercel rồi triển khai lại. Kiểm tra bằng cách xem mã nguồn trang chủ có dòng `zalo-platform-site-verification`, sau đó bấm Xác thực trên Zalo.
3. Dán **Callback URL** (trong thẻ Zalo của hệ thống) vào mục Official Account → Callback URL.
4. Nhập **App ID**, **Khóa bí mật của ứng dụng** vào hệ thống, bấm **Lưu**. Lúc này **Webhook URL** xuất hiện.
5. Trong mục **Webhook** của ứng dụng Zalo: dán Webhook URL, bật sự kiện `user_send_text`, `user_send_image`, `follow`. Sao chép **OA Secret Key** dán vào hệ thống.
6. Bấm **Kết nối với Zalo** → đăng nhập → đồng ý cấp quyền. Quay về hệ thống sẽ thấy thông báo "Đã kết nối Zalo OA".
7. Dùng một tài khoản Zalo khác nhắn vào OA để thử.

> **Lưu ý:** công thức chữ ký webhook Zalo được triển khai theo tài liệu cộng đồng và **chưa được đối chiếu với webhook thật**. Nếu sau khi kết nối, thẻ Zalo báo lỗi "Webhook Zalo sai chữ ký", hãy xoá trắng ô *OA Secret Key* và lưu lại (hệ thống chuyển sang chỉ kiểm tra App ID), rồi báo cho người phát triển để chỉnh lại.

### 8.4. Facebook Messenger

Cần là quản trị viên Fanpage.

1. [developers.facebook.com/apps](https://developers.facebook.com/apps) → **Tạo ứng dụng** → trường hợp sử dụng *Tương tác với khách hàng trên Messenger*.
2. **Cài đặt ứng dụng → Thông tin cơ bản:** sao chép **App Secret**; điền **URL chính sách quyền riêng tư** là `https://<tên-miền>/privacy`.
3. **Messenger → Cài đặt API:** kết nối Fanpage, **Tạo mã** để lấy Page Access Token.
4. Dán Page Access Token và App Secret vào hệ thống, bấm **Lưu và kết nối**. Hệ thống hiện **Callback URL** và **Verify token**.
5. Quay lại Meta, phần **Định cấu hình Webhook**: dán Callback URL + Verify token → **Xác minh và lưu**; bật trường `messages` và `messaging_postbacks`.
6. Trong chế độ phát triển, chỉ người có vai trò trong ứng dụng nhắn thử được. Để khách thật nhắn được: gửi **App Review** xin quyền `pages_messaging`, sau đó chuyển ứng dụng sang **Live**.

---

## 9. Cập nhật phiên bản mới

1. Nếu bản cập nhật có file mới trong `drizzle/`, chạy migration lên Supabase **trước**:
   ```bash
   ENV_FILE=.env.supabase npm run db:migrate
   ```
2. Push/merge vào nhánh `main`. Hostinger hoặc Vercel tự build và triển khai.
3. Mở `/api/health` để kiểm tra.

Quay lại bản trước: Vercel → **Deployments** → chọn bản cũ → **Promote to Production**. Hostinger: revert commit trên GitHub (hoặc triển khai lại từ commit cũ trong trang Deployments nếu có).

---

## 10. Sao lưu và bảo mật

- **Sao lưu:** Supabase gói Free không có sao lưu tự động có thể khôi phục theo thời điểm. Định kỳ xuất dữ liệu:
  ```bash
  pg_dump "<DIRECT_URL>" -Fc -f vinaduong-$(date +%F).dump
  ```
  Hoặc nâng gói Pro để có sao lưu hằng ngày.
- **Supabase Free tạm dừng project sau 7 ngày không có hoạt động.** Cron hằng ngày và tin nhắn của khách giữ project hoạt động; nếu bị tạm dừng, vào dashboard bấm *Restore*.
- **Giữ kỹ `ENCRYPTION_KEY`:** lưu ở trình quản lý mật khẩu. Mất khoá thì mọi token kênh và OpenRouter key phải nhập lại.
- Không bao giờ commit file `.env*` lên GitHub (đã có trong `.gitignore`).
- Mỗi nhân viên một tài khoản riêng; khoá tài khoản khi nhân viên nghỉ (Cài đặt → Người dùng).
- Đặt giới hạn chi tiêu cho API key trên OpenRouter để tránh phát sinh chi phí ngoài ý muốn.

---

## 11. Xử lý sự cố

| Hiện tượng | Nguyên nhân thường gặp | Cách xử lý |
|---|---|---|
| Build lỗi trên Hostinger | Chọn Node 18 | Chọn Node 22 rồi redeploy |
| `/api/health` báo `database: false` | Sai mật khẩu / ký tự đặc biệt chưa mã hoá / dùng nhầm cổng | Dùng Transaction pooler cổng 6543, mã hoá ký tự đặc biệt |
| Đăng nhập xong bị đá ra | `SESSION_PASSWORD` ngắn hơn 32 ký tự hoặc bị đổi | Tạo lại khoá đủ dài, đăng nhập lại |
| Lỗi "Unsupported state or unable to authenticate data" | `ENCRYPTION_KEY` khác với lúc lưu token | Khôi phục khoá cũ; nếu mất, nhập lại token các kênh và OpenRouter key |
| Telegram không nhận tin | `APP_URL` sai hoặc chưa HTTPS | Sửa `APP_URL`, redeploy, bấm *Kiểm tra kết nối* (tự đăng ký lại webhook) |
| Facebook không xác minh được webhook | Verify token sai / chưa lưu kênh trong hệ thống trước | Lưu kênh trước, sao chép đúng Callback URL + Verify token |
| Facebook: chỉ admin nhắn được | Ứng dụng chưa Live / chưa duyệt `pages_messaging` | Gửi App Review |
| Zalo: "Phiên kết nối đã hết hạn" | Bấm Kết nối hai lần / mở nhiều tab | Bấm **Kết nối với Zalo** lại một lần |
| Zalo: thẻ báo lỗi token | Refresh token hết hạn (OA quá lâu không hoạt động, cron chưa chạy) | Bấm **Cấp quyền lại**; kiểm tra Cron Jobs |
| Nhóm Telegram không nhận báo | Bot bị xoá khỏi nhóm, nhóm bị tắt, hoặc bộ lọc nhóm khách / kênh không khớp | Xem dòng lỗi đỏ dưới tên nhóm ở Cài đặt → Thông báo, bấm *Gửi thử*; kiểm tra các mục *Nhận báo khi*, *Nhóm khách*, *Kênh* |
| Bấm *Tiếp nhận* trong nhóm mà nút cứ xoay, không có phản hồi | Webhook của bot chưa nhận lượt bấm nút (bot kết nối từ bản cũ) | Kênh kết nối → thẻ Telegram → *Kiểm tra kết nối* (tự đăng ký lại) |
| Gửi `/lienket` trong nhóm mà bot không phản hồi | Lệnh thiếu `@tenbot` (Telegram không chuyển lệnh chung cho bot ở chế độ riêng tư) hoặc mã hết hạn | Chép đúng lệnh hiển thị trong trang (có `@tenbot`), tạo mã mới nếu đã quá 30 phút |
| Nhân viên không nhận thông báo đẩy | Trình duyệt chặn quyền / iPhone chưa thêm vào Màn hình chính / máy bật chế độ Tập trung hoặc tiết kiệm pin | Mở Cài đặt → Thông báo xem trạng thái, bấm *Gửi thông báo thử*; cho phép thông báo trong cài đặt trình duyệt và hệ điều hành |
| Tải tài liệu báo lỗi trên Vercel | File > 4,5 MB | Tách file hoặc dán văn bản |
| Bot trả lời "hệ thống đang bận" và chuyển nhân viên | OpenRouter hết tiền / key sai / model không còn | Cài đặt → AI & Model → *Kiểm tra*; nạp tiền hoặc chọn model khác |
