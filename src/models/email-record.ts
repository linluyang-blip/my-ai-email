import mongoose, { Schema, type InferSchemaType, type Model } from "mongoose";

const briefingSchema = new Schema(
  {
    weatherSummary: String,
    stockSummary: String,
    goldSummary: String,
    newsSummary: String,
    encouragement: String,
  },
  { _id: false },
);

const weatherSchema = new Schema(
  {
    location: String,
    date: String,
    condition: String,
    currentTemperature: Number,
    maxTemperature: Number,
    minTemperature: Number,
    rainProbability: Number,
  },
  { _id: false },
);

const stockSchema = new Schema(
  {
    symbol: String,
    name: String,
    date: String,
    open: Number,
    high: Number,
    low: Number,
    close: Number,
    change: Number,
    changePercent: Number,
  },
  { _id: false },
);

const goldSchema = new Schema(
  {
    date: String,
    twdPerGram: Number,
    usdPerOunce: Number,
    change: Number,
    changePercent: Number,
  },
  { _id: false },
);

const newsSchema = new Schema(
  { title: String, link: String, publishedAt: Date },
  { _id: false },
);

/** 每次寄信就新增一筆，失敗也會記錄；取得失敗的資料會存成 null */
const emailRecordSchema = new Schema({
  /** 加入這個欄位之前的舊紀錄沒有值，都是寄出成功的 */
  status: { type: String, enum: ["sent", "failed"], required: true },
  /** 寄信失敗的原因 */
  error: String,
  /** 寄信失敗時沒有值 */
  resendId: String,
  to: { type: String, required: true },
  subject: { type: String, required: true },
  /** 寄出時間；寄信失敗時為嘗試寄信的時間 */
  sentAt: { type: Date, required: true },
  /** 晨報日期，格式為 YYYY-MM-DD */
  date: { type: String, required: true },
  briefing: { type: briefingSchema, default: null },
  weather: { type: weatherSchema, default: null },
  stock: { type: stockSchema, default: null },
  gold: { type: goldSchema, default: null },
  news: { type: [newsSchema], default: null },
});

export type EmailRecord = InferSchemaType<typeof emailRecordSchema>;

// 熱更新時 model 已註冊過就直接沿用，避免 OverwriteModelError
export const EmailRecordModel: Model<EmailRecord> =
  (mongoose.models.EmailRecord as Model<EmailRecord>) ??
  mongoose.model<EmailRecord>("EmailRecord", emailRecordSchema);
