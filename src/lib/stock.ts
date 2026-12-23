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

type TpexResponse = { tables?: { data?: string[][] }[] };

// 立端是上櫃股票，資料來自櫃買中心，不在證交所
const STOCK = { symbol: "6245", name: "立端" };

const toNumber = (value: string) => Number(value.replace(/[^\d.-]/g, ""));

// 櫃買中心使用民國年，例如 115/12/14
function rocToIsoDate(value: string): string {
  const [year, month, day] = value.trim().split("/");
  return `${Number(year) + 1911}-${month}-${day}`;
}

const ATTEMPT_TIMEOUT_MS = 6_000;

/** 從海外機房連線偶爾會卡住，失敗時立刻重試一次 */
async function fetchWithRetry(url: string): Promise<Response> {
  const fetchOnce = async () => {
    const res = await fetch(url, {
      signal: AbortSignal.timeout(ATTEMPT_TIMEOUT_MS),
    });
    if (!res.ok) throw new Error(`櫃買中心回應 ${res.status}`);
    return res;
  };

  try {
    return await fetchOnce();
  } catch (error) {
    console.warn("[stock] 請求失敗，準備重試", error);
    return fetchOnce();
  }
}

async function fetchMonth(month: string): Promise<string[][]> {
  const params = new URLSearchParams({
    response: "json",
    code: STOCK.symbol,
    date: `${month.replace("-", "/")}/01`,
  });
  const res = await fetchWithRetry(
    `https://www.tpex.org.tw/www/zh-tw/afterTrading/tradingStock?${params}`,
  );
  const body: TpexResponse = await res.json();
  // 當月尚無交易資料時 data 為空陣列
  return body.tables?.[0]?.data ?? [];
}

function previousMonth(month: string): string {
  const [year, m] = month.split("-").map(Number);
  return new Date(Date.UTC(year, m - 2, 1)).toISOString().slice(0, 7);
}

async function getTpexClose(today: string): Promise<Stock> {
  const month = today.slice(0, 7);
  const findLatest = (rows: string[][]) =>
    rows.findLast((row) => rocToIsoDate(row[0]) < today);

  const row =
    findLatest(await fetchMonth(month)) ??
    findLatest(await fetchMonth(previousMonth(month)));
  if (!row) throw new Error(`櫃買中心查無${STOCK.name}股價`);

  // 欄位：日期、成交張數、成交仟元、開盤、最高、最低、收盤、漲跌、筆數
  const close = toNumber(row[6]);
  const change = toNumber(row[7]);
  return {
    ...STOCK,
    date: rocToIsoDate(row[0]),
    open: toNumber(row[3]),
    high: toNumber(row[4]),
    low: toNumber(row[5]),
    close,
    change,
    changePercent: Number(((change / (close - change)) * 100).toFixed(2)),
  };
}

type YahooResponse = {
  chart?: {
    result?: {
      timestamp?: number[];
      indicators: {
        quote: Record<"open" | "high" | "low" | "close", (number | null)[]>[];
      };
    }[];
  };
};

const round = (value: number) => Number(value.toFixed(2));

/** 備援來源；代號後綴 .TWO 代表上櫃股票 */
async function getYahooClose(today: string): Promise<Stock> {
  const res = await fetch(
    `https://query1.finance.yahoo.com/v8/finance/chart/${STOCK.symbol}.TWO?range=1mo&interval=1d`,
    {
      headers: { "User-Agent": "Mozilla/5.0" },
      signal: AbortSignal.timeout(ATTEMPT_TIMEOUT_MS),
    },
  );
  if (!res.ok) throw new Error(`Yahoo 股市回應 ${res.status}`);
  const body: YahooResponse = await res.json();
  const result = body.chart?.result?.[0];
  const quote = result?.indicators.quote[0];

  // 停止交易的日子各欄位可能是 null，直接略過
  const days = (result?.timestamp ?? []).flatMap((timestamp, i) => {
    const date = toTaipeiDate(new Date(timestamp * 1000));
    const open = quote?.open?.[i];
    const high = quote?.high?.[i];
    const low = quote?.low?.[i];
    const close = quote?.close?.[i];
    if (date >= today || open == null || high == null || low == null || close == null)
      return [];
    return [{ date, open: round(open), high: round(high), low: round(low), close: round(close) }];
  });
  const latest = days.at(-1);
  const previous = days.at(-2);
  if (!latest || !previous) throw new Error(`Yahoo 股市查無${STOCK.name}股價`);

  const change = round(latest.close - previous.close);
  return {
    ...STOCK,
    ...latest,
    change,
    changePercent: round((change / previous.close) * 100),
  };
}

/** 取得立端在今天之前最近一個交易日的股價；櫃買中心失敗時改用 Yahoo 股市 */
export async function getPreviousClose(): Promise<Stock> {
  const today = toTaipeiDate(new Date());
  try {
    return await getTpexClose(today);
  } catch (tpexError) {
    console.warn("[stock] 櫃買中心失敗，改用 Yahoo 股市", tpexError);
    try {
      return await getYahooClose(today);
    } catch (yahooError) {
      throw new AggregateError(
        [tpexError, yahooError],
        "櫃買中心與 Yahoo 股市都無法取得股價",
      );
    }
  }
}
