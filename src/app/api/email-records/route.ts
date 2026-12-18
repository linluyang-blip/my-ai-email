import { connection } from "next/server";
import { listEmailRecords } from "@/lib/email-record";

export async function GET() {
  // 每次請求都讀取資料庫最新內容，不在 build 時預先產生
  await connection();

  try {
    return Response.json(await listEmailRecords());
  } catch (error) {
    console.error("[email-records] 讀取失敗", error);
    return Response.json({ error: "讀取寄信紀錄失敗" }, { status: 500 });
  }
}
