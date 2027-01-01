# Hướng dẫn sử dụng

Dành cho quản trị viên và nhân viên chăm sóc khách hàng của HTX Vận tải Vinaduong.

## Vai trò

| | Quản trị viên | Nhân viên |
|---|:-:|:-:|
| Tổng quan, Hộp thư, Khách tiềm năng | ✓ | ✓ |
| Trả lời khách, tiếp nhận, trả cho bot, đóng hội thoại | ✓ | ✓ |
| Dạy bot: Chat thử, Cặp hỏi – đáp, Tài liệu | ✓ | ✓ |
| Xoá khách tiềm năng | ✓ | |
| Cài đặt: AI & Model, Kênh kết nối, Người dùng | ✓ | |
| Website: Dịch vụ, Form đăng ký, Thông tin chung | ✓ | |
| Thành viên, Hoa hồng, % hoa hồng | ✓ | |
| Nhập mã giới thiệu, giá trị đơn trong Khách tiềm năng | ✓ | ✓ |

Mỗi người một tài khoản. Quên mật khẩu: nhờ quản trị viên vào **Cài đặt → Người dùng → ⋯ → Đặt lại mật khẩu**.

---

## Bot làm việc thế nào

1. Khách nhắn vào Zalo OA, Fanpage, bot Telegram hoặc khung chat trên website.
2. Bot tìm trong **Cặp hỏi – đáp** và **Tài liệu** những nội dung liên quan nhất, rồi soạn câu trả lời. Cặp hỏi – đáp luôn được ưu tiên hơn tài liệu.
3. Sau mỗi tin, hệ thống tự đọc lại cuộc trò chuyện để:
   - xếp khách vào nhóm **Tài xế thuê xe**, **Chủ xe gia nhập**, **Công ty thuê xe** hoặc **Khác**;
   - ghi lại tên, số điện thoại, nhu cầu (loại xe, thời gian, số lượng, khu vực…) vào **Khách tiềm năng**.
4. Bot **tự chuyển cho nhân viên** khi:
   - khách đòi gặp người thật ("cho mình gặp nhân viên"…);
   - khách phàn nàn, báo sự cố;
   - khách sẵn sàng chốt (muốn ký hợp đồng, đặt cọc, hẹn xem xe) và đã để lại số điện thoại;
   - bot gặp lỗi (ví dụ hết tiền OpenRouter).

   Hội thoại chuyển sang **Chờ tiếp nhận**: nhân viên được báo, menu bên trái có số đỏ, nhưng **bot vẫn tiếp tục trả lời khách** để khách không phải chờ trong im lặng. Bot chỉ dừng khi một nhân viên bấm **Tiếp nhận** hoặc nhắn cho khách.
5. **Ngôn ngữ:** bot mặc định trả lời tiếng Việt. Khách nhắn bằng tiếng Anh thì bot trả lời tiếng Anh (vẫn dùng đúng thông tin trong tài liệu và cặp hỏi – đáp tiếng Việt, không cần dạy lại bằng tiếng Anh). Tin ngắn khó đoán như "ok", "Innova 2022" thì bot giữ ngôn ngữ khách đang dùng. Khi trả lời khách nói tiếng Anh, nhân viên tự nhắn bằng tiếng Anh.

---

## Tổng quan

Chọn khoảng **7 / 30 / 90 ngày** ở góc phải. Mọi số liệu tính theo giờ Việt Nam và so với kỳ liền trước.

- **Chỉ số chính:** hội thoại mới, tin nhắn của khách, khách tiềm năng, tỉ lệ chuyển nhân viên, thời gian bot trả lời trung bình, chi phí AI (USD và ước tính VND).
- **Hội thoại mới theo ngày:** cột chia màu theo kênh, rê chuột để xem chi tiết.
- **Nhóm khách, Theo kênh, Khách tiềm năng:** bấm vào ô trạng thái để mở danh sách đã lọc.
- **Chi phí AI theo ngày:** tách theo hạng mục (trả lời khách, phân loại khách, chat thử, đọc ảnh).
- **Câu hỏi bot chưa có dữ liệu:** những câu khách hỏi mà bot báo không có thông tin. Bấm **Dạy bot**, nhập câu trả lời chuẩn: lần sau bot trả lời được ngay. **Nên xem mục này mỗi ngày.**

---

## Hộp thư

Tất cả cuộc trò chuyện từ mọi kênh ở cùng một nơi, tự cập nhật vài giây một lần.

**Lọc:** *Cần xử lý* (gồm chờ tiếp nhận và nhân viên đang xử lý), *Chờ tiếp nhận* (bot đã chuyển, chưa ai nhận), *Bot đang trả lời*, *Đã đóng*, *Tất cả*; theo kênh; theo nhóm khách. Ô tìm kiếm tìm theo tên, số điện thoại và nội dung tin nhắn. Hội thoại chờ tiếp nhận luôn nằm trên cùng, gắn nhãn vàng.

**Trong một hội thoại:**

| Thao tác | Tác dụng |
|---|---|
| Gõ tin và nhấn **Enter** | Gửi cho khách qua đúng kênh đó (Shift+Enter để xuống dòng). Bot tự **tạm dừng** trên hội thoại này. |
| **Tiếp nhận** | Nhận xử lý mà chưa cần nhắn; bot dừng trả lời. Dùng cho hội thoại *Chờ tiếp nhận* hoặc bất kỳ hội thoại nào bot đang trả lời. |
| **Để bot xử lý** | (Hội thoại chờ tiếp nhận) Không cần nhân viên: bỏ khỏi danh sách chờ, bot tiếp tục như bình thường. |
| **Trả cho bot** | Bot tiếp tục tự trả lời các tin sau. |
| **Đóng** | Kết thúc. Nếu khách nhắn lại, một hội thoại mới được mở. **Mở lại** để bot tiếp tục hội thoại cũ. |
| Ô chọn nhóm khách | Sửa nhóm nếu bot xếp sai (cập nhật luôn phiếu khách tiềm năng). |
| ✎ cạnh tên khách | Sửa tên và số điện thoại. |
| **Sửa & dạy bot** (rê chuột vào tin của bot) | Nhập câu trả lời đúng, lưu thành cặp hỏi – đáp. Tin đã gửi cho khách **không** thay đổi; bot dùng câu mới cho các lần sau. |

Dải màu hồng phía trên hội thoại là phiếu **Khách tiềm năng** của khách này (nếu có).

> Mẹo: sau khi xử lý xong việc của khách, bấm **Trả cho bot** hoặc **Đóng** để hội thoại rời khỏi mục *Cần xử lý*.

### Thông báo khi có khách cần nhân viên

Vào **Cài đặt → Thông báo** (mọi tài khoản đều có), bấm **Bật thông báo trên thiết bị này**, cho phép khi trình duyệt hỏi, rồi bấm **Gửi thông báo thử**. Làm trên từng máy bạn dùng (điện thoại, máy tính).
- **iPhone/iPad:** phải mở trang bằng Safari → nút Chia sẻ → **Thêm vào MH chính**, rồi mở biểu tượng Vinaduong để bật.

