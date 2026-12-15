import { requireAdmin } from "@/lib/auth";
import { EMPTY_SERVICE_CONTENT } from "@/lib/site/catalog-shared";
import { ServiceEditor } from "../service-editor";

export const metadata = { title: "Thêm dịch vụ" };

export default async function NewServicePage() {
  await requireAdmin();
  return (
    <ServiceEditor
      service={{
        slug: "",
        slugEn: "",
        intent: "other",
        icon: "briefcase",
        published: true,
        vi: EMPTY_SERVICE_CONTENT,
        en: EMPTY_SERVICE_CONTENT,
        hasEn: false,
      }}
    />
  );
}
