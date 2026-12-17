import { toTaipeiDate } from "./date";

export type Stock = {
  symbol: string;
  name: string;
  /** 實際交易日；昨天休市時會是更早的日期 */
  date: string;
  open: number;
  high: number;
  low: number;
  close: number;
  change: number;
  changePercent: number;
};

type TwseResponse = { stat: string; data?: string[][] };

const toNumber = (value: string) => Number(value.replace(/[^\d.-]/g, ""));

// 證交所使用民國年，例如 115/12/14
function rocToIsoDate(value: string): string {
  const [year, month, day] = value.trim().split("/");
  return `${Number(year) + 1911}-${month}-${day}`;
}

async function fetchMonth(month: string): Promise<string[][]> {
  const params = new URLSearchParams({
    response: "json",
    stockNo: "2330",
    date: `${month.replace("-", "")}01`,
  });
  const res = await fetch(
    `https://www.twse.com.tw/exchangeReport/STOCK_DAY?${params}`,
    { signal: AbortSignal.timeout(10_000) },
  );
  if (!res.ok) throw new Error(`證交所回應 ${res.status}`);
  const body: TwseResponse = await res.json();
  // 當月尚無交易資料時沒有 data
  return body.data ?? [];
}

function previousMonth(month: string): string {
  const [year, m] = month.split("-").map(Number);
  return new Date(Date.UTC(year, m - 2, 1)).toISOString().slice(0, 7);
}

/** 取得台積電在今天之前最近一個交易日的股價 */
export async function getTsmcPreviousClose(): Promise<Stock> {
  const today = toTaipeiDate(new Date());
  const month = today.slice(0, 7);
  const findLatest = (rows: string[][]) =>
    rows.findLast((row) => rocToIsoDate(row[0]) < today);

  const row =
    findLatest(await fetchMonth(month)) ??
    findLatest(await fetchMonth(previousMonth(month)));
  if (!row) throw new Error("證交所查無台積電股價");

  // 欄位：日期、成交股數、成交金額、開盤、最高、最低、收盤、漲跌價差、成交筆數
  const close = toNumber(row[6]);
  const change = toNumber(row[7]);
  return {
    symbol: "2330",
    name: "台積電",
    date: rocToIsoDate(row[0]),
    open: toNumber(row[3]),
    high: toNumber(row[4]),
    low: toNumber(row[5]),
    close,
    change,
    changePercent: Number(((change / (close - change)) * 100).toFixed(2)),
  };
}
