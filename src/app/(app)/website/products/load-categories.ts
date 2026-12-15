import "server-only";
import { asc } from "drizzle-orm";
import { db, schema } from "@/db";

export function loadCategoryOptions() {
  return db
    .select({ id: schema.productCategories.id, name: schema.productCategories.name })
    .from(schema.productCategories)
    .orderBy(asc(schema.productCategories.sortOrder), asc(schema.productCategories.name));
}
