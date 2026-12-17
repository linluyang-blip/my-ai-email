import dns from "node:dns";
import mongoose from "mongoose";

// 開發模式熱更新會重新執行這個檔案，把連線存在 globalThis 避免重複建立
const globalForMongoose = globalThis as typeof globalThis & {
  mongoosePromise?: Promise<typeof mongoose>;
};

const OPTIONS = {
  // 指定資料庫名稱，避免連線字串沒寫時存進預設的 test
  dbName: "my-ai-email",
  serverSelectionTimeoutMS: 8_000,
};

/** 部分 Windows 環境的 DNS 查不到 mongodb+srv 的 SRV 紀錄，改用公用 DNS 再試一次 */
async function connect(uri: string): Promise<typeof mongoose> {
  try {
    return await mongoose.connect(uri, OPTIONS);
  } catch (error) {
    if ((error as { syscall?: string }).syscall !== "querySrv") throw error;
    console.warn("[mongodb] SRV 查詢失敗，改用公用 DNS 重試");
    const servers = ["8.8.8.8", "1.1.1.1"];
    dns.setServers(servers);
    dns.promises.setServers(servers);
    return mongoose.connect(uri, OPTIONS);
  }
}

export async function connectDB(): Promise<typeof mongoose> {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("缺少環境變數 MONGODB_URI");

  globalForMongoose.mongoosePromise ??= connect(uri).catch((error) => {
    // 清掉失敗的連線，下次才能重試
    globalForMongoose.mongoosePromise = undefined;
    throw error;
  });
  return globalForMongoose.mongoosePromise;
}
