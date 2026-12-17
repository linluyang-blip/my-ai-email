"use client";

import { useCallback, useEffect, useState, type ReactNode } from "react";
import { sendBriefingAction } from "@/app/actions";
import type { DailyBriefingResponse } from "@/lib/gemini";
import type { NewsItem } from "@/lib/news";
import type { Stock } from "@/lib/stock";
import type { Weather } from "@/lib/weather";

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "success"; data: DailyBriefingResponse };

type SendState =
  | { status: "idle" | "sending" }
  | { status: "sent"; saveError?: string }
  | { status: "error"; message: string };

const BUTTON =
  "shrink-0 cursor-pointer rounded-lg border px-4 py-2 text-sm font-medium disabled:cursor-default disabled:opacity-50";

const MUTED = "text-zinc-600 dark:text-zinc-400";

const timeFormatter = new Intl.DateTimeFormat("zh-TW", {
  timeZone: "Asia/Taipei",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

const dateFormatter = new Intl.DateTimeFormat("zh-TW", {
  timeZone: "Asia/Taipei",
  dateStyle: "full",
});

async function fetchBriefing(): Promise<State> {
  try {
    const res = await fetch("/api/daily-briefing");
    if (!res.ok) throw new Error(`伺服器回應 ${res.status}`);
    return { status: "success", data: await res.json() };
  } catch (error) {
    return {
      status: "error",
      message: error instanceof Error ? error.message : String(error),
    };
  }
}

export function DailyBriefing() {
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    let active = true;
    // 延後送出，避免開發模式的 Strict Mode 重複呼叫 Gemini
    const timer = setTimeout(async () => {
      const result = await fetchBriefing();
      if (active) setState(result);
    }, 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, []);

  const reload = useCallback(async () => {
    setState({ status: "loading" });
    setState(await fetchBriefing());
  }, []);

  const loading = state.status === "loading";

  return (
    <>
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold">每日晨報</h1>
          <p className={`mt-1 min-h-6 ${MUTED}`}>
            {state.status === "success" &&
              dateFormatter.format(new Date(`${state.data.date}T00:00:00+08:00`))}
          </p>
        </div>
        <button
          type="button"
          onClick={reload}
          disabled={loading}
          className={`${BUTTON} border-zinc-300 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-900`}
        >
          {loading ? "載入中…" : "重新整理"}
        </button>
      </header>

      <div aria-live="polite" aria-busy={loading}>
        {state.status === "loading" && (
          <p className={`mt-12 animate-pulse ${MUTED}`}>
            正在整理今天的資訊，大約需要十幾秒…
          </p>
        )}
        {state.status === "error" && (
          <p className="mt-12 text-red-700 dark:text-red-400">
            晨報載入失敗：{state.message}。請按「重新整理」再試一次。
          </p>
        )}
        {state.status === "success" && (
          <>
            <SendEmailButton data={state.data} />
            <BriefingContent data={state.data} />
          </>
        )}
      </div>
    </>
  );
}

function SendEmailButton({ data }: { data: DailyBriefingResponse }) {
  const [state, setState] = useState<SendState>({ status: "idle" });

  async function send() {
    setState({ status: "sending" });
    try {
      const result = await sendBriefingAction(data);
      setState(
        result.ok
          ? { status: "sent", saveError: result.saveError }
          : { status: "error", message: result.error },
      );
    } catch (error) {
      setState({
        status: "error",
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }

  return (
    <div className="mt-6 flex flex-wrap items-center gap-3">
      <button
        type="button"
        onClick={send}
        disabled={state.status === "sending"}
        className={`${BUTTON} border-transparent bg-zinc-900 text-white hover:bg-zinc-700 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300`}
      >
        {state.status === "sending" ? "寄送中…" : "寄到我的信箱"}
      </button>
      {state.status === "sent" && !state.saveError && (
        <p className="text-sm text-green-700 dark:text-green-400">
          已寄出並存檔，請到信箱查看。
        </p>
      )}
      {state.status === "sent" && state.saveError && (
        <p className="text-sm text-amber-700 dark:text-amber-400">
          信已寄出，但紀錄沒有存進資料庫：{state.saveError}
        </p>
      )}
      {state.status === "error" && (
        <p className="text-sm text-red-700 dark:text-red-400">
          寄信失敗：{state.message}
        </p>
      )}
    </div>
  );
}

function BriefingContent({ data }: { data: DailyBriefingResponse }) {
  const { briefing, weather, stock, news, errors } = data;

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

      <Section title="台積電股價" summary={briefing?.stockSummary}>
        {stock ? (
          <StockDetails stock={stock} />
        ) : (
          <Failure message={errors.stock} label="股價" />
        )}
      </Section>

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

function StockDetails({ stock }: { stock: Stock }) {
  // 台股慣例：紅漲綠跌
  const color =
    stock.change > 0
      ? "text-red-600 dark:text-red-400"
      : stock.change < 0
        ? "text-green-700 dark:text-green-400"
        : "";
  const sign = stock.change > 0 ? "+" : "";
  const price = (value: number) => value.toLocaleString("zh-TW");

  return (
    <>
      <p className="flex flex-wrap items-baseline gap-x-3">
        <span className="text-4xl font-semibold tabular-nums">
          {price(stock.close)} 元
        </span>
        <span className={`font-medium tabular-nums ${color}`}>
          {sign}
          {stock.change}（{sign}
          {stock.changePercent}%）
        </span>
      </p>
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
