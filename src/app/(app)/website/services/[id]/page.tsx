import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { requireAdmin } from "@/lib/auth";
import { EMPTY_SERVICE_CONTENT, isServiceIcon, SERVICE_INTENTS, type ServiceIntent } from "@/lib/site/catalog-shared";
import { ServiceEditor } from "../service-editor";

export const metadata = { title: "Sửa dịch vụ" };

export default async function EditServicePage(props: PageProps<"/website/services/[id]">) {
  await requireAdmin();
  const { id } = await props.params;
  if (!z.uuid().safeParse(id).success) notFound();
  const s = await db.query.siteServices.findFirst({ where: eq(schema.siteServices.id, id) });
  if (!s) notFound();
  return (
    <ServiceEditor
      key={s.id}
      service={{
        id: s.id,
        slug: s.slug,
        slugEn: s.slugEn ?? "",
        intent: (SERVICE_INTENTS as readonly string[]).includes(s.intent) ? (s.intent as ServiceIntent) : "other",
        icon: isServiceIcon(s.icon) ? s.icon : "briefcase",
        published: s.published,
        vi: s.content.vi,
        en: s.content.en ?? EMPTY_SERVICE_CONTENT,
        hasEn: Boolean(s.content.en),
      }}
    />
  );
}