Bạn sẽ nhận thông báo khi:
| Khi nào | Nội dung |
|---|---|
| Bot chuyển khách cho nhân viên | Tên khách, kênh, tin nhắn gần nhất và lý do chuyển |
| Khách nhắn thêm trong hội thoại đang chờ nhân viên | Tin nhắn mới (tối đa một lần mỗi 3 phút cho một khách) |
| Sau 5 phút chưa ai tiếp nhận | Nhắc lại một lần cho cả nhóm |

Bấm vào thông báo để mở đúng hội thoại. Hội thoại đã có người **Tiếp nhận** thì chỉ người đó nhận thông báo khách nhắn thêm.

Khi đang mở trang quản trị, bạn còn nghe tiếng "ding-dong", thấy thông báo góc phải và số khách chờ trên tiêu đề tab. Tắt âm báo ở cùng trang Thông báo.

### Nhóm Telegram nhận báo (quản trị viên thiết lập)

Ngoài thông báo trên từng thiết bị, bot Telegram có thể **nhắn vào một hoặc nhiều nhóm chat của nhân viên**. Cả nhóm cùng thấy khách nào đang cần người, bấm nút **Mở hội thoại** để vào thẳng Hộp thư.

**Liên kết một nhóm** (cần bot Telegram đã kết nối ở *Kênh kết nối*; dùng chính bot đang trả lời khách cũng được):
1. **Cài đặt → Thông báo → Nhóm Telegram nhận báo → Liên kết nhóm mới.** Hệ thống hiện một lệnh dạng `/lienket@tenbot ABC123`.
2. Trong Telegram, thêm bot vào nhóm nhân viên (Thêm thành viên → tìm tên bot).
3. Gửi lệnh vừa chép vào nhóm. Bot trả lời "Đã liên kết nhóm…" và nhóm hiện trong danh sách. Mã dùng một lần, hết hạn sau 30 phút.
   - Nhóm chia theo **chủ đề (topic)**: gửi lệnh trong đúng chủ đề muốn nhận báo. Mỗi chủ đề liên kết riêng được.

**Nhận báo riêng cho mình, không cần nhóm:** làm bước 1 để lấy lệnh, rồi mở **chat riêng với bot** trên Telegram (có link trong khung hướng dẫn) và gửi đúng lệnh đó. Bot trả lời "Đã bật nhận báo riêng…". Trong danh sách nhóm hiện dòng **Cá nhân: tên bạn**; chọn loại tin cho dòng này như một nhóm. Ví dụ chỉ chọn *Tài xế đăng ký* để chỉ nhận tin khi có tài xế đăng ký. Bấm **Gửi thử** để kiểm tra.

**Chọn tin cho từng nhóm:**
| Mục | Ý nghĩa |
|---|---|
| Nhận báo khi | *Khách cần nhân viên*, *Nhắc lại sau 5 phút chưa ai tiếp nhận*, *Khách nhắn thêm* (mặc định tắt để nhóm đỡ ồn), *Đăng ký tư vấn trên website*, *Tài xế đăng ký* (form trang Đăng ký tài xế), *Thành viên mới đăng ký*, *Tài xế nhận / từ chối / hoàn thành chuyến*, *Đối tác gửi ưu đãi chờ duyệt* |
| Nhóm khách | *Tất cả* hoặc chọn nhóm: ví dụ nhóm **Kinh doanh** chỉ nhận *Công ty thuê xe*, nhóm **Đội xe** chỉ nhận *Chủ xe gia nhập* |
| Kênh khách nhắn | *Tất cả* hoặc chọn Zalo / Facebook / Telegram / Website (form đăng ký tư vấn tính là Website) |
| Che số điện thoại khách | Hiện dạng `0912***678`, dùng cho nhóm có người ngoài |

**Tiếp nhận ngay trong Telegram:** dưới mỗi tin báo khách cần nhân viên có nút **✋ Tiếp nhận**.
- Mỗi nhân viên liên kết Telegram **một lần**: **Cài đặt → Thông báo → Telegram của bạn → Liên kết Telegram**. Telegram mở cuộc trò chuyện với bot, bấm **Start** (Bắt đầu), bot trả lời "Đã liên kết…" là xong.
- Bấm **Tiếp nhận**: hội thoại chuyển sang *Nhân viên đang xử lý*, bot dừng trả lời khách đó. Tin trong nhóm đổi thành "✅ *Tên bạn* đã tiếp nhận lúc …" và mất nút, người khác bấm sau sẽ thấy ai đã nhận trước.
- Trả lời khách vẫn làm trong **Hộp thư** (bấm *Mở hội thoại*).
- Thao tác trong Hộp thư cũng cập nhật tin trong nhóm: *Tiếp nhận* hoặc nhắn cho khách (ghi ai nhận), *Để bot xử lý* / *Trả cho bot*, *Đóng*.
- Người chưa liên kết Telegram bấm nút sẽ thấy hướng dẫn liên kết. Quản trị viên xem ai đã liên kết ở cuối mục Nhóm Telegram nhận báo.

Mỗi thay đổi được lưu ngay. **Gửi thử** để kiểm tra nhóm; nhóm gửi lỗi (ví dụ bot bị xoá khỏi nhóm) hiện dòng chữ đỏ, thêm lại bot rồi liên kết lại. Tắt công tắc **Nhận báo** để tạm dừng một nhóm, **Gỡ** để bỏ hẳn.

> Khi lọc theo nhóm khách, hệ thống chờ bot xếp nhóm khách xong (tối đa vài giây) rồi mới gửi. Khách chưa đủ thông tin để xếp nhóm thuộc mục *Chưa rõ*: nhóm chỉ chọn vài nhóm khách cụ thể sẽ không nhận những khách này, hãy để một nhóm nhận *Tất cả* để không bỏ sót.

### Nhóm Zalo nhận báo (dùng Zalo Bot)

Nếu đã kết nối **Zalo Bot** ở *Kênh kết nối*, bot Zalo cũng nhắn được vào nhóm Zalo của nhân viên, với cùng bộ lọc như nhóm Telegram ở trên.

**Liên kết một nhóm Zalo:**
1. **Cài đặt → Thông báo → Nhóm Telegram / Zalo nhận báo → Liên kết nhóm mới.** Hệ thống hiện mã, ví dụ `lienket ABC123`.
2. Thêm bot vào nhóm: trong **Zalo Bot Creator** → chọn bot → **Thông tin** → chép **Link mời vào nhóm**, gửi link vào nhóm nhân viên. **Trưởng nhóm** bấm link và xác nhận *Thêm Bot vào Nhóm*.
3. Trong nhóm, gõ **@** rồi chọn bot, gõ tiếp `lienket ABC123` và gửi. Có thể thêm tên nhóm phía sau để dễ phân biệt, ví dụ `lienket ABC123 Nhóm CSKH`. Bot trả lời "Đã liên kết nhóm…" và nhóm hiện trong danh sách (nhãn *Zalo*).

