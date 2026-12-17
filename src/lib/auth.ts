import { createHash, timingSafeEqual } from "node:crypto";

const sha256 = (value: string) => createHash("sha256").update(value).digest();

/** 檢查請求是否帶有 Authorization: Bearer <CRON_SECRET>；沒設定 CRON_SECRET 時一律拒絕 */
export function isAuthorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    console.error("[auth] 缺少環境變數 CRON_SECRET");
    return false;
  }
  const header = request.headers.get("authorization") ?? "";
  // 先雜湊成固定長度，再用固定時間比較，避免從回應時間推測密鑰
  return timingSafeEqual(sha256(header), sha256(`Bearer ${secret}`));
}
