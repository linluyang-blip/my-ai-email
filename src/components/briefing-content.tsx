import type { ReactNode } from "react";
import type { Briefing, BriefingData } from "@/lib/gemini";
import type { Gold } from "@/lib/gold";
import type { NewsItem } from "@/lib/news";
import type { Stock } from "@/lib/stock";
import type { Weather } from "@/lib/weather";

export const MUTED = "text-zinc-600 dark:text-zinc-400";

const timeFormatter = new Intl.DateTimeFormat("zh-TW", {
  timeZone: "Asia/Taipei",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

type BriefingContentProps = {
  data: Omit<BriefingData, "gold"> & {
    /** undefined 代表加入黃金報價之前的舊紀錄，不顯示這個區塊 */
    gold?: Gold | null;
    briefing: Briefing | null;
    errors?: Record<string, string>;
  };
};

export function BriefingContent({ data }: BriefingContentProps) {
  const { briefing, weather, stock, gold, news, errors = {} } = data;

  return (
    <>
      {briefing ? (
        <p className="mt-8 rounded-xl bg-amber-50 p-6 text-lg leading-8 text-amber-950 dark:bg-amber-950/40 dark:text-amber-100">
          {briefing.encouragement}
        </p>
      ) : (
        <div className="mt-8">
          <Failure message={errors.briefing} label="AI 統整" />
        </div>
      )}

      <Section title="今日天氣" summary={briefing?.weatherSummary}>
        {weather ? (
          <WeatherDetails weather={weather} />
        ) : (
          <Failure message={errors.weather} label="天氣" />
        )}
      </Section>

      {/* 舊紀錄可能是其他股票，所以用紀錄裡的名稱 */}
      <Section
        title={`${stock?.name ?? ""}股價`}
        summary={briefing?.stockSummary}
      >
        {stock ? (
          <StockDetails stock={stock} />
        ) : (
          <Failure message={errors.stock} label="股價" />
        )}
      </Section>

      {gold !== undefined && (
        <Section title="黃金報價" summary={briefing?.goldSummary}>
          {gold ? (
            <GoldDetails gold={gold} />
          ) : (
            <Failure message={errors.gold} label="黃金報價" />
          )}
        </Section>
      )}

      <Section title="科技新聞" summary={briefing?.newsSummary}>
        {news ? (
          <NewsList news={news} />
        ) : (
          <Failure message={errors.news} label="新聞" />
        )}
      </Section>
    </>
  );
}

function Section({
  title,
  summary,
  children,
}: {
  title: string;
  summary?: string;
  children: ReactNode;
}) {
  return (
    <section className="mt-10 border-t border-zinc-200 pt-8 dark:border-zinc-800">
      <h2 className="text-xl font-semibold">{title}</h2>
      {summary && <p className={`mt-2 leading-7 ${MUTED}`}>{summary}</p>}
      <div className="mt-5">{children}</div>
    </section>
  );
}

function Failure({ label, message }: { label: string; message?: string }) {
  return (
    <p className="text-red-700 dark:text-red-400">
      {label}取得失敗{message && `：${message}`}
    </p>
  );
}

function Stats({ items }: { items: [label: string, value: string][] }) {
  return (
    <dl className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt className={`text-sm ${MUTED}`}>{label}</dt>
          <dd className="mt-0.5 font-medium tabular-nums">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function WeatherDetails({ weather }: { weather: Weather }) {
  return (
    <>
      <p className="flex flex-wrap items-baseline gap-x-3">
        <span className="text-4xl font-semibold tabular-nums">
          {weather.currentTemperature}°C
        </span>
        <span>目前氣溫</span>
      </p>
      <Stats
        items={[
          ["地點", weather.location],
          ["今日天氣", weather.condition],
          ["最低／最高", `${weather.minTemperature}／${weather.maxTemperature}°C`],
          ["降雨機率", `${weather.rainProbability}%`],
        ]}
      />
    </>
  );
}

const price = (value: number) => value.toLocaleString("zh-TW");

function PriceChange({
  value,
  change,
  changePercent,
}: {
  value: number;
  change: number;
  changePercent: number;
}) {
  // 台股慣例：紅漲綠跌
  const color =
    change > 0
      ? "text-red-600 dark:text-red-400"
      : change < 0
        ? "text-green-700 dark:text-green-400"
        : "";
  const sign = change > 0 ? "+" : "";

  return (
    <p className="flex flex-wrap items-baseline gap-x-3">
      <span className="text-4xl font-semibold tabular-nums">
        {price(value)} 元
      </span>
      <span className={`font-medium tabular-nums ${color}`}>
        {sign}
        {change}（{sign}
        {changePercent}%）
      </span>
    </p>
  );
}

function GoldDetails({ gold }: { gold: Gold }) {
  return (
    <>
      <PriceChange
        value={gold.twdPerGram}
        change={gold.change}
        changePercent={gold.changePercent}
      />
      <p className={`mt-1 text-sm ${MUTED}`}>
        每公克，{gold.date} 國際金價換算，非銀行牌價
      </p>
      <Stats items={[["國際金價（每盎司）", `${price(gold.usdPerOunce)} 美元`]]} />
    </>
  );
}

function StockDetails({ stock }: { stock: Stock }) {
  return (
    <>
      <PriceChange
        value={stock.close}
        change={stock.change}
        changePercent={stock.changePercent}
      />
      <p className={`mt-1 text-sm ${MUTED}`}>
        {stock.name} {stock.symbol}，{stock.date} 收盤
      </p>
      <Stats
        items={[
          ["開盤", price(stock.open)],
          ["最高", price(stock.high)],
          ["最低", price(stock.low)],
        ]}
      />
    </>
  );
}

function NewsList({ news }: { news: NewsItem[] }) {
  if (news.length === 0) return <p className={MUTED}>今天還沒有新聞。</p>;

  return (
    <ul className="space-y-4">
      {news.map((item) => (
        <li key={item.link} className="flex gap-4">
          <time
            dateTime={item.publishedAt}
            className={`shrink-0 text-sm leading-6 tabular-nums ${MUTED}`}
          >
            {timeFormatter.format(new Date(item.publishedAt))}
          </time>
          <a
            href={item.link}
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium leading-6 underline-offset-4 hover:underline"
          >
            {item.title}
          </a>
        </li>
      ))}
    </ul>
  );
}
