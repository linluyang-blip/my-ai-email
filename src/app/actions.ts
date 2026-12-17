"use server";

import type { DailyBriefingResponse } from "@/lib/gemini";
import { sendBriefing, type SendBriefingResult } from "@/lib/send-briefing";

/** 首頁按鈕用：在伺服器端寄出畫面上的晨報，不需要把 CRON_SECRET 交給瀏覽器 */
export async function sendBriefingAction(
  data: DailyBriefingResponse,
): Promise<SendBriefingResult> {
  return sendBriefing(data);
}