**Khác với nhóm Telegram:**
- Tin báo Zalo **không có nút Tiếp nhận**: cuối tin có đường dẫn mở thẳng hội thoại, nhân viên tiếp nhận và trả lời trong **Hộp thư**.
- Mỗi tin báo, mỗi câu trả lời thống kê đều tính vào hạn mức tin của Zalo Bot (gói miễn phí 3.000 tin/tháng, dùng chung với tin trả lời khách). Nhóm đông việc nên tắt *Khách nhắn thêm* và *Nhắc lại sau 5 phút*.
- Zalo chỉ chuyển cho bot những tin **nhắc tên bot** hoặc **trả lời tin của bot**; các tin trò chuyện khác trong nhóm bot không đọc. Nhân viên trả lời tin báo (ví dụ "em nhận") thì bot bỏ qua, không nhắn lại.
- Tính năng nhóm của Zalo Bot đang **thử nghiệm**, gói miễn phí tối đa 3 nhóm. Sau khi liên kết, bấm **Gửi thử**: nếu báo lỗi "Zalo không cho bot gửi vào nhóm này" thì Zalo chưa cho bot tự nhắn vào nhóm, hãy dùng nhóm Telegram để nhận báo (vẫn hỏi thống kê trong nhóm Zalo được).

**Hỏi thống kê trong nhóm Zalo:** nhắc tên bot kèm câu hỏi có chữ *thống kê* (hoặc *bao nhiêu*, *số liệu*, *báo cáo*, *truy cập*), ví dụ:
- *@Bot HTX Vinaduong CSKH thống kê*: hôm nay
- *@Bot HTX Vinaduong CSKH thống kê hôm qua*
- *@Bot HTX Vinaduong CSKH 7 ngày qua có bao nhiêu khách?* (hoặc 30, 90 ngày, tuần này, tháng này)
- *@Bot HTX Vinaduong CSKH hướng dẫn*: xem cách hỏi

Nội dung giống mục Hỏi thống kê trong nhóm Telegram bên dưới. Nhóm chưa liên kết không xem được số liệu.

### Hỏi thống kê trong nhóm Telegram

Trong nhóm đã liên kết, gõ **/thongke** để xem số liệu hôm nay: người truy cập website, lượt xem, nguồn truy cập, trang xem nhiều, lượt tìm thấy trên Google, hội thoại mới theo kênh, số lần chuyển nhân viên và khách tiềm năng.

- `/thongke homqua`: hôm qua; `/thongke 7`, `/thongke 30`, `/thongke 90`: số ngày gần nhất.
- Hoặc nhắc tên bot kèm câu hỏi, ví dụ *@tenbot hôm qua có bao nhiêu người vào web?*: bot gửi bảng số liệu của khoảng thời gian trong câu hỏi.
- Nhóm chưa liên kết sẽ không xem được số liệu.
- Nếu nhóm có nhiều bot mà gõ `/thongke` không thấy trả lời, gõ `/thongke@tenbot` (hoặc chọn lệnh từ menu khi gõ `/`).
- Số liệu website cần kết nối Google Analytics (xem **Cài đặt → Google Analytics**); chưa kết nối thì bot chỉ gửi số liệu tin nhắn.

---

## Khách tiềm năng

Bot tự tạo phiếu khi khách thuộc một trong ba nhóm hoặc để lại số điện thoại. Mỗi hội thoại một phiếu; thông tin nhu cầu được cập nhật theo cuộc trò chuyện.

Khách điền **form Đăng ký tư vấn** trên website (trang Liên hệ, từng trang dịch vụ và sản phẩm) cũng tạo phiếu ở đây, có nhãn **Form website**; cột Nhu cầu ghi `Nguồn: Form trên website` kèm lựa chọn "Bạn cần", các ô hỏi thêm, lời nhắn và trang đăng ký. Phiếu này không có hội thoại, nhân viên gọi lại theo số điện thoại.

- Ô **Mọi nguồn** cạnh ô tìm kiếm: chọn **Form trên website** để chỉ xem khách đăng ký qua form, **Chat (bot tạo)** để xem khách từ hộp thư, hoặc **Thành viên giới thiệu**. Xuất Excel cũng theo bộ lọc này.
- Khách có người giới thiệu hiện dòng tím **🤝 Giới thiệu: tên (mã)**. Khi chốt được, chuyển trạng thái **Thành công** và nhập **Giá trị đơn** (thuê xe dài hạn: tiền thuê tháng đầu): hệ thống tự tạo hoa hồng chờ duyệt. Khách gọi điện nói ai giới thiệu thì bấm ✎ và nhập **Mã thành viên giới thiệu**.

- Bốn ô trên cùng là số phiếu theo trạng thái **Mới → Đã liên hệ → Thành công / Huỷ**, bấm để lọc.
- Đổi trạng thái ngay trong bảng, hoặc bấm ✎ để sửa tên, SĐT, nhóm và **ghi chú** (ví dụ "đã gọi, hẹn xem xe thứ 7").
- 💬 mở lại hội thoại gốc.
- **Xuất Excel (CSV)** tải danh sách theo bộ lọc hiện tại; mở bằng Excel giữ đúng tiếng Việt.

---

## Thành viên (chỉ quản trị viên)

Tài xế, xã viên, cộng tác viên và đối tác tự đăng ký ở website (nút **Thành viên** trên đầu trang, hoặc `/thanh-vien/dang-ky`). Mỗi lượt đăng ký báo vào nhóm Telegram/Zalo nào bật loại tin **"Thành viên mới đăng ký"** (Cài đặt → Thông báo).

**Mục Thành viên → Thành viên**
- Thành viên mới ở trạng thái **Chờ duyệt**: bấm **Duyệt** hoặc **Từ chối**. Đã duyệt mới đăng nhập vào trang thành viên được.
- ✎ sửa tên, loại thành viên, ghi chú nội bộ. 🔑 tạo mật khẩu tạm khi thành viên quên mật khẩu (hiện một lần, báo lại cho họ). ⛔ khoá tài khoản.
- Cột Giới thiệu: bấm để xem các khách thành viên đó đã giới thiệu. Cột Nhận tiền: CCCD và tài khoản ngân hàng thành viên tự khai.

**Trang của thành viên** (`/thanh-vien`): link giới thiệu chung và mã QR; danh sách dịch vụ, sản phẩm kèm % hoa hồng và nút **Copy link** riêng từng mục; khách đã giới thiệu (tên, số điện thoại đã che); lịch sử hoa hồng. Khách bấm link rồi **đăng ký tư vấn** hoặc **chat với bot** trên website trong **30 ngày** được tính cho thành viên có link được bấm sau cùng. Không tính khi thành viên tự đăng ký hay tự chat cho chính mình. Khách chat: Hộp thư hiện dòng tím "Khách đến từ link giới thiệu của…", và phiếu khách tiềm năng bot tạo từ hội thoại tự ghi người giới thiệu.

