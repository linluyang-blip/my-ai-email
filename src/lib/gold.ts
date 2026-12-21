import { toTaipeiDate } from "./date";

export type Gold = {
  /** 報價日期，格式為 YYYY-MM-DD */
  date: string;
  /** 國際金價換算成每公克新台幣，不是銀行或銀樓的牌價 */
  twdPerGram: number;
  usdPerOunce: number;
  /** 每公克新台幣與前一日的價差 */
  change: number;
  changePercent: number;
};

type CurrencyApiResponse = { date: string; xau: { twd: number; usd: number } };

const GRAMS_PER_TROY_OUNCE = 31.1034768;

const round = (value: number, digits = 0) => Number(value.toFixed(digits));

/** date 格式為 YYYY-MM-DD；不用 latest，因為 CDN 會快取到舊的價格 */
async function fetchGold(date: string): Promise<CurrencyApiResponse> {
  const res = await fetch(
    `https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@${date}/v1/currencies/xau.min.json`,
    { signal: AbortSignal.timeout(10_000) },
  );
  if (!res.ok) throw new Error(`黃金報價回應 ${res.status}`);
  return res.json();
}

function previousDate(date: string): string {
  return new Date(Date.parse(date) - 86_400_000).toISOString().slice(0, 10);
}

/** 取得最新的國際金價與前一日的漲跌 */
export async function getGoldPrice(): Promise<Gold> {
  const today = toTaipeiDate(new Date());
  // 今天的價格可能還沒發布，改用前一天的
  const latest = await fetchGold(today).catch(() =>
    fetchGold(previousDate(today)),
  );
  const previous = await fetchGold(previousDate(latest.date));

  // 先取整數再相減，讓顯示的漲跌與價格一致
  const twdPerGram = round(latest.xau.twd / GRAMS_PER_TROY_OUNCE);
  const previousPrice = round(previous.xau.twd / GRAMS_PER_TROY_OUNCE);
  const change = twdPerGram - previousPrice;
  return {
    date: latest.date,
    twdPerGram,
    usdPerOunce: round(latest.xau.usd, 2),
    change,
    changePercent: round((change / previousPrice) * 100, 2),
  };
}
