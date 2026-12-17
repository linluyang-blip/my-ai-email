import { connection } from "next/server";
import { toTaipeiDate } from "@/lib/date";
import { generateBriefing, type DailyBriefingResponse } from "@/lib/gemini";
import { getTodayTechNews } from "@/lib/news";
import { getTsmcPreviousClose } from "@/lib/stock";
import { getTodayWeather } from "@/lib/weather";

export async function GET() {
  // 每次請求都取得最新資料，不在 build 時預先產生
  await connection();

  const errors: Record<string, string> = {};

  // 單一來源失敗時記錄錯誤並回傳 null，不影響其他資料
  async function attempt<T>(name: string, task: Promise<T>): Promise<T | null> {
    try {
      return await task;
    } catch (error) {
      console.error(`[daily-briefing] ${name}`, error);
      errors[name] = error instanceof Error ? error.message : String(error);
      return null;
    }
  }

  const [weather, stock, news] = await Promise.all([
    attempt("weather", getTodayWeather()),
    attempt("stock", getTsmcPreviousClose()),
    attempt("news", getTodayTechNews()),
  ]);
  const briefing = await attempt(
    "briefing",
    generateBriefing({ weather, stock, news }),
  );

  return Response.json({
    date: toTaipeiDate(new Date()),
    briefing,
    weather,
    stock,
    news,
    errors,
  } satisfies DailyBriefingResponse);
}