**Mục Thành viên → Hoa hồng**
- Hoa hồng tự tạo ở trạng thái **Chờ duyệt** khi phiếu khách có người giới thiệu chuyển **Thành công** và có giá trị đơn. Đổi phiếu khỏi Thành công thì khoản chờ duyệt tự huỷ.
- Chọn nhiều khoản rồi bấm **Duyệt** (đơn đã hoàn tất) → chuyển khoản cho thành viên → chọn lại và bấm **Đã chi trả** (nhập mã chuyển khoản / tên đợt).
- **Danh sách chuyển khoản (đã duyệt)** tải tệp Excel cộng sẵn theo từng thành viên, có số tài khoản. **Xuất chi tiết** tải từng khoản theo bộ lọc.
- ✎ sửa giá trị đơn và % của một khoản khi chưa chi trả.

**Mục Thành viên → % hoa hồng**: đặt % mặc định và % riêng cho từng dịch vụ, sản phẩm (để trống = dùng mức chung). Đổi % không ảnh hưởng các khoản đã ghi nhận.

Trang **Điều khoản chương trình thành viên** (`/thanh-vien/dieu-khoan`) đang là nội dung mẫu: một cấp giới thiệu, 30 ngày, khấu trừ thuế TNCN khi chi trả. HTX cần đọc lại và điều chỉnh trước khi mời thành viên.

### Hợp đồng

**Thành viên → Hợp đồng**: hợp đồng thuê xe, phù hiệu, bảo hiểm, đơn mua hàng… của từng thành viên.

- **Tạo hợp đồng**: chọn thành viên, tên hợp đồng, dịch vụ / sản phẩm, xe / biển số, ngày bắt đầu – kết thúc, cách trả (theo tháng hoặc một lần), giá, tiền cọc. Hệ thống tự lập lịch thanh toán: mỗi tháng một kỳ tới trước ngày kết thúc. Hợp đồng không thời hạn được lập trước 12 tháng.
- Bấm vào hợp đồng để mở **lịch thanh toán**: bấm **Đã trả** khi nhận tiền, thêm / sửa / xoá kỳ, hoặc **Lập lại lịch** sau khi đổi giá hay ngày. Lập lại lịch giữ nguyên các kỳ đã trả.
- Ô **Hết hạn trong 30 ngày** và **Có kỳ quá hạn** giúp nhắc gia hạn và thu tiền.
- **Ghi chú cho thành viên**: thành viên đọc được. **Ghi chú nội bộ**: thành viên không thấy.

### Chuyến đi

**Thành viên → Chuyến đi**: chuyến chở khách HTX giới thiệu cho tài xế thành viên.

1. **Tạo chuyến**: điểm đón, điểm đến, giờ đón, khách, giá chuyến, % phí HTX (điền sẵn theo **% phí** mặc định), rồi chọn tài xế.
2. Tài xế vào **Dịch vụ của tôi**, bấm **Nhận chuyến**. Số điện thoại khách chỉ hiện cho tài xế sau khi nhận. Chạy xong, tài xế bấm **Hoàn thành**.
3. Tài xế **Từ chối** phải ghi lý do. Chuyến hiện ở ô **Bị từ chối – cần giao lại**: bấm sửa, chọn tài xế khác rồi lưu.
4. Nhân viên cũng có thể đánh dấu hoàn thành thay tài xế, huỷ chuyến hoặc mở lại chuyến.

**Báo cho tài xế:** tài xế tự bật nhận báo ở trang thành viên (**Tài khoản → Nhận báo chuyến đi**, hoặc ô nhắc ở **Dịch vụ của tôi**). Trang hiện một mã. Tài xế nhắn **KETNOI MÃ** cho bot Zalo của HTX, hoặc bấm nút mở Telegram rồi bấm Start. Sau đó bot nhắn riêng cho tài xế khi:

- được giao chuyến mới, hoặc được giao lại chuyến;
- chuyến đang giữ bị đổi giờ, điểm đón / đến hoặc giá;
- chuyến bị huỷ hoặc chuyển cho tài xế khác.

Tin báo không có số điện thoại khách. Khi chọn tài xế, ô chọn ghi **🔔 nhận báo** hoặc **chưa bật báo**. Sau khi lưu, thông báo cho biết đã nhắn được cho tài xế hay chưa; chưa nhắn được thì hãy gọi điện báo.

Muốn nhận tin vào nhóm Telegram / Zalo khi tài xế nhận, từ chối hoặc hoàn thành chuyến: bật sự kiện **Tài xế nhận / từ chối / hoàn thành chuyến** trong **Cài đặt → Thông báo**.

### Thành viên xem gì ở "Dịch vụ của tôi"

- **Chuyến đi được giao**: nút Nhận / Từ chối / Hoàn thành, số chuyến xong, giá chuyến và tiền thực nhận (sau phí HTX) trong tháng.
- **Hợp đồng**: thời hạn, giá, tiền cọc, đã trả / còn lại, lịch thanh toán, nhắc sắp hết hạn và kỳ quá hạn.
- Trang **Tổng quan** của thành viên hiện ô **Việc cần làm**: chuyến chờ nhận, kỳ quá hạn, kỳ đến hạn trong 7 ngày.

### Đối tác & ưu đãi

**Thành viên → Đối tác**: đối tác liên kết (cửa hàng lốp, dầu nhớt, bảo hiểm…) và ưu đãi của họ. Đối tác đang hiện có trang riêng trên website tại **/doi-tac**, và menu website có thêm mục **Đối tác**.

1. **Thêm đối tác**: tên, logo, website, giới thiệu. Nếu đối tác có tài khoản thành viên loại **Đối tác**, chọn tài khoản đó để họ tự gửi ưu đãi.
2. **Thêm ưu đãi** (nút **+ Ưu đãi** trên thẻ đối tác): tên, mức ưu đãi (ví dụ "Giảm 15%"), mã coupon, link sang trang đối tác, ngày bắt đầu / kết thúc, **% hoa hồng** cho thành viên (để trống thì dùng % mặc định). Hết ngày kết thúc, ưu đãi tự ẩn khỏi website.
3. **Ai thấy mã coupon:** khách lạ chỉ thấy ưu đãi và lời mời đăng ký thành viên. Mã hiện cho thành viên đang đăng nhập, và cho khách đến từ link giới thiệu của thành viên.
4. **Đếm lượt bấm:** nút **Lấy ưu đãi** đi qua website HTX rồi mới sang trang đối tác, nên mỗi lần bấm được đếm (một người bấm nhiều lần trong 30 phút chỉ tính một). Lượt bấm của khách được thành viên giới thiệu ghi cho thành viên đó. Nếu đối tác theo dõi được mã giới thiệu, điền tên tham số (ví dụ `ref`) ở ô **Gắn mã thành viên vào link**: link sang đối tác sẽ có thêm `?ref=MÃ_THÀNH_VIÊN`.
5. **Ghi nhận đơn** (nút biên lai 🧾 trên dòng ưu đãi): khi đối tác báo có đơn, nhập mã thành viên giới thiệu (ô gợi ý các thành viên có khách đã bấm), tên và số điện thoại khách, giá trị đơn. Hệ thống tạo phiếu khách **Thành công** và hoa hồng **chờ duyệt** theo % của ưu đãi. Duyệt và trả hoa hồng như bình thường ở **Hoa hồng**.

