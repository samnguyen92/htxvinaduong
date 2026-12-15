import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { getGooglePublic } from "@/lib/google/config";
import { PageHeader } from "@/components/page-header";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { GoogleForm } from "./google-form";

// Nút "Kiểm tra kết nối" gọi API của Google.
export const maxDuration = 60;

export const metadata = { title: "Google Analytics" };

export default async function GoogleSettingsPage() {
  await requireAdmin();
  const values = await getGooglePublic();

  return (
    <>
      <PageHeader
        title="Google Analytics & Search Console"
        description={
          <>
            Đo lượt truy cập website và lượt tìm thấy trên Google. Xem số liệu ở{" "}
            <Link href="/website/stats" className="font-medium text-foreground underline underline-offset-2">
              Website → Thống kê
            </Link>{" "}
            hoặc gõ /thongke trong nhóm Telegram nhận báo.
          </>
        }
      />
      <div className="grid gap-6">
        <GoogleForm values={values} />
        <Card>
          <CardHeader>
            <CardTitle>Cách lấy thông tin</CardTitle>
            <CardDescription>Làm một lần, khoảng 10 phút, bằng tài khoản Google đang quản lý GA4 / Search Console.</CardDescription>
          </CardHeader>
          <CardContent>
            <ol className="grid list-decimal gap-3 pl-5 text-sm leading-relaxed">
              <li>
                <b>Mã đo lường và Property ID:</b> vào analytics.google.com → Quản trị (bánh răng) → <i>Luồng dữ liệu</i> → chọn luồng Web
                → chép <i>Mã đo lường</i> (G-…). Property ID ở <i>Quản trị → Chi tiết thuộc tính</i>.
              </li>
              <li>
                <b>Tạo tài khoản dịch vụ:</b> vào console.cloud.google.com → tạo hoặc chọn một dự án → <i>APIs &amp; Services → Library</i>,
                bật <i>Google Analytics Data API</i> và <i>Google Search Console API</i>. Sau đó vào <i>IAM &amp; Admin → Service Accounts</i>{" "}
                → <i>Create service account</i> (không cần cấp vai trò) → mở tài khoản vừa tạo → <i>Keys → Add key → JSON</i>: trình duyệt
                tải về một tệp .json, chọn tệp đó ở ô bên trên.
              </li>
              <li>
                <b>Cấp quyền xem GA4:</b> trong Google Analytics → Quản trị → <i>Quản lý quyền truy cập thuộc tính</i> → thêm email của tài
                khoản dịch vụ (dạng …@….iam.gserviceaccount.com) với vai trò <i>Người xem</i>.
              </li>
              <li>
                <b>Cấp quyền Search Console:</b> trong search.google.com/search-console → Cài đặt → <i>Người dùng và quyền</i> → thêm cùng
                email đó, quyền <i>Bị hạn chế</i>.
              </li>
              <li>Bấm <b>Lưu</b> rồi <b>Kiểm tra kết nối</b>. Số liệu Search Console thường trễ 2–3 ngày; GA4 cập nhật trong ngày.</li>
            </ol>
          </CardContent>
        </Card>
      </div>
    </>
  );
}
