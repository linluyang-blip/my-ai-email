import { EmailRecordModel } from "@/models/email-record";
import type { FailedEmail, SentEmail } from "./email";
import type { Briefing, DailyBriefingResponse } from "./gemini";
import { connectDB } from "./mongodb";
import type { Gold } from "./gold";
import type { NewsItem } from "./news";
import type { Stock } from "./stock";
import type { Weather } from "./weather";

export async function saveEmailRecord(
  email: SentEmail | FailedEmail,
  { date, briefing, weather, stock, gold, news }: DailyBriefingResponse,
): Promise<void> {
  await connectDB();
  await new EmailRecordModel({
    ...email,
    date,
    briefing,
    weather,
    stock,
    gold,
    news,
  }).save();
}

/** 指定日期（YYYY-MM-DD）的晨報是否有成功寄出的紀錄 */
export async function hasEmailRecord(date: string): Promise<boolean> {
  await connectDB();
  return (await EmailRecordModel.exists({ date, status: { $ne: "failed" } })) !== null;
}

/** 錯誤訊息會顯示在公開的首頁，遮住可能出現的信箱 */
function maskEmails(text: string): string {
  return text.replace(/[^\s@()<>"']+@[^\s@()<>"']+/g, "***");
}

/** /api/email-records 的單筆格式；不含收件人與 Resend ID */
export type EmailRecordItem = {
  id: string;
  status: "sent" | "failed";
  /** 寄信失敗的原因 */
  error?: string;
  subject: string;
  /** ISO 8601；寄信失敗時為嘗試寄信的時間 */
  sentAt: string;
  /** 晨報日期，格式為 YYYY-MM-DD */
  date: string;
  briefing: Briefing | null;
  weather: Weather | null;
  stock: Stock | null;
  /** 加入黃金報價之前的舊紀錄沒有這個欄位 */
  gold?: Gold | null;
  news: NewsItem[] | null;
};

/** 取得最近的寄信紀錄（含失敗），新的在前 */
export async function listEmailRecords(limit = 30): Promise<EmailRecordItem[]> {
  await connectDB();
  const records = await EmailRecordModel.find()
    .sort({ sentAt: -1 })
    .limit(limit)
    .select("-to -resendId")
    .lean();

  return records.map((record) => ({
    id: String(record._id),
    status: record.status === "failed" ? "failed" : "sent",
    error: record.error ? maskEmails(record.error) : undefined,
    subject: record.subject,
    sentAt: record.sentAt.toISOString(),
    date: record.date,
    briefing: (record.briefing as Briefing | null) ?? null,
    weather: (record.weather as Weather | null) ?? null,
    stock: (record.stock as Stock | null) ?? null,
    gold: record.gold as Gold | null | undefined,
    news:
      record.news?.map((item) => ({
        title: item.title ?? "",
        link: item.link ?? "",
        publishedAt: item.publishedAt?.toISOString() ?? "",
      })) ?? null,
  }));
}