**Đối tác tự gửi ưu đãi:** đối tác đăng nhập trang thành viên, mở tab **Đối tác của tôi**, bấm **Thêm ưu đãi** rồi **Gửi duyệt**. Ưu đãi vào ô **Chờ duyệt** ở trang Đối tác. Bấm **Duyệt** để hiện lên website, hoặc ✕ để từ chối kèm lý do (đối tác thấy lý do, sửa rồi gửi lại). Đối tác sửa một ưu đãi đã duyệt thì ưu đãi về lại chờ duyệt. Đối tác xem được số lượt bấm của mình, nhưng không sửa được % hoa hồng.

Muốn nhận tin vào nhóm khi đối tác gửi ưu đãi: bật sự kiện **Đối tác gửi ưu đãi chờ duyệt** trong **Cài đặt → Thông báo**.

**Thành viên chia sẻ ưu đãi:** trang **Tổng quan** của thành viên có mục **Ưu đãi đối tác**: mã coupon, % hoa hồng, nút sao chép link (đã gắn mã giới thiệu) và số lượt bấm từ khách của mình.

## Dạy bot

Bot chỉ trả lời tốt khi có dữ liệu. Thứ tự nên làm: **Tài liệu → Cặp hỏi – đáp → Chat thử → sửa → thử lại**.

### Tài liệu

**Thêm tài liệu** theo ba cách: **File** (PDF, DOCX, TXT, MD, CSV), **Link web** (địa chỉ trang công khai) hoặc **Văn bản** (dán trực tiếp). Hệ thống tự chia nhỏ và tạo chỉ mục; đợi trạng thái chuyển từ *Đang xử lý…* sang sẵn sàng.

- **Xem nội dung** để kiểm tra chữ trích ra có đúng không (PDF dạng ảnh scan sẽ không đọc được chữ: hãy dán văn bản).
- **Xử lý lại** khi tài liệu bị lỗi hoặc sau khi đổi model embedding.
- Khi giá hay chính sách thay đổi: **xoá tài liệu cũ** rồi thêm bản mới, để bot không đọc phải thông tin cũ.

Nên có: bảng giá thuê theo loại xe/ngày/tháng, điều kiện thuê (giấy tờ, cọc), quy trình và chi phí gia nhập HTX, chính sách cho doanh nghiệp, địa chỉ, giờ làm việc, hotline.

### Cặp hỏi – đáp

Câu trả lời mẫu đã được duyệt, **ưu tiên cao nhất**. Bot trả lời theo đúng nội dung (diễn đạt lại cho tự nhiên nhưng giữ nguyên giá, thủ tục, số điện thoại), kể cả khi khách hỏi theo cách khác.

- **Thêm cặp hỏi – đáp** để nhập tay.
- **Học từ ảnh chụp đoạn chat:** tải tối đa 6 ảnh chụp các cuộc chat tư vấn cũ (Zalo, Messenger). Hệ thống tự tách thành các cặp hỏi – đáp, **xoá thông tin cá nhân của khách**, cho bạn xem lại và chọn cặp nào lưu.
- Mỗi cặp có **Lịch sử chỉnh sửa**: xem ai sửa gì, khi nào, và khôi phục bản cũ.
- Tắt một cặp (thay vì xoá) nếu tạm thời không muốn bot dùng.
- Nhãn *Chưa có chỉ mục* nghĩa là chưa tạo được dữ liệu tìm kiếm (thường do chưa có OpenRouter key); hệ thống tự tạo lại khi key được lưu.

### Chat thử

Đóng vai khách để kiểm tra bot. Không ảnh hưởng số liệu thật.

- Dưới mỗi câu trả lời có danh sách **nguồn** bot đã dùng, thời gian và chi phí.
- **Sửa câu trả lời:** nhập câu đúng → lưu thành cặp hỏi – đáp → bot tự trả lời lại để bạn kiểm tra ngay.
- **Thử lại:** bot soạn lại câu trả lời.
- **Cuộc trò chuyện mới:** bắt đầu lại từ đầu.

### Mẹo dạy bot

- Một cặp hỏi – đáp cho **một ý**. Câu hỏi viết như khách hay hỏi: "thuê xe 7 chỗ bao nhiêu 1 ngày".
- Câu trả lời ngắn gọn như tin nhắn, có hướng dẫn bước tiếp theo ("anh/chị để lại số điện thoại…").
- Không cần tạo nhiều cặp cho các cách hỏi khác nhau của cùng một ý: bot tự hiểu câu cùng nghĩa.
- Kiểm tra mục **Câu hỏi bot chưa có dữ liệu** trên Tổng quan mỗi ngày.

---

## Website

### Thống kê

**Người truy cập website (bộ đếm riêng)** nằm đầu trang và chạy ngay, không cần Google:
- người truy cập, khách mới, lượt xem trang, thời gian trung bình và số trang mỗi lượt vào, số người đang xem (2 phút gần nhất);
- người truy cập mỗi ngày, trang xem nhiều (kèm thời gian xem), khách đến từ đâu (Google, Facebook, Zalo, Cốc Cốc, Trực tiếp...), thiết bị, trình duyệt (gồm trình duyệt trong Zalo, Facebook), khu vực;
- **Khách vừa vào website**: 30 lượt vào gần nhất, mỗi dòng ghi giờ vào, khách mới hay quay lại (lần thứ mấy), nguồn, thiết bị, khu vực và các trang đã xem theo thứ tự; chấm xanh là khách đang xem. Bấm nhãn khách để xem mọi lần vào trước đó của khách.

Không tính bot và nhân viên đang đăng nhập quản trị. Không lưu IP; khách được nhận biết bằng mã ngẫu nhiên lưu trên trình duyệt, nên cùng một người dùng máy khác hoặc xoá dữ liệu trình duyệt sẽ tính là khách khác. Dữ liệu giữ 400 ngày. Muốn đánh dấu nguồn của một link (ví dụ bài đăng Facebook, tin Zalo OA), thêm `?utm_source=facebook&utm_campaign=ten-chien-dich` vào cuối link.

Bên dưới là lượt truy cập theo Google Analytics, lượt tìm thấy trên Google (Search Console) và số khách nhắn tin / đăng ký, chọn 7, 30 hoặc 90 ngày. Gồm: người truy cập, người mới, lượt xem trang, thời gian trung bình, số người đang xem; nguồn truy cập, trang xem nhiều, thiết bị, khu vực; số lần khách bấm gọi, bấm Zalo, mở khung chat; từ khoá khách tìm trên Google. Số liệu Google được làm mới mỗi 10 phút; Search Console thường trễ 2–3 ngày.

### Tin tức

Mục **Website → Tin tức** quản lý các bài hiện ở trang Tin tức và phần "Tin mới" trên trang chủ website. Cả quản trị viên và nhân viên đều viết được bài.

