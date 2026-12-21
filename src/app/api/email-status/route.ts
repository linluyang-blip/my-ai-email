import { connection } from "next/server";
import { isAuthorized } from "@/lib/auth";
import { toTaipeiDate } from "@/lib/date";
import { hasEmailRecord } from "@/lib/email-record";

/**
 * 給 cron-job.org 在寄信排程之後呼叫，需帶 Authorization: Bearer <CRON_SECRET>。
 * 今天沒有成功寄出的紀錄時回應 500，由 cron-job.org 寄出失敗通知；
 * 不用 Resend 通知，因為 Resend 本身故障時通知也會寄不出去。
 */
export async function GET(request: Request) {
  await connection();

  if (!isAuthorized(request)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  const date = toTaipeiDate(new Date());
  try {
    if (await hasEmailRecord(date)) return Response.json({ ok: true, date });
  } catch (error) {
    console.error("[email-status] 讀取寄信紀錄失敗", error);
    return Response.json(
      { ok: false, date, error: "無法讀取資料庫，不能確認今天是否已寄信" },
      { status: 500 },
    );
  }

  console.error(`[email-status] ${date} 沒有成功寄出的紀錄`);
  return Response.json(
    { ok: false, date, error: "今天沒有成功寄出的紀錄，可能是寄信失敗或紀錄沒有存檔" },
    { status: 500 },
  );
}
