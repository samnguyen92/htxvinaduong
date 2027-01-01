import {
  bigint,
  boolean,
  customType,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  real,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  vector,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

/** Số chiều embedding. 1536 khớp với openai/text-embedding-3-small. */
export const EMBEDDING_DIMENSIONS = 1536;

const id = () => uuid("id").primaryKey().defaultRandom();
const createdAt = () =>
  timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date());

// ---------- Enums ----------

export const userRole = pgEnum("user_role", ["admin", "staff"]);
export const channelType = pgEnum("channel_type", [
  "zalo",
  "facebook",
  "telegram",
  "zalo_bot",
  "web",
]);
export const channelStatus = pgEnum("channel_status", [
  "disconnected",
  "connected",
  "error",
]);
/**
 * bot: bot tự trả lời · waiting: bot đã chuyển, chờ nhân viên tiếp nhận (bot vẫn trả lời)
 * human: nhân viên đã tiếp nhận, bot dừng · closed: đã đóng
 */
export const conversationStatus = pgEnum("conversation_status", [
  "bot",
  "waiting",
  "human",
  "closed",
]);
/** Nhóm khách hàng của HTX. */
export const customerIntent = pgEnum("customer_intent", [
  "driver_rent", // tài xế muốn thuê xe
  "owner_join", // chủ xe muốn gia nhập HTX
  "company_rent", // công ty muốn thuê xe
  "other",
  "unknown",
]);
export const messageRole = pgEnum("message_role", [
  "user",
  "bot",
  "staff",
  "system",
]);
export const leadStatus = pgEnum("lead_status", [
  "new",
  "contacted",
  "won",
  "lost",
]);
export const documentSource = pgEnum("document_source", [
  "file",
  "url",
  "text",
]);
export const documentStatus = pgEnum("document_status", [
  "pending",
  "processing",
  "ready",
  "error",
]);
export const qaSource = pgEnum("qa_source", [
  "manual", // nhập tay
  "correction", // sửa từ câu trả lời của bot
  "image_import", // tách từ ảnh chụp đoạn chat
]);
/** Loại lệnh gọi AI, dùng thống kê chi phí. */
export const aiUsageKind = pgEnum("ai_usage_kind", [
  "reply", // bot trả lời khách (hoặc chat thử)
  "analyze", // phân loại khách, trích khách tiềm năng
  "vision", // đọc ảnh chụp đoạn chat
]);
export const jobStatus = pgEnum("job_status", [
  "pending",
  "running",
  "done",
  "failed",
]);

// ---------- Người dùng & cấu hình ----------