1. Bấm **Viết bài mới**, nhập tiêu đề và nội dung.
2. Chọn **Chuyên mục** (Tin hợp tác xã, Tuyển dụng, Khuyến mãi), **Ảnh bìa** và viết **Tóm tắt** 1–2 câu. Tóm tắt và ảnh bìa hiện khi chia sẻ link lên Zalo, Facebook.
3. Bấm **Lưu nháp** để lưu mà chưa công khai, hoặc **Đăng lên website** để bài hiện ngay.
4. Với bài đã đăng: **Cập nhật bài** để lưu sửa đổi, **Gỡ bài** để ẩn khỏi website (bài trở về nháp), **Xem** để mở bài trên website.

Soạn nội dung:

- Thanh công cụ có nút tiêu đề mục, in đậm, gạch đầu dòng, trích dẫn, liên kết và **chèn ảnh** vào giữa bài.
- Nội dung viết theo cú pháp Markdown: dòng bắt đầu bằng `## ` là tiêu đề mục, `- ` là gạch đầu dòng, `**chữ**` là in đậm.
- Bấm **Xem trước** để xem bài sẽ hiện thế nào trên website.
- Ảnh được tự thu nhỏ (tối đa 1600px) trước khi tải lên. Nên dùng ảnh ngang cho ảnh bìa.
- **Đường dẫn** được tạo tự động từ tiêu đề (không dấu). Không nên đổi đường dẫn của bài đã đăng vì link cũ đã chia sẻ sẽ không mở được.

### Dịch vụ (chỉ quản trị viên)

Mục **Website → Dịch vụ** quản lý các dịch vụ hiện ở trang Dịch vụ và tư vấn, menu thả xuống, trang chủ và chân trang.

- Bấm tên dịch vụ để sửa: tên, dòng "Dành cho", mô tả ngắn, giới thiệu, quyền lợi và giấy tờ cần chuẩn bị (mỗi dòng một ý), các bước và câu hỏi thường gặp.
- Thẻ **English** là bản tiếng Anh. Dịch vụ chưa bật bản tiếng Anh thì không hiện ở website /en.
- **Nhóm khách khi đăng ký**: khách gửi form ở trang dịch vụ này được xếp vào nhóm đó trong mục Khách tiềm năng. Tên dịch vụ cũng được ghi kèm khách.
- Công tắc trong danh sách để ẩn hoặc hiện dịch vụ, mũi tên để đổi thứ tự.
- Website cập nhật ngay sau khi lưu.

### Sản phẩm

Mục **Website → Sản phẩm** quản lý trang Sản phẩm (chỉ có bản tiếng Việt). Cả quản trị viên và nhân viên đều sửa được.

- **Danh mục** (cột bên phải): thêm, đổi tên, sắp xếp. Danh mục cũng là menu con "Sản phẩm" trên website. Xoá danh mục thì sản phẩm trong đó chuyển sang "Chưa phân loại".
- **Sản phẩm**: tên, ảnh (nên dùng ảnh vuông, nền trắng), mô tả ngắn, mô tả chi tiết và giá tham khảo. **Website không hiện giá**: thẻ sản phẩm có nút "Xem thêm", trang sản phẩm có nút "Chat với nhân viên về sản phẩm này" mở khung chat với câu soạn sẵn; khách bấm gửi là hội thoại chuyển cho nhân viên và nhóm Telegram nhận báo. Giá tham khảo chỉ để nhân viên tra cứu, bot cũng không tự báo giá.
- Hết hàng thì tắt công tắc để ẩn, không cần xoá.
- Khách bấm đăng ký tư vấn ở trang sản phẩm sẽ vào mục Khách tiềm năng với dòng "Sản phẩm quan tâm", và báo vào nhóm Telegram nhận "Đăng ký tư vấn trên website".

Sau mỗi lần lưu dịch vụ hoặc sản phẩm, bot tự cập nhật tài liệu **"Dịch vụ và sản phẩm trên website (tự cập nhật)"** trong mục Dạy bot → Tài liệu, nên trả lời được giá và thủ tục mới. Đừng xoá tài liệu này; nếu lỡ xoá, lưu lại một dịch vụ bất kỳ là nó được tạo lại.

### Thông tin chung (chỉ quản trị viên)

Mục **Website → Thông tin chung** sửa hotline, địa chỉ, link Zalo, fanpage, email, giờ làm việc và mã số thuế hiện trên website. Bấm **Lưu thông tin** là mọi trang website cập nhật ngay. Để trống link Zalo thì website ẩn nút "Nhắn Zalo". Ô **Địa chỉ (tiếng Anh)** và **Giờ làm việc (tiếng Anh)** dùng cho bản tiếng Anh của website; để trống thì hiện bản tiếng Việt.

### Form đăng ký (chỉ quản trị viên)

Mục **Website → Form đăng ký** sửa form "Đăng ký tư vấn" mà không cần lập trình. Sửa xong bấm **Lưu form** ở thanh dưới cùng, website cập nhật ngay; **Về mặc định** đưa form về như ban đầu (bấm Lưu để áp dụng).

- **Chữ trên form**: tiêu đề và dòng mô tả của form ở trang Liên hệ, trong trang dịch vụ và trong trang sản phẩm; tên và chữ gợi ý ô Lời nhắn; chữ trên nút gửi; lời cảm ơn sau khi gửi (viết `{hotline}` để chèn số hotline). Ô để trống thì dùng câu mặc định (chữ mờ trong ô). Cột bên phải là bản tiếng Anh.
- **Ô "Bạn cần"** (chỉ có ở form trang Liên hệ): thêm, đổi tên, tắt, xoá, đổi thứ tự lựa chọn. Mỗi lựa chọn gắn một **nhóm khách** (Tài xế thuê xe, Chủ xe gia nhập, Công ty thuê xe, Khác) để lọc trong Khách tiềm năng và chọn nhóm nhận báo; tên lựa chọn được ghi vào dòng "Nhu cầu". Ví dụ thêm "Ứng tuyển làm tài xế" gắn nhóm Tài xế thuê xe. Phải bật ít nhất một lựa chọn.
- **Ô hỏi thêm**: thêm tối đa 8 ô như "Khu vực", "Loại xe", "Năm kinh nghiệm". Mỗi ô chọn kiểu *Khách tự gõ* hoặc *Chọn trong danh sách* (mỗi dòng một lựa chọn), có thể đặt **Bắt buộc**, và chọn hiện ở *mọi form* hay *chỉ form trang Liên hệ*. Câu trả lời hiện trong phiếu khách tiềm năng, tin báo vào nhóm và tệp Excel.

Xoá một lựa chọn hay ô hỏi thêm không làm mất thông tin của khách đã đăng ký trước đó.

### Trang đăng ký tài xế (chỉ quản trị viên)

Trang **/dang-ky-tai-xe** trên website dành cho tài xế muốn vào HTX. Trang có:
- ưu điểm của HTX;
- các bước đăng ký;
- hồ sơ cần chuẩn bị;
- khoản đặt cọc;
- câu hỏi thường gặp;
- form đăng ký.

