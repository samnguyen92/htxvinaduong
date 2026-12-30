import {
  Bell,
  BookOpen,
  Bot,
  BriefcaseBusiness,
  Cable,
  CarFront,
  CarTaxiFront,
  ChartColumn,
  ChartLine,
  ClipboardList,
  FileSignature,
  Globe,
  HandCoins,
  Handshake,
  IdCard,
  LayoutDashboard,
  ListChecks,
  MessagesSquare,
  Newspaper,
  Package,
  Percent,
  Sparkles,
  UserPlus,
  UserRoundPlus,
  Users,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  adminOnly?: boolean;
};

export type NavGroup = { label?: string; items: NavItem[] };

export const NAV_GROUPS: NavGroup[] = [
  {
    items: [
      { href: "/dashboard", label: "Tổng quan", icon: LayoutDashboard },
      { href: "/inbox", label: "Hộp thư", icon: MessagesSquare },
      { href: "/leads", label: "Khách tiềm năng", icon: UserRoundPlus },
      { href: "/leads/drivers", label: "Tài xế đăng ký", icon: CarTaxiFront },
    ],
  },
  {
    label: "Thành viên",
    items: [
      { href: "/members", label: "Thành viên", icon: IdCard, adminOnly: true },
      { href: "/members/contracts", label: "Hợp đồng", icon: FileSignature, adminOnly: true },
      { href: "/members/trips", label: "Chuyến đi", icon: CarFront, adminOnly: true },
      { href: "/members/partners", label: "Đối tác", icon: Handshake, adminOnly: true },
      { href: "/members/commissions", label: "Hoa hồng", icon: HandCoins, adminOnly: true },
      { href: "/members/rates", label: "% hoa hồng", icon: Percent, adminOnly: true },
    ],
  },
  {
    label: "Dạy bot",
    items: [
      { href: "/train/playground", label: "Chat thử", icon: Bot },
      { href: "/train/qa", label: "Cặp hỏi – đáp", icon: ListChecks },
      { href: "/train/knowledge", label: "Tài liệu", icon: BookOpen },
    ],
  },
  {
    label: "Website",
    items: [
      { href: "/website/stats", label: "Thống kê", icon: ChartColumn },
      { href: "/website/services", label: "Dịch vụ", icon: BriefcaseBusiness, adminOnly: true },
      { href: "/website/products", label: "Sản phẩm", icon: Package },
      { href: "/website/posts", label: "Tin tức", icon: Newspaper },
      { href: "/website/form", label: "Form đăng ký", icon: ClipboardList, adminOnly: true },
      { href: "/website/driver-page", label: "Trang tài xế", icon: UserPlus, adminOnly: true },
      { href: "/website/settings", label: "Thông tin chung", icon: Globe, adminOnly: true },
    ],
  },
  {
    label: "Cài đặt",
    items: [
      { href: "/settings/ai", label: "AI & Model", icon: Sparkles, adminOnly: true },
      { href: "/settings/channels", label: "Kênh kết nối", icon: Cable, adminOnly: true },
      { href: "/settings/google", label: "Google Analytics", icon: ChartLine, adminOnly: true },
      { href: "/settings/users", label: "Người dùng", icon: Users, adminOnly: true },
      { href: "/settings/notifications", label: "Thông báo", icon: Bell },
    ],
  },
];
