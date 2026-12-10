import { requireAdmin } from "@/lib/auth";
import { getDefaultBot } from "@/lib/bots";
import { getOpenRouterPublic } from "@/lib/ai/config";
import { listChatModels, type ModelInfo } from "@/lib/ai/openrouter";
import { PageHeader } from "@/components/page-header";
import { ApiKeyCard } from "./api-key-card";
import { BotSettingsForm } from "./bot-settings-form";

// Server Action trên trang này có thể gọi AI / nền tảng nhắn tin (Vercel mặc định giới hạn thời gian chạy).
export const maxDuration = 60;

export const metadata = { title: "AI & Model" };

export default async function AiSettingsPage() {
  await requireAdmin();
  const [bot, openrouter] = await Promise.all([getDefaultBot(), getOpenRouterPublic()]);

  let models: ModelInfo[] = [];
  let modelsError: string | undefined;
  try {
    models = await listChatModels();
  } catch {
    modelsError = "Không tải được danh sách model từ OpenRouter. Kiểm tra kết nối mạng rồi tải lại trang.";
  }

  return (
    <>
      <PageHeader title="AI & Model" description="Kết nối OpenRouter và cấu hình cách bot trả lời" />
      <div className="grid gap-6">
        <ApiKeyCard {...openrouter} />
        <BotSettingsForm
          bot={{
            id: bot.id,
            name: bot.name,
            model: bot.model,
            visionModel: bot.visionModel,
            temperature: bot.temperature,
            systemPrompt: bot.systemPrompt,
            welcomeMessage: bot.welcomeMessage,
            handoffMessage: bot.handoffMessage,
            welcomeMessageEn: bot.welcomeMessageEn,
            handoffMessageEn: bot.handoffMessageEn,
          }}
          models={models.map(({ id, name, promptPrice, completionPrice, vision, contextLength }) => ({
            id,
            name,
            promptPrice,
            completionPrice,
            vision,
            contextLength,
          }))}
          modelsError={modelsError}
        />
      </div>
    </>
  );
}