Website có liên kết tới trang này ở:
- nút **Đăng ký tài xế** đầu trang chủ;
- khung "Bạn là tài xế?" dưới phần Dịch vụ của trang chủ;
- đầu menu **Dịch vụ và tư vấn**;
- chân trang.

**Form đăng ký** hỏi:
- họ tên, số điện thoại;
- năm sinh, nơi ở;
- hạng bằng lái, kinh nghiệm;
- đã có xe chưa (có xe thì hỏi thêm loại xe, đời xe);
- muốn chạy app nào.

Tài xế phải tick ô xác nhận đã đọc yêu cầu hồ sơ và khoản đặt cọc. Đăng ký vào mục **Khách tiềm năng** với "Nhu cầu: Đăng ký tài xế" và được xếp nhóm khách theo câu trả lời:
- tài xế có xe riêng → nhóm **Chủ xe gia nhập**;
- tài xế chưa có xe → nhóm **Tài xế thuê xe**.

Các nhóm Zalo/Telegram (hoặc Telegram cá nhân) đã bật loại tin **Tài xế đăng ký** sẽ nhận tin báo, kèm đủ thông tin tài xế và nút mở trang quản lý. Các nhóm đã bật *Đăng ký tư vấn trên website* từ trước được tự bật thêm loại tin này.

**Quản lý tài xế đăng ký** ở mục **Tài xế đăng ký** (dưới Khách tiềm năng). Mỗi tài xế là một thẻ có:
- họ tên, số điện thoại (bấm để gọi), ngày đăng ký, người giới thiệu (nếu có);
- bằng lái, kinh nghiệm, năm sinh, khu vực, xe, app muốn chạy, lời nhắn.

Các việc làm được trên thẻ:
- **Trạng thái:** Mới đăng ký → Đang xử lý hồ sơ → Đã nhận vào HTX, hoặc Không phù hợp. Bấm các nút trạng thái ở đầu trang để lọc; ô tìm kiếm tìm theo tên, số điện thoại, ghi chú.
- **Đã nộp hồ sơ** và **Đã nhận cọc:** bấm để đánh dấu, hệ thống ghi kèm ngày; bấm lại để bỏ. Tài xế đang "Mới đăng ký" mà được đánh dấu thì tự chuyển sang "Đang xử lý hồ sơ".
- **Ghi chú:** ghi chú nội bộ, ví dụ ngày hẹn hoặc giấy tờ còn thiếu.
- **Tạo tài khoản thành viên** (chỉ quản trị viên): tạo tài khoản thành viên loại Tài xế đã duyệt và chuyển phiếu sang "Đã nhận vào HTX". Mật khẩu tạm chỉ hiện một lần; bấm **Sao chép để gửi tài xế** để gửi link đăng nhập, số điện thoại và mật khẩu qua Zalo. Nếu số điện thoại đã có tài khoản, thẻ hiện "Đã có tài khoản thành viên".

Trong **Khách tiềm năng**, chọn nguồn **Trang đăng ký tài xế** để xem hoặc xuất Excel riêng các tài xế này.

**Sửa nội dung** ở **Website → Trang tài xế**:
- **Bật / tắt trang**: tắt thì trang và các liên kết tới trang bị ẩn.
- **Ưu điểm**, **Các bước**, **Câu hỏi thường gặp**: mỗi dòng một mục, viết `Tiêu đề | Mô tả`. Phần ưu điểm trên trang chỉ hiện tiêu đề (mô tả hiện khi rê chuột), nên viết tiêu đề ngắn, đủ ý. Mô tả của mỗi bước nên gọn trong một dòng.
- **Giấy tờ tài xế**, **Giấy tờ xe**, **Các app**: mỗi dòng một mục.
- **Tiền đặt cọc**: nhập 0 để không nhắc tới đặt cọc. Trong mọi ô chữ, viết `{deposit}` để chèn số tiền cọc; đổi số tiền một lần là cả trang cập nhật theo.
- **Khôi phục nội dung mẫu**: đưa trang về nội dung ban đầu.

Nội dung mẫu về hồ sơ và điều kiện hoàn cọc chỉ là gợi ý. Vui lòng sửa lại cho đúng quy định thực tế của HTX trước khi quảng bá trang.

**Ảnh minh hoạ** (5 ảnh: đầu trang, ưu điểm, nền các bước, hồ sơ, nền form) lấy từ Unsplash, được dùng miễn phí cho mục đích thương mại, không bắt buộc ghi nguồn. Mã ảnh gốc:
- đầu trang `1449965408869-eaa3f722e40d`;
- ưu điểm `1600320254374-ce2d293c324e`;
- nền các bước `1583417319070-4a69db38a482`;
- hồ sơ `1450101499163-c8848c66ca85`;
- nền form `1493238792000-8113da705763`.

Ảnh được nén sẵn sang AVIF/WebP nhiều kích thước trong `public/photos/`. Website tắt tối ưu ảnh của Vercel nên không nén lại lần nữa.

Muốn thay bằng ảnh thật của HTX (nên dùng ảnh xe và tài xế của HTX):
1. Đặt ảnh vào một thư mục, đặt tên theo khung ảnh (đuôi .jpg, .png hoặc .webp). Nên dùng ảnh ngang, rộng từ 2400px. Tên khung:
   - trang tài xế: `driver-hero`, `driver-fleet`, `driver-road`, `driver-docs`, `driver-night`;
   - trang chủ: `home-hero` (ảnh nền đầu trang), `home-about` (ảnh cạnh phần giới thiệu);
   - `cta`: nền khối "Cần tư vấn thêm?" ở cuối nhiều trang;
   - trang Dịch vụ: `services-hero` (nền đầu trang danh sách); mỗi dịch vụ một ảnh tên `svc-<đường dẫn dịch vụ>`, ví dụ `svc-dang-ky-grab`. Ảnh này hiện trên thẻ dịch vụ và làm nền đầu trang chi tiết. Dịch vụ mới thêm mà chưa có ảnh vẫn hiện biểu tượng như trước.
   - trang Giới thiệu: `about-hero` (nền đầu trang), `about-who` (ảnh cạnh "Chúng tôi là ai"); trang Liên hệ: `contact-hero`. Hai trang này nên dùng ảnh thật văn phòng, đội xe của HTX.
   - nền đầu trang Sản phẩm, Đối tác, Tin tức: `products-hero`, `partners-hero`, `news-hero`. Bài tin tức chưa có ảnh bìa dùng `news-hero` làm ảnh mặc định.
2. Chạy `npx tsx scripts/optimize-photos.ts <thư mục>`. Công cụ tự cắt, nén và cập nhật danh sách ảnh. Chỉ cần đưa ảnh muốn đổi, các ảnh khác giữ nguyên.

Ảnh trang chủ cũng lấy từ Unsplash. Mã ảnh gốc:
- `home-hero` `1583417319070-4a69db38a482` (toàn cảnh TP.HCM);
- `home-about` `1521791136064-7986c2920216` (bắt tay);
- `cta` `1485291571150-772bcfc10da5` (xe trong bóng tối).

