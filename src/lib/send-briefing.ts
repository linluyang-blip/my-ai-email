import { createBriefingEmail, sendEmail } from "./email";
import { saveEmailRecord } from "./email-record";
import type { DailyBriefingResponse } from "./gemini";

/** 信已寄出時 ok 為 true；此時 saveError 有值代表紀錄沒有存進資料庫 */
export type SendBriefingResult =
  | { ok: true; saveError?: string }
  | { ok: false; error: string };

function toMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** 寄出晨報並存檔，排程與首頁按鈕共用 */
export async function sendBriefing(
  data: DailyBriefingResponse,
): Promise<SendBriefingResult> {
  let sent;
  try {
    sent = await sendEmail(createBriefingEmail(data));
  } catch (error) {
    console.error("[send-briefing] 寄信失敗", error);
    return { ok: false, error: toMessage(error) };
  }

  // 信已經寄出，存檔失敗時不能回報成寄信失敗，否則會重複寄信
  try {
    await saveEmailRecord(sent, data);
    return { ok: true };
  } catch (error) {
    console.error("[send-briefing] 儲存紀錄失敗", error);
    return { ok: true, saveError: toMessage(error) };
  }
}
