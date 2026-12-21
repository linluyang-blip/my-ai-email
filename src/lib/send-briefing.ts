import { createBriefingEmail, sendEmail, TO } from "./email";
import { saveEmailRecord } from "./email-record";
import type { DailyBriefingResponse } from "./gemini";

/** 信已寄出時 ok 為 true；saveError 有值代表紀錄沒有存進資料庫 */
export type SendBriefingResult =
  | { ok: true; saveError?: string }
  | { ok: false; error: string; saveError?: string };

function toMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** 寄出晨報並存檔，寄信失敗也會留下紀錄，排程與首頁按鈕共用 */
export async function sendBriefing(
  data: DailyBriefingResponse,
): Promise<SendBriefingResult> {
  let subject = "每日晨報";
  let sent;
  try {
    const email = createBriefingEmail(data);
    subject = email.subject;
    sent = await sendEmail(email);
  } catch (error) {
    console.error("[send-briefing] 寄信失敗", error);
    const message = toMessage(error);
    const saveError = await trySave(
      { status: "failed", error: message, to: TO, subject, sentAt: new Date() },
      data,
    );
    return { ok: false, error: message, saveError };
  }

  // 信已經寄出，存檔失敗時不能回報成寄信失敗，否則會重複寄信
  return { ok: true, saveError: await trySave(sent, data) };
}

/** 儲存紀錄；失敗時回傳錯誤訊息，不拋出錯誤 */
async function trySave(
  ...args: Parameters<typeof saveEmailRecord>
): Promise<string | undefined> {
  try {
    await saveEmailRecord(...args);
  } catch (error) {
    console.error("[send-briefing] 儲存紀錄失敗", error);
    return toMessage(error);
  }
}
