import { getCurrentUser } from "@/lib/auth";
import { CommissionFilter, listCommissions } from "@/lib/members-admin";
import { COMMISSION_STATUS_LABELS, MEMBER_TYPE_LABELS } from "@/lib/members-shared";

function cell(v: unknown) {
  let s = v == null ? "" : String(v);
  // Chặn công thức khi mở bằng Excel.
  if (/^[=+\-@]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

const date = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString("vi-VN", { timeZone: "Asia/Ho_Chi_Minh" }) : "");

/**
 * Xuất hoa hồng ra CSV. `group=member`: cộng theo thành viên (danh sách chuyển khoản một đợt).
 */
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "admin") return new Response("Unauthorized", { status: 401 });
  const sp = new URL(request.url).searchParams;
  const rows = await listCommissions(CommissionFilter.parse(Object.fromEntries(sp)), 20_000);
  let header: string[];
  let lines: unknown[][];
  if (sp.get("group") === "member") {
    const by = new Map<string, { r: (typeof rows)[number]; n: number; sum: number }>();
    for (const r of rows) {
      const g = by.get(r.memberId) ?? { r, n: 0, sum: 0 };
      g.n++;
      g.sum += r.amount;
      by.set(r.memberId, g);
    }
    header = ["Thành viên", "Số điện thoại", "Mã", "CCCD / MST", "Ngân hàng", "Số tài khoản", "Chủ tài khoản", "Số khoản", "Tổng hoa hồng"];
    lines = [...by.values()].map(({ r, n, sum }) => [
      r.memberName,
      r.memberPhone,
      r.memberCode,
      r.idNumber,
      r.bankName,
      r.bankAccount,
      r.bankHolder,
      n,
      sum,
    ]);
  } else {
    header = ["Ngày tạo", "Thành viên", "Loại", "Mã", "Nội dung", "Giá trị đơn", "%", "Hoa hồng", "Trạng thái", "Ngày chi trả", "Mã chi trả", "Ghi chú"];
    lines = rows.map((r) => [
      date(r.createdAt),
      r.memberName,
      MEMBER_TYPE_LABELS[r.memberType],
      r.memberCode,
      r.title,
      r.baseAmount,
      r.rate,
      r.amount,
      COMMISSION_STATUS_LABELS[r.status],
      date(r.paidAt),
      r.payoutRef,
      r.note,
    ]);
  }
  const csv = "\uFEFF" + [header, ...lines].map((l) => l.map(cell).join(",")).join("\r\n");
  const day = new Date().toISOString().slice(0, 10);
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="hoa-hong-${sp.get("group") === "member" ? "chi-tra-" : ""}${day}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
