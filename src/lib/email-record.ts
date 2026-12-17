import { EmailRecordModel } from "@/models/email-record";
import type { SentEmail } from "./email";
import type { DailyBriefingResponse } from "./gemini";
import { connectDB } from "./mongodb";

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
