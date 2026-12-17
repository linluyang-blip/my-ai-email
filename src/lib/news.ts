import { XMLParser } from "fast-xml-parser";
import { toTaipeiDate } from "./date";

export type NewsItem = { title: string; link: string; publishedAt: string };

type RssItem = { title: string; link: string; pubDate: string };

const RSS_URL = "https://technews.tw/feed/";
const MAX_ITEMS = 5;

const parser = new XMLParser({
  parseTagValue: false,
  htmlEntities: true,
  isArray: (name) => name === "item",
});

/** 取得科技新報今天（台北時間）發布的新聞 */
export async function getTodayTechNews(): Promise<NewsItem[]> {
  const res = await fetch(RSS_URL, { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`科技新報 RSS 回應 ${res.status}`);

  const feed = parser.parse(await res.text());
  const items: RssItem[] = feed.rss?.channel?.item ?? [];
  const today = toTaipeiDate(new Date());

  return items
    .filter((item) => toTaipeiDate(new Date(item.pubDate)) === today)
    .slice(0, MAX_ITEMS)
    .map((item) => ({
      title: item.title,
      link: item.link,
      publishedAt: new Date(item.pubDate).toISOString(),
    }));
}
