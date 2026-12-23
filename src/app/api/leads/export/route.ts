import { getCurrentUser } from "@/lib/auth";
import { CHANNEL_LABELS } from "@/lib/channels/types";
import { INTENT_LABELS, LEAD_STATUS_LABELS } from "@/lib/labels";
import { LeadFilter, listLeads } from "@/lib/leads";

function cell(v: unknown) {
  let s = v == null ? "" : String(v);
  // Chặn công thức khi mở bằng Excel.
  if (/^[=+\-@]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

/** Xuất danh sách khách tiềm năng ra CSV (mở được bằng Excel, giữ tiếng Việt nhờ BOM). */
export async function GET(request: Request) {
  if (!(await getCurrentUser())) return new Response("Unauthorized", { status: 401 });
  const f = LeadFilter.parse(Object.fromEntries(new URL(request.url).searchParams));
  const rows = await listLeads(f, 10_000);
  const header = ["Ngày tạo", "Nhóm khách", "Trạng thái", "Họ tên", "Số điện thoại", "Kênh", "Nhu cầu", "Ghi chú", "Người giới thiệu", "Giá trị đơn", "Hoa hồng"];
  const lines = rows.map((r) =>
    [
      new Date(r.createdAt).toLocaleString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }),
      INTENT_LABELS[r.type],
      LEAD_STATUS_LABELS[r.status],
      r.name,
      r.phone,
      r.channelType ? CHANNEL_LABELS[r.channelType] : (r.data["Nguồn"] ?? ""),
      Object.entries(r.data)
        .map(([k, v]) => `${k}: ${v}`)
        .join("; "),
      r.note,
      r.referrerCode ? `${r.referrerName} (${r.referrerCode})` : "",
      r.orderValue ?? "",
      r.commissionAmount != null && r.commissionStatus !== "cancelled" ? r.commissionAmount : "",
    ]
      .map(cell)
      .join(","),
  );
  const csv = "﻿" + [header.map(cell).join(","), ...lines].join("\r\n");
  const date = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="khach-tiem-nang-${date}.csv"`,
    },
  });
}