export const users = pgTable("users", {
  id: id(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: userRole("role").notNull().default("staff"),
  active: boolean("active").notNull().default(true),
  /** Tài khoản Telegram đã liên kết (id người dùng Telegram), để bấm "Tiếp nhận" ngay trong nhóm nhận báo. */
  telegramUserId: text("telegram_user_id").unique(),
  telegramName: text("telegram_name"),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** Cấu hình chung dạng key/value. Giá trị bí mật được mã hoá trước khi lưu. */
export const settings = pgTable("settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").notNull(),
  updatedAt: updatedAt(),
});

/** Mỗi bot là một "task" trên dashboard. */
export const bots = pgTable("bots", {
  id: id(),
  name: text("name").notNull(),
  description: text("description"),
  systemPrompt: text("system_prompt").notNull(),
  model: text("model").notNull(),
  visionModel: text("vision_model"),
  temperature: real("temperature").notNull().default(0.3),
  welcomeMessage: text("welcome_message"),
  handoffMessage: text("handoff_message"),
  /** Bản tiếng Anh, dùng khi khách nhắn tiếng Anh. Để trống thì dùng câu mặc định tiếng Anh. */
  welcomeMessageEn: text("welcome_message_en"),
  handoffMessageEn: text("handoff_message_en"),
  active: boolean("active").notNull().default(true),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

export const channels = pgTable(
  "channels",
  {
    id: id(),
    botId: uuid("bot_id")
      .notNull()
      .references(() => bots.id, { onDelete: "cascade" }),
    type: channelType("type").notNull(),
    name: text("name").notNull(),
    /** Token/secret của kênh, đã mã hoá. */
    config: jsonb("config").notNull().default({}),
    /** Chuỗi ngẫu nhiên dùng trong URL webhook để nhận diện kênh. */
    webhookKey: text("webhook_key").notNull().unique(),
    status: channelStatus("status").notNull().default("disconnected"),
    statusMessage: text("status_message"),
    enabled: boolean("enabled").notNull().default(true),
    lastCheckedAt: timestamp("last_checked_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("channels_bot_idx").on(t.botId)],
);

// ---------- Khách hàng & hội thoại ----------

export const contacts = pgTable(
  "contacts",
  {
    id: id(),
    channelId: uuid("channel_id")
      .notNull()
      .references(() => channels.id, { onDelete: "cascade" }),
    /** ID người dùng phía Zalo/Facebook/Telegram/widget. */
    externalId: text("external_id").notNull(),
    name: text("name"),
    phone: text("phone"),
    avatarUrl: text("avatar_url"),
    metadata: jsonb("metadata").notNull().default({}),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("contacts_channel_external_uq").on(t.channelId, t.externalId)],
);

export const conversations = pgTable(
  "conversations",
  {
    id: id(),
    botId: uuid("bot_id")
      .notNull()
      .references(() => bots.id, { onDelete: "cascade" }),
    /** null = hội thoại chat thử trong trang quản trị. */
    channelId: uuid("channel_id").references(() => channels.id, {
      onDelete: "set null",
    }),
    contactId: uuid("contact_id").references(() => contacts.id, {
      onDelete: "set null",
    }),
    isTest: boolean("is_test").notNull().default(false),
    status: conversationStatus("status").notNull().default("bot"),
    intent: customerIntent("intent").notNull().default("unknown"),
    assignedTo: uuid("assigned_to").references(() => users.id, {
      onDelete: "set null",
    }),
    unreadCount: integer("unread_count").notNull().default(0),
    /** Lúc bot chuyển cho nhân viên (để nhắc lại nếu chưa ai trả lời). */
    handoffAt: timestamp("handoff_at", { withTimezone: true }),
    /** Lần gần nhất gửi thông báo đẩy cho nhân viên về hội thoại này (chống báo dồn dập). */
    notifiedAt: timestamp("notified_at", { withTimezone: true }),
    /** Đã gửi thông báo nhắc lại cho lần chuyển nhân viên hiện tại. */
    remindedAt: timestamp("reminded_at", { withTimezone: true }),
    lastMessageAt: timestamp("last_message_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("conversations_bot_last_idx").on(t.botId, t.lastMessageAt),
    index("conversations_channel_idx").on(t.channelId),
    index("conversations_contact_idx").on(t.contactId),
  ],
);

export const messages = pgTable(
  "messages",
  {
    id: id(),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    role: messageRole("role").notNull(),
    content: text("content").notNull(),
    attachments: jsonb("attachments").notNull().default([]),
    /** ID tin nhắn phía nền tảng, dùng chống xử lý trùng. */
    externalId: text("external_id"),
    /** Tài liệu / cặp hỏi-đáp bot đã dùng để trả lời. */
    sources: jsonb("sources").notNull().default([]),
    model: text("model"),
    tokensIn: integer("tokens_in"),
    tokensOut: integer("tokens_out"),
    costUsd: numeric("cost_usd", { precision: 12, scale: 6 }),
    latencyMs: integer("latency_ms"),
    /** Bot báo không có thông tin để trả lời (gợi ý dạy thêm trên trang Tổng quan). */
    missingInfo: boolean("missing_info").notNull().default(false),
    createdById: uuid("created_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: createdAt(),
  },
  (t) => [
    index("messages_conversation_idx").on(t.conversationId, t.createdAt),
    uniqueIndex("messages_conversation_external_uq").on(
      t.conversationId,
      t.externalId,
    ),
  ],
);

export const leads = pgTable(
  "leads",
  {
    id: id(),
    botId: uuid("bot_id")
      .notNull()
      .references(() => bots.id, { onDelete: "cascade" }),
    conversationId: uuid("conversation_id").references(() => conversations.id, {
      onDelete: "set null",
    }),
    contactId: uuid("contact_id").references(() => contacts.id, {
      onDelete: "set null",
    }),
    type: customerIntent("type").notNull(),
    name: text("name"),
    phone: text("phone"),
    /** Thông tin bot thu thập được: loại xe, thời gian, số lượng... */
    data: jsonb("data").notNull().default({}),
    status: leadStatus("status").notNull().default("new"),
    note: text("note"),
    /** Thành viên giới thiệu khách (qua link giới thiệu, hoặc nhân viên nhập mã). */
    referrerId: uuid("referrer_id").references(() => members.id, { onDelete: "set null" }),
    /** Dịch vụ / sản phẩm khách đăng ký, để lấy % hoa hồng. */
    serviceId: uuid("service_id").references(() => siteServices.id, { onDelete: "set null" }),
    productId: uuid("product_id").references(() => products.id, { onDelete: "set null" }),
    /** Giá trị đơn (đồng) khi chốt thành công; thuê xe dài hạn = tiền tháng đầu. Dùng tính hoa hồng. */
    orderValue: bigint("order_value", { mode: "number" }),
    /** Đơn mua qua ưu đãi đối tác (nhân viên ghi nhận tay), để lấy % hoa hồng của ưu đãi. */
    offerId: uuid("offer_id").references((): AnyPgColumn => partnerOffers.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("leads_bot_created_idx").on(t.botId, t.createdAt),
    index("leads_referrer_idx").on(t.referrerId, t.createdAt),
  ],
);

// ---------- Kiến thức của bot ----------

export const knowledgeDocuments = pgTable(
  "knowledge_documents",
  {
    id: id(),
    botId: uuid("bot_id")
      .notNull()
      .references(() => bots.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    source: documentSource("source").notNull(),
    sourceUrl: text("source_url"),
    storagePath: text("storage_path"),
    mimeType: text("mime_type"),
    /** Văn bản đã trích xuất từ tài liệu (dùng để xem lại và xử lý lại). */
    content: text("content"),
    charCount: integer("char_count").notNull().default(0),
    status: documentStatus("status").notNull().default("pending"),
    error: text("error"),
    chunkCount: integer("chunk_count").notNull().default(0),
    createdById: uuid("created_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("knowledge_documents_bot_idx").on(t.botId)],
);

export const knowledgeChunks = pgTable(
  "knowledge_chunks",
  {
    id: id(),
    documentId: uuid("document_id")
      .notNull()
      .references(() => knowledgeDocuments.id, { onDelete: "cascade" }),
    botId: uuid("bot_id")
      .notNull()
      .references(() => bots.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    content: text("content").notNull(),
    embedding: vector("embedding", { dimensions: EMBEDDING_DIMENSIONS }),
    createdAt: createdAt(),
  },
  (t) => [
    index("knowledge_chunks_bot_idx").on(t.botId),
    index("knowledge_chunks_embedding_idx").using(
      "hnsw",
      t.embedding.op("vector_cosine_ops"),
    ),
  ],
);

/** Cặp hỏi-đáp mẫu: được ưu tiên hơn tài liệu khi bot trả lời. */
export const qaPairs = pgTable(
  "qa_pairs",
  {
    id: id(),
    botId: uuid("bot_id")
      .notNull()
      .references(() => bots.id, { onDelete: "cascade" }),
    question: text("question").notNull(),
    answer: text("answer").notNull(),
    embedding: vector("embedding", { dimensions: EMBEDDING_DIMENSIONS }),
    source: qaSource("source").notNull().default("manual"),
    sourceMessageId: uuid("source_message_id").references(() => messages.id, {
      onDelete: "set null",
    }),
    active: boolean("active").notNull().default(true),
    createdById: uuid("created_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("qa_pairs_bot_idx").on(t.botId),
    index("qa_pairs_embedding_idx").using(
      "hnsw",
      t.embedding.op("vector_cosine_ops"),
    ),
  ],
);

/** Lịch sử chỉnh sửa cặp hỏi-đáp, để xem lại và khôi phục. */
export const qaPairRevisions = pgTable(
  "qa_pair_revisions",
  {
    id: id(),
    qaPairId: uuid("qa_pair_id")
      .notNull()
      .references(() => qaPairs.id, { onDelete: "cascade" }),
    question: text("question").notNull(),
    answer: text("answer").notNull(),
    note: text("note"),
    editedById: uuid("edited_by_id").references(() => users.id, {
      onDelete: "set null",
    }),
    createdAt: createdAt(),
  },
  (t) => [index("qa_pair_revisions_pair_idx").on(t.qaPairId)],
);

// ---------- Chi phí AI ----------

/** Mỗi lần gọi model chat qua OpenRouter (chi phí do OpenRouter báo lại). */
export const aiUsage = pgTable(
  "ai_usage",
  {
    id: id(),
    botId: uuid("bot_id").references(() => bots.id, { onDelete: "cascade" }),
    conversationId: uuid("conversation_id").references(() => conversations.id, {
      onDelete: "set null",
    }),
    kind: aiUsageKind("kind").notNull(),
    isTest: boolean("is_test").notNull().default(false),
    model: text("model").notNull(),
    tokensIn: integer("tokens_in").notNull().default(0),
    tokensOut: integer("tokens_out").notNull().default(0),
    costUsd: numeric("cost_usd", { precision: 12, scale: 6 }),
    createdAt: createdAt(),
  },
  (t) => [index("ai_usage_created_idx").on(t.createdAt)],
);

// ---------- Hàng đợi việc nền (thay cho Redis) ----------

export const jobs = pgTable(
  "jobs",
  {
    id: id(),
    type: text("type").notNull(),
    payload: jsonb("payload").notNull().default({}),
    status: jobStatus("status").notNull().default("pending"),
    attempts: integer("attempts").notNull().default(0),
    maxAttempts: integer("max_attempts").notNull().default(5),
    runAt: timestamp("run_at", { withTimezone: true }).notNull().defaultNow(),
    lockedAt: timestamp("locked_at", { withTimezone: true }),
    lastError: text("last_error"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("jobs_status_run_at_idx").on(t.status, t.runAt)],
);

// ---------- Website công khai ----------

/** Dữ liệu nhị phân (ảnh). postgres.js trả về Buffer. */
const bytea = customType<{ data: Buffer; driverData: Buffer }>({
  dataType: () => "bytea",
});

export const postStatus = pgEnum("post_status", ["draft", "published"]);
/** Chuyên mục tin tức trên website. */
export const postCategory = pgEnum("post_category", [
  "news", // Tin hợp tác xã
  "recruitment", // Tuyển dụng
  "promotion", // Khuyến mãi
]);

/**
 * Ảnh tải lên cho website, lưu thẳng trong Postgres để không cần thêm dịch vụ lưu trữ.
 * Ảnh được thu nhỏ ở trình duyệt trước khi tải (tối đa 1600px) nên mỗi ảnh chỉ vài trăm KB.
 */
export const media = pgTable("media", {
  id: id(),
  mimeType: text("mime_type").notNull(),
  data: bytea("data").notNull(),
  size: integer("size").notNull(),
  width: integer("width"),
  height: integer("height"),
  fileName: text("file_name"),
  uploadedById: uuid("uploaded_by_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: createdAt(),
});

export const posts = pgTable(
  "posts",
  {
    id: id(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    excerpt: text("excerpt"),
    /** Nội dung Markdown. */
    content: text("content").notNull().default(""),
    category: postCategory("category").notNull().default("news"),
    status: postStatus("status").notNull().default("draft"),
    coverImageId: uuid("cover_image_id").references(() => media.id, { onDelete: "set null" }),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    authorId: uuid("author_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("posts_status_published_idx").on(t.status, t.publishedAt)],
);

/** Thiết bị (trình duyệt / điện thoại) của nhân viên đã bật thông báo đẩy. */
export const pushSubscriptions = pgTable(
  "push_subscriptions",
  {
    id: id(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    endpoint: text("endpoint").notNull().unique(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    /** Tên thiết bị đoán từ trình duyệt, để nhân viên nhận ra trong danh sách. */
    device: text("device"),
    createdAt: createdAt(),
    lastSuccessAt: timestamp("last_success_at", { withTimezone: true }),
  },
  (t) => [index("push_subscriptions_user_idx").on(t.userId)],
);

/**
 * Nhóm chat (hiện là nhóm Telegram) nhận tin báo khi khách cần nhân viên, khách đăng ký tư vấn...
 * Bộ lọc dạng mảng: mảng rỗng = nhận tất cả.
 */
export const notifyGroups = pgTable(
  "notify_groups",
  {
    id: id(),
    /** Bot Telegram (kênh) dùng để gửi vào nhóm. */
    channelId: uuid("channel_id")
      .notNull()
      .references(() => channels.id, { onDelete: "cascade" }),
    chatId: text("chat_id").notNull(),
    /** Chủ đề (topic) trong nhóm dạng diễn đàn; chuỗi rỗng = gửi vào nhóm chung. */
    threadId: text("thread_id").notNull().default(""),
    title: text("title").notNull(),
    enabled: boolean("enabled").notNull().default(true),
    /** Sự kiện nhận báo (NOTIFY_EVENT_LABELS), ví dụ handoff | reminder | message | web_lead | driver_signup. */
    events: text("events").array().notNull().default(["handoff", "reminder", "web_lead", "driver_signup"]),
    /** Nhóm khách (customer_intent) được báo; rỗng = mọi nhóm. */
    intents: text("intents").array().notNull().default([]),
    /** Kênh khách nhắn (channel_type) được báo; rỗng = mọi kênh. */
    channelTypes: text("channel_types").array().notNull().default([]),
    /** Che số điện thoại khách trong tin báo. */
    hidePhone: boolean("hide_phone").notNull().default(false),
    lastSentAt: timestamp("last_sent_at", { withTimezone: true }),
    lastError: text("last_error"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("notify_groups_chat_uq").on(t.channelId, t.chatId, t.threadId)],
);

/**
 * Tin báo về một hội thoại đã gửi vào nhóm, để sửa lại khi có người tiếp nhận / để bot xử lý / đóng
 * (gỡ nút Tiếp nhận, ghi ai đã nhận).
 */
export const notifyMessages = pgTable(
  "notify_messages",
  {
    id: id(),
    groupId: uuid("group_id")
      .notNull()
      .references(() => notifyGroups.id, { onDelete: "cascade" }),
    conversationId: uuid("conversation_id")
      .notNull()
      .references(() => conversations.id, { onDelete: "cascade" }),
    chatId: text("chat_id").notNull(),
    messageId: integer("message_id").notNull(),
    /** Nội dung HTML gốc của tin, để sửa lại mà vẫn giữ nguyên phần đầu. */
    html: text("html").notNull(),
    /** Trạng thái đã thể hiện trên tin: open | human:<userId> | bot | closed. */
    state: text("state").notNull().default("open"),
    createdAt: createdAt(),
  },
  (t) => [index("notify_messages_conversation_idx").on(t.conversationId, t.createdAt)],
);

// ---------- Dịch vụ và sản phẩm trên website ----------

/** Nội dung một dịch vụ theo một ngôn ngữ (lưu trong cột jsonb `content`). */
export type ServiceContent = {
  title: string;
  audience: string;
  summary: string;
  intro: string;
  benefits: string[];
  requirements: string[];
  steps: { title: string; text: string }[];
  faqs: { q: string; a: string }[];
};

/**
 * Dịch vụ hiện ở mục "Dịch vụ và tư vấn" của website. Admin sửa trong Website → Dịch vụ.
 * `slug` (tiếng Việt) cũng là mã dịch vụ lưu trong form đăng ký.
 * Bản tiếng Anh không bắt buộc: thiếu thì dịch vụ không hiện ở website /en.
 */
export const siteServices = pgTable(
  "site_services",
  {
    id: id(),
    slug: text("slug").notNull().unique(),
    slugEn: text("slug_en").unique(),
    /** Nhóm khách khi tạo khách tiềm năng từ form đăng ký của dịch vụ. */
    intent: customerIntent("intent").notNull().default("other"),
    /** % hoa hồng giới thiệu. Để trống = dùng mức mặc định. */
    commissionRate: numeric("commission_rate", { precision: 5, scale: 2, mode: "number" }),
    icon: text("icon").notNull().default("briefcase"),
    content: jsonb("content").$type<{ vi: ServiceContent; en: ServiceContent | null }>().notNull(),
    published: boolean("published").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("site_services_order_idx").on(t.published, t.sortOrder)],
);

/** Danh mục sản phẩm (Dầu nhớt, Phụ kiện xe, Thiết bị định vị...). */
export const productCategories = pgTable("product_categories", {
  id: id(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
  sortOrder: integer("sort_order").notNull().default(0),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
});

/** Sản phẩm bán tại hợp tác xã. Website chỉ hiển thị và nhận đăng ký tư vấn, không thanh toán online. */
export const products = pgTable(
  "products",
  {
    id: id(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    categoryId: uuid("category_id").references(() => productCategories.id, { onDelete: "set null" }),
    /** Giá bán (đồng). Để trống = "Liên hệ". */
    price: integer("price"),
    /** Giá trước khi giảm (đồng), hiện gạch ngang. */
    oldPrice: integer("old_price"),
    /** % hoa hồng giới thiệu. Để trống = dùng mức mặc định. */
    commissionRate: numeric("commission_rate", { precision: 5, scale: 2, mode: "number" }),
    summary: text("summary"),
    /** Mô tả chi tiết, Markdown. */
    description: text("description").notNull().default(""),
    imageId: uuid("image_id").references(() => media.id, { onDelete: "set null" }),
    published: boolean("published").notNull().default(true),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("products_category_idx").on(t.categoryId, t.published, t.sortOrder)],
);

// ---------- Thành viên & hoa hồng giới thiệu ----------

export const memberType = pgEnum("member_type", ["driver", "cooperative", "collaborator", "partner"]);
export const memberStatus = pgEnum("member_status", ["pending", "active", "locked", "rejected"]);
export const commissionStatus = pgEnum("commission_status", ["pending", "approved", "paid", "cancelled"]);

/**
 * Thành viên (tài xế, xã viên, cộng tác viên, đối tác): tự đăng ký ở /thanh-vien, quản trị viên duyệt.
 * Tách riêng với `users` (nhân viên / quản trị viên), đăng nhập bằng số điện thoại.
 */
export const members = pgTable(
  "members",
  {
    id: id(),
    phone: text("phone").notNull().unique(),
    name: text("name").notNull(),
    passwordHash: text("password_hash").notNull(),
    type: memberType("type").notNull(),
    status: memberStatus("status").notNull().default("pending"),
    /** Mã giới thiệu, dùng trong link `?ref=MÃ`. */
    refCode: text("ref_code").notNull().unique(),
    /** Người đã mời thành viên này (chỉ để biết, không tính hoa hồng nhiều tầng). */
    invitedById: uuid("invited_by_id"),
    email: text("email"),
    /** CCCD / mã số thuế, dùng khi chi trả hoa hồng. */
    idNumber: text("id_number"),
    bankName: text("bank_name"),
    bankAccount: text("bank_account"),
    bankHolder: text("bank_holder"),
    /** Ghi chú nội bộ của quản trị viên, thành viên không thấy. */
    note: text("note"),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    approvedBy: uuid("approved_by").references(() => users.id, { onDelete: "set null" }),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    /** Nhận báo chuyến đi qua bot Zalo / Telegram của HTX (thành viên tự kết nối bằng mã). */
    notifyChannelId: uuid("notify_channel_id").references(() => channels.id, { onDelete: "set null" }),
    notifyChatId: text("notify_chat_id"),
    notifyName: text("notify_name"),
    notifyLinkedAt: timestamp("notify_linked_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("members_status_idx").on(t.status, t.createdAt)],
);

/**
 * Hoa hồng giới thiệu: mỗi khách tiềm năng chốt thành công có người giới thiệu sinh một khoản.
 * Chờ duyệt → Đã duyệt → Đã chi trả (hoặc Huỷ). Số tiền = giá trị đơn × % lúc tạo; quản trị viên sửa được % khi chưa chi trả.
 */
export const commissions = pgTable(
  "commissions",
  {
    id: id(),
    memberId: uuid("member_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    leadId: uuid("lead_id")
      .unique()
      .references(() => leads.id, { onDelete: "set null" }),
    /** Mô tả ngắn: dịch vụ / sản phẩm và tên khách (đã che số), giữ lại kể cả khi phiếu khách bị xoá. */
    title: text("title").notNull(),
    baseAmount: bigint("base_amount", { mode: "number" }).notNull(),
    rate: numeric("rate", { precision: 5, scale: 2, mode: "number" }).notNull(),
    amount: bigint("amount", { mode: "number" }).notNull(),
    status: commissionStatus("status").notNull().default("pending"),
    note: text("note"),
    approvedAt: timestamp("approved_at", { withTimezone: true }),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    /** Mã chuyển khoản / đợt chi trả. */
    payoutRef: text("payout_ref"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("commissions_member_idx").on(t.memberId, t.createdAt), index("commissions_status_idx").on(t.status)],
);

// ---------- Dịch vụ của thành viên: hợp đồng và chuyến đi ----------

export const contractStatus = pgEnum("contract_status", ["pending", "active", "ended", "cancelled"]);
export const contractCycle = pgEnum("contract_cycle", ["once", "monthly"]);
export const tripStatus = pgEnum("trip_status", ["assigned", "accepted", "declined", "completed", "cancelled"]);

/**
 * Hợp đồng / dịch vụ thành viên đang dùng: thuê xe, phù hiệu, bảo hiểm, đơn mua hàng...
 * Nhân viên tạo; thành viên xem ở /thanh-vien/dich-vu kèm lịch thanh toán.
 */
export const contracts = pgTable(
  "contracts",
  {
    id: id(),
    code: text("code").notNull().unique(),
    memberId: uuid("member_id")
      .notNull()
      .references(() => members.id, { onDelete: "cascade" }),
    /** Tên hợp đồng, ví dụ "Thuê xe VinFast VF5 – ca 24h". */
    title: text("title").notNull(),
    serviceId: uuid("service_id").references(() => siteServices.id, { onDelete: "set null" }),
    productId: uuid("product_id").references(() => products.id, { onDelete: "set null" }),
    /** Xe / biển số (thuê xe). */
    vehicle: text("vehicle"),
    startDate: date("start_date").notNull(),
    /** Để trống = không thời hạn. */
    endDate: date("end_date"),
    /** Số tiền mỗi kỳ (monthly) hoặc tổng tiền (once), đồng. */
    amount: bigint("amount", { mode: "number" }).notNull().default(0),
    cycle: contractCycle("cycle").notNull().default("monthly"),
    deposit: bigint("deposit", { mode: "number" }).notNull().default(0),
    status: contractStatus("status").notNull().default("active"),
    /** Ghi chú thành viên đọc được. */
    note: text("note"),
    /** Ghi chú nội bộ, thành viên không thấy. */
    internalNote: text("internal_note"),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("contracts_member_idx").on(t.memberId, t.status), index("contracts_status_idx").on(t.status, t.endDate)],
);

/** Các kỳ thanh toán của hợp đồng. Quá hạn = đến hạn mà chưa trả (tính khi hiển thị). */
export const contractPayments = pgTable(
  "contract_payments",
  {
    id: id(),
    contractId: uuid("contract_id")
      .notNull()
      .references(() => contracts.id, { onDelete: "cascade" }),
    label: text("label").notNull(),
    dueDate: date("due_date").notNull(),
    amount: bigint("amount", { mode: "number" }).notNull(),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    note: text("note"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("contract_payments_contract_idx").on(t.contractId, t.dueDate), index("contract_payments_due_idx").on(t.dueDate)],
);

/**
 * Chuyến đi chở khách do HTX giới thiệu, giao cho tài xế thành viên.
 * Đã giao → tài xế Nhận / Từ chối → Hoàn thành (hoặc nhân viên Huỷ).
 */
export const trips = pgTable(
  "trips",
  {
    id: id(),
    code: text("code").notNull().unique(),
    memberId: uuid("member_id").references(() => members.id, { onDelete: "set null" }),
    pickup: text("pickup").notNull(),
    dropoff: text("dropoff").notNull(),
    pickupAt: timestamp("pickup_at", { withTimezone: true }).notNull(),
    passengerName: text("passenger_name"),
    /** Chỉ hiện cho tài xế sau khi nhận chuyến. */
    passengerPhone: text("passenger_phone"),
    passengers: integer("passengers"),
    vehicleType: text("vehicle_type"),
    /** Giá khách trả (đồng). */
    price: bigint("price", { mode: "number" }).notNull().default(0),
    /** % phí HTX giữ lại; phí = giá × %. Tài xế nhận = giá − phí. */
    feeRate: numeric("fee_rate", { precision: 5, scale: 2, mode: "number" }).notNull().default(0),
    fee: bigint("fee", { mode: "number" }).notNull().default(0),
    status: tripStatus("status").notNull().default("assigned"),
    /** Ghi chú cho tài xế. */
    note: text("note"),
    internalNote: text("internal_note"),
    declineReason: text("decline_reason"),
    acceptedAt: timestamp("accepted_at", { withTimezone: true }),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("trips_member_idx").on(t.memberId, t.pickupAt), index("trips_status_idx").on(t.status, t.pickupAt)],
);

// ---------- Đối tác và ưu đãi ----------

export const partnerStatus = pgEnum("partner_status", ["active", "hidden"]);
export const offerStatus = pgEnum("offer_status", ["pending", "approved", "rejected", "hidden"]);

/** Đối tác cung cấp sản phẩm / dịch vụ; quản trị tạo, có thể gắn một tài khoản thành viên loại "Đối tác". */
export const partners = pgTable(
  "partners",
  {
    id: id(),
    slug: text("slug").notNull().unique(),
    name: text("name").notNull(),
    logoId: uuid("logo_id").references(() => media.id, { onDelete: "set null" }),
    description: text("description"),
    website: text("website"),
    /** Tài khoản thành viên của đối tác: tự đăng ưu đãi (chờ duyệt) và xem lượt bấm. */
    memberId: uuid("member_id")
      .unique()
      .references(() => members.id, { onDelete: "set null" }),
    status: partnerStatus("status").notNull().default("active"),
    sortOrder: integer("sort_order").notNull().default(0),
    /** Ghi chú nội bộ (thoả thuận hoa hồng, liên hệ...). */
    note: text("note"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("partners_status_idx").on(t.status, t.sortOrder)],
);

/** Ưu đãi của đối tác: link sang trang đối tác kèm mã coupon (chỉ thành viên / khách được giới thiệu thấy mã). */
export const partnerOffers = pgTable(
  "partner_offers",
  {
    id: id(),
    partnerId: uuid("partner_id")
      .notNull()
      .references(() => partners.id, { onDelete: "cascade" }),
    title: text("title").notNull(),
    description: text("description"),
    imageId: uuid("image_id").references(() => media.id, { onDelete: "set null" }),
    /** Trang đích bên đối tác (https). */
    url: text("url").notNull(),
    couponCode: text("coupon_code"),
    /** Ví dụ "Giảm 10%", "Tặng 1 lần thay nhớt". */
    discountText: text("discount_text"),
    validFrom: date("valid_from"),
    validTo: date("valid_to"),
    /** Tên tham số gắn mã thành viên vào link đối tác (ví dụ "ref"); trống = không gắn. */
    refParam: text("ref_param"),
    /** % hoa hồng cho thành viên khi nhân viên ghi nhận đơn; trống = % mặc định. */
    commissionRate: numeric("commission_rate", { precision: 5, scale: 2, mode: "number" }),
    status: offerStatus("status").notNull().default("pending"),
    rejectReason: text("reject_reason"),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("partner_offers_partner_idx").on(t.partnerId, t.status), index("partner_offers_status_idx").on(t.status)],
);

/** Lượt bấm "Lấy ưu đãi" (qua /go/[id]). Một khách bấm nhiều lần trong 30 phút chỉ tính một. */
export const offerClicks = pgTable(
  "offer_clicks",
  {
    id: id(),
    offerId: uuid("offer_id")
      .notNull()
      .references(() => partnerOffers.id, { onDelete: "cascade" }),
    /** Thành viên giới thiệu (cookie link ?ref=), không tính khi thành viên tự bấm. */
    referrerId: uuid("referrer_id").references(() => members.id, { onDelete: "set null" }),
    /** Thành viên đang đăng nhập bấm (nếu có). */
    viewerId: uuid("viewer_id").references(() => members.id, { onDelete: "set null" }),
    /** Băm IP + trình duyệt, chỉ để lọc bấm trùng. */
    visitor: text("visitor").notNull(),
    createdAt: createdAt(),
  },
  (t) => [
    index("offer_clicks_offer_idx").on(t.offerId, t.createdAt),
    index("offer_clicks_referrer_idx").on(t.referrerId, t.createdAt),
    index("offer_clicks_visitor_idx").on(t.visitor, t.createdAt),
  ],
);

/**
 * Lượt xem trang trên website công khai (bộ đếm riêng, không qua Google).
 * Không lưu IP: chỉ mã khách ngẫu nhiên do trình duyệt tạo (localStorage) và mã phiên.
 * Nhân viên đang đăng nhập và bot không được tính. Xoá sau 400 ngày (cron maintenance).
 */
export const pageViews = pgTable(
  "page_views",
  {
    id: id(),
    /** Mã khách ngẫu nhiên, giữ trên trình duyệt (localStorage). */
    visitorId: text("visitor_id").notNull(),
    /** Mã phiên: hết hạn sau 30 phút không hoạt động. */
    sessionId: text("session_id").notNull(),
    /** Lần đầu trình duyệt này vào website. */
    isNew: boolean("is_new").notNull().default(false),
    path: text("path").notNull(),
    /** Tên miền trang dẫn tới (không lưu cả đường dẫn). */
    referrerHost: text("referrer_host"),
    /** Nguồn đã phân loại: Google, Facebook, Zalo, Trực tiếp, Nội bộ... */
    source: text("source").notNull(),
    utmCampaign: text("utm_campaign"),
    device: text("device").notNull(),
    browser: text("browser").notNull(),
    os: text("os").notNull(),
    country: text("country"),
    city: text("city"),
    /** Lần cuối trang còn mở (trình duyệt báo mỗi 30 giây), để tính thời gian xem và người đang online. */
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    index("page_views_created_idx").on(t.createdAt),
    index("page_views_session_idx").on(t.sessionId, t.createdAt),
    index("page_views_visitor_idx").on(t.visitorId, t.createdAt),
  ],
);

export type User = typeof users.$inferSelect;
export type Bot = typeof bots.$inferSelect;
export type Channel = typeof channels.$inferSelect;
export type UserRole = (typeof userRole.enumValues)[number];
export type PostCategory = (typeof postCategory.enumValues)[number];
export type PostStatus = (typeof postStatus.enumValues)[number];
export type CustomerIntent = (typeof customerIntent.enumValues)[number];
export type SiteService = typeof siteServices.$inferSelect;
export type Product = typeof products.$inferSelect;
export type ProductCategory = typeof productCategories.$inferSelect;
export type Member = typeof members.$inferSelect;
export type MemberType = (typeof memberType.enumValues)[number];
export type MemberStatus = (typeof memberStatus.enumValues)[number];
export type CommissionStatus = (typeof commissionStatus.enumValues)[number];
export type Commission = typeof commissions.$inferSelect;
export type Contract = typeof contracts.$inferSelect;
export type ContractStatus = (typeof contractStatus.enumValues)[number];
export type ContractCycle = (typeof contractCycle.enumValues)[number];
export type ContractPayment = typeof contractPayments.$inferSelect;
export type Trip = typeof trips.$inferSelect;
export type TripStatus = (typeof tripStatus.enumValues)[number];

export type Partner = typeof partners.$inferSelect;
export type PartnerStatus = (typeof partnerStatus.enumValues)[number];
export type PartnerOffer = typeof partnerOffers.$inferSelect;
export type OfferStatus = (typeof offerStatus.enumValues)[number];
