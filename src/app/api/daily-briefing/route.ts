import { connection } from "next/server";
import { getDailyBriefing } from "@/lib/briefing";

export async function GET() {
  // 每次請求都取得最新資料，不在 build 時預先產生
  await connection();

  return Response.json(await getDailyBriefing());
}
