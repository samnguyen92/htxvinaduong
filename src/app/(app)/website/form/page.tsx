import { requireAdmin } from "@/lib/auth";
import { readStoredContactForm } from "@/lib/site/contact-form";
import { PageHeader } from "@/components/page-header";
import { FormEditor } from "./form-editor";

export const metadata = { title: "Form đăng ký" };

export default async function ContactFormPage() {
  await requireAdmin();
  const settings = await readStoredContactForm();
  return (
    <>
      <PageHeader
        title="Form đăng ký"
        description={
          <>
            Form “Đăng ký tư vấn” ở trang Liên hệ, trong từng trang dịch vụ và sản phẩm. Khách gửi form sẽ vào mục{" "}
            <a href="/leads?source=web" className="font-medium text-foreground underline underline-offset-2">
              Khách tiềm năng
            </a>
            . Lưu xong website cập nhật ngay.
          </>
        }
      />
      <FormEditor initial={settings} />
    </>
  );
}
