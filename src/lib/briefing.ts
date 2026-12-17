import { toTaipeiDate } from "./date";
import { generateBriefing, type DailyBriefingResponse } from "./gemini";
import { getTodayTechNews } from "./news";
import { getTsmcPreviousClose } from "./stock";
import { getTodayWeather } from "./weather";

/** 取得今天的晨報；單一來源失敗時記錄在 errors，不影響其他資料 */
export async function getDailyBriefing(): Promise<DailyBriefingResponse> {
  const errors: Record<string, string> = {};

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

  return {
    date: toTaipeiDate(new Date()),
    briefing,
    weather,
    stock,
    news,
    errors,
  };
}
