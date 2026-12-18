"use client";

import { useCallback, useEffect, useState } from "react";
import type { EmailRecordItem } from "@/lib/email-record";
import { BriefingContent, MUTED } from "./briefing-content";

type State =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "success"; records: EmailRecordItem[] };

const dateFormatter = new Intl.DateTimeFormat("zh-TW", {
  timeZone: "Asia/Taipei",
  dateStyle: "full",
});

const sentAtFormatter = new Intl.DateTimeFormat("zh-TW", {
  timeZone: "Asia/Taipei",
  month: "numeric",
  day: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

async function fetchRecords(): Promise<State> {
  try {
    const res = await fetch("/api/email-records", { cache: "no-store" });
    if (!res.ok) throw new Error(`伺服器回應 ${res.status}`);
    return { status: "success", records: await res.json() };
  } catch (error) {
    return {
      status: "error",
      message: error instanceof Error ? error.message : String(error),
    };
  }
}

export function EmailRecords() {
  const [state, setState] = useState<State>({ status: "loading" });

  useEffect(() => {
    let active = true;
    fetchRecords().then((result) => {
      if (active) setState(result);
    });
    return () => {
      active = false;
    };
  }, []);

  const reload = useCallback(async () => {
    setState({ status: "loading" });
    setState(await fetchRecords());
  }, []);

  const loading = state.status === "loading";

  return (
    <>
      <header className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold">每日晨報</h1>
          <p className={`mt-1 min-h-6 ${MUTED}`}>
            {state.status === "success" &&
              `已寄出 ${state.records.length} 封，新的在前`}
          </p>
        </div>
        <button
          type="button"
          onClick={reload}
          disabled={loading}
          className="shrink-0 cursor-pointer rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100 disabled:cursor-default disabled:opacity-50 dark:border-zinc-700 dark:hover:bg-zinc-900"
        >
          {loading ? "載入中…" : "重新整理"}
        </button>
      </header>

      <div aria-live="polite" aria-busy={loading} className="mt-8">
        {loading && <p className={`animate-pulse ${MUTED}`}>正在讀取寄信紀錄…</p>}
        {state.status === "error" && (
          <p className="text-red-700 dark:text-red-400">
            寄信紀錄載入失敗：{state.message}。請按「重新整理」再試一次。
          </p>
        )}
        {state.status === "success" && state.records.length === 0 && (
          <p className={MUTED}>還沒有寄過晨報。排程寄出後，紀錄會出現在這裡。</p>
        )}
        {state.status === "success" && state.records.length > 0 && (
          <ul className="space-y-4">
            {state.records.map((record, index) => (
              <li key={record.id}>
                <RecordItem record={record} defaultOpen={index === 0} />
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

function RecordItem({
  record,
  defaultOpen,
}: {
  record: EmailRecordItem;
  defaultOpen: boolean;
}) {
  return (
    <details
      open={defaultOpen}
      className="group rounded-xl border border-zinc-200 dark:border-zinc-800"
    >
      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-xl px-5 py-4 hover:bg-zinc-50 dark:hover:bg-zinc-900 [&::-webkit-details-marker]:hidden">
        <div>
          <p className="font-semibold">
            {dateFormatter.format(new Date(`${record.date}T00:00:00+08:00`))}
          </p>
          <p className={`mt-0.5 text-sm ${MUTED}`}>
            {sentAtFormatter.format(new Date(record.sentAt))} 寄出・{record.subject}
          </p>
        </div>
        <span
          aria-hidden
          className={`shrink-0 transition-transform group-open:rotate-180 ${MUTED}`}
        >
          ▾
        </span>
      </summary>
      <div className="px-5 pb-8">
        <BriefingContent data={record} />
      </div>
    </details>
  );
}