Ảnh trang Dịch vụ (Unsplash):
- `services-hero` `1573348722427-f1d6819fdf98` (hầm đỗ xe);
- `svc-thue-xe-cho-tai-xe` `1503376780353-7e6692767b70`;
- `svc-gia-nhap-hop-tac-xa` `1506521781263-d8422e82f27a`;
- `svc-cho-doanh-nghiep-thue-xe` `1486406146926-c627a92ad1ab`;
- `svc-dang-ky-grab` `1512941937669-90a1b58e7e9c`;
- `svc-lam-phu-hieu` `1554224154-26032ffc0d07`;
- `svc-ho-tro-vay-von-mua-xe` `1579621970563-ebec7560ff3e`;
- `svc-dang-ky-bao-hiem` `1600880292089-90a7e086ee0c`;
- `svc-chung-chi-tap-huan` `1524178232363-1fb2b075b655`.

Ảnh trang Giới thiệu và Liên hệ (Unsplash):
- `about-hero` `1568605117036-5fe5e7bab0b7` (xe trên đường đèo);
- `about-who` `1497366216548-37526070297c` (văn phòng);
- `contact-hero` `1556656793-08538906a9f8` (điện thoại).
- `products-hero` `1487754180451-c456f719a1fc` (thay dầu nhớt);
- `partners-hero` `1530046339160-ce3e530c7d2f` (cửa hàng dụng cụ, phụ tùng);
- `news-hero` `1504711434969-e33886168f5c` (chồng báo).

### Website tiếng Anh

Website có hai ngôn ngữ. Tiếng Việt là mặc định ở địa chỉ cũ; bản tiếng Anh nằm dưới `/en` (ví dụ `/en/services`, `/en/contact`). Nút **English / Tiếng Việt** ở đầu trang chuyển sang đúng trang tương ứng. Nội dung dịch vụ, giới thiệu đã có sẵn bản tiếng Anh; **tin tức chỉ đăng tiếng Việt**, trang tin tiếng Anh vẫn liệt kê và ghi rõ bài viết bằng tiếng Việt. Khung chat trên website tiếng Anh hiện giao diện tiếng Anh. Khách đăng ký tư vấn từ bản tiếng Anh sẽ có dòng "Ngôn ngữ: Tiếng Anh" trong Khách tiềm năng để nhân viên biết gọi lại bằng tiếng Anh.

### Khung chat của bot trên website

Website tự hiện nút chat của bot ở góc phải khi kênh **Chat trên website** đã được lưu và đang bật trong Cài đặt → Kênh kết nối. Tắt kênh thì nút chat biến mất. Hội thoại từ nút chat này vào Hộp thư như các kênh khác.

---

## Cài đặt (chỉ quản trị viên)

### AI & Model

- **OpenRouter API key:** nhập một lần; nút **Kiểm tra** cho biết số tiền đã dùng và còn lại.
- **Model trả lời khách:** mặc định `anthropic/claude-haiku-5.5` (nhanh, rẻ, tiếng Việt tốt). Danh sách có giá cho mỗi triệu token để so sánh.
- **Model đọc ảnh:** dùng cho *Học từ ảnh chụp đoạn chat*; phải là model hỗ trợ ảnh.
- **Độ sáng tạo:** thấp (0,2–0,4) để trả lời ổn định, bám tài liệu.
- **Hướng dẫn cho bot (system prompt):** vai trò, giọng điệu, ba nhóm khách, những gì không được hứa. Sửa cẩn thận và chat thử lại sau khi sửa.
- **Tin nhắn chào:** gửi khi khách bắt đầu (bấm *Bắt đầu* trên Telegram, *Quan tâm* OA trên Zalo).
- **Tin nhắn chuyển nhân viên:** gửi khi khách đòi gặp người hoặc khi bot gặp lỗi.
- **Khách nhắn tiếng Anh:** bản tiếng Anh của hai tin trên, gửi cho khách nói tiếng Anh. Để trống thì bot dùng câu tiếng Anh có sẵn.
- Nếu hướng dẫn cho bot có câu "Luôn trả lời bằng tiếng Việt" thì không cần sửa: khi khách viết tiếng Anh, hệ thống tự yêu cầu bot trả lời tiếng Anh.

### Kênh kết nối

Mỗi kênh một thẻ có hướng dẫn từng bước, nút **Kiểm tra kết nối** và công tắc **Bot trả lời** (tắt để tạm ngưng bot trên kênh đó, tin nhắn vẫn được lưu vào Hộp thư). Chi tiết lấy key từng nền tảng: [Hướng dẫn triển khai → Kết nối các kênh](huong-dan-trien-khai.md#8-kết-nối-các-kênh).

Có hai cách nhận tin Zalo: **Zalo OA** (trang doanh nghiệp, cần xác thực, không giới hạn người dùng) và **Zalo Bot** (tạo bằng Zalo cá nhân qua Zalo Bot Creator, chỉ cần token, gói miễn phí giới hạn 50 người dùng và 3.000 tin/tháng). Có thể dùng cả hai cùng lúc; Hộp thư ghi rõ khách đến từ kênh nào.

### Google Analytics

Nhập **mã đo lường GA4** (G-…) để website tự gắn mã theo dõi; nhập **Property ID**, **trang web trong Search Console** và **tệp khoá JSON của tài khoản dịch vụ** để trang Thống kê và lệnh /thongke đọc được số liệu. Trang cài đặt có hướng dẫn từng bước và nút **Kiểm tra kết nối**. Khoá được mã hoá khi lưu.

### Người dùng

Tạo tài khoản, đổi vai trò, đặt lại mật khẩu, **khoá** tài khoản khi nhân viên nghỉ (không xoá để giữ lịch sử ai đã trả lời/sửa gì).

---

## Câu hỏi thường gặp

**Bot trả lời sai giá?** Kiểm tra tài liệu có bảng giá cũ không (xoá đi), rồi dùng *Sửa & dạy bot* trên chính câu trả lời sai.

**Khách nhắn mà bot không trả lời?** Xem hội thoại có đang do nhân viên xử lý không (đã có người bấm *Tiếp nhận* hoặc nhắn cho khách thì bot dừng); kiểm tra công tắc *Bot trả lời* của kênh; xem thẻ kênh có báo lỗi đỏ không.

**Nhân viên trả lời rồi, có cần làm gì thêm?** Khi xong việc, bấm **Trả cho bot** để bot tiếp tục hỗ trợ khách, hoặc **Đóng**.

**Chi phí AI bao nhiêu?** Với khoảng 100 tin nhắn/ngày và model mặc định, thường dưới 1–2 USD/tháng. Xem chính xác ở thẻ *Chi phí AI* trên Tổng quan.

**Dữ liệu khách có an toàn?** Token các kênh và API key được mã hoá trong CSDL; chỉ tài khoản nội bộ đăng nhập mới xem được hội thoại. Nội dung tin nhắn được gửi tới nhà cung cấp AI qua OpenRouter để soạn câu trả lời (đã nêu trong trang Chính sách bảo mật).
