import { after, connection } from "next/server";
import { isAuthorized } from "@/lib/auth";
import { getDailyBriefing } from "@/lib/briefing";
import { sendBriefing } from "@/lib/send-briefing";

// Gemini 重試時可能超過一分鐘，保留足夠的執行時間
export const maxDuration = 120;

/** 給 cron-job.org 定時呼叫，需帶 Authorization: Bearer <CRON_SECRET> */
export async function GET(request: Request) {
  await connection();

  if (!isAuthorized(request)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  // cron-job.org 等待回應的時間有限，所以先回應，再於背景產生晨報並寄信
  after(async () => {
    const result = await sendBriefing(await getDailyBriefing());
    console.log("[send-email] 排程執行結果", result);
  });

  return Response.json({ ok: true, message: "已開始寄送" }, { status: 202 });
}
