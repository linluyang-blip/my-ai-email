import { EmailRecordModel } from "@/models/email-record";
import type { SentEmail } from "./email";
import type { Briefing, DailyBriefingResponse } from "./gemini";
import { connectDB } from "./mongodb";
import type { NewsItem } from "./news";
import type { Stock } from "./stock";
import type { Weather } from "./weather";

export async function saveEmailRecord(
  email: SentEmail,
  { date, briefing, weather, stock, news }: DailyBriefingResponse,
): Promise<void> {
  await connectDB();
  await new EmailRecordModel({
    ...email,
    date,
    briefing,
    weather,
    stock,
    news,
  }).save();
}

/** 指定日期（YYYY-MM-DD）的晨報是否有寄出紀錄 */
export async function hasEmailRecord(date: string): Promise<boolean> {
  await connectDB();
  return (await EmailRecordModel.exists({ date })) !== null;
}

/** /api/email-records 的單筆格式；不含收件人與 Resend ID */
export type EmailRecordItem = {
  id: string;
  subject: string;
  /** ISO 8601 */
  sentAt: string;
  /** 晨報日期，格式為 YYYY-MM-DD */
  date: string;
  briefing: Briefing | null;
  weather: Weather | null;
  stock: Stock | null;
  news: NewsItem[] | null;
};

/** 取得最近寄出的晨報，新的在前 */
export async function listEmailRecords(limit = 30): Promise<EmailRecordItem[]> {
  await connectDB();
  const records = await EmailRecordModel.find()
    .sort({ sentAt: -1 })
    .limit(limit)
    .select("-to -resendId")
    .lean();

  return records.map((record) => ({
    id: String(record._id),
    subject: record.subject,
    sentAt: record.sentAt.toISOString(),
    date: record.date,
    briefing: (record.briefing as Briefing | null) ?? null,
    weather: (record.weather as Weather | null) ?? null,
    stock: (record.stock as Stock | null) ?? null,
    news:
      record.news?.map((item) => ({
        title: item.title ?? "",
        link: item.link ?? "",
        publishedAt: item.publishedAt?.toISOString() ?? "",
      })) ?? null,
  }));
}
