import { Resend } from "resend";
import type { DailyBriefingResponse } from "./gemini";
import type { Gold } from "./gold";
import type { NewsItem } from "./news";
import type { Stock } from "./stock";
import type { Weather } from "./weather";

// Resend 的預設寄件人只能寄給 Resend 帳號本人的信箱
const FROM = "每日晨報 <onboarding@resend.dev>";
export const TO = "linluyang@gmail.com";

const MUTED = "color:#52525b;";
const FONT =
  "font-family:'PingFang TC','Microsoft JhengHei','Noto Sans TC',Arial,sans-serif;";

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

const HTML_ENTITIES: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

function escapeHtml(value: string | number): string {
  return String(value).replace(/[&<>"']/g, (char) => HTML_ENTITIES[char]);
}

function paragraph(text: string, style = ""): string {
  return `<p style="margin:0 0 12px;font-size:16px;line-height:1.7;${style}">${escapeHtml(text)}</p>`;
}

function section(
  title: string,
  summary: string | undefined,
  details: string | null,
): string {
  return `<tr>
  <td style="padding:24px 32px;border-top:1px solid #e4e4e7;">
    <h2 style="margin:0 0 12px;font-size:20px;line-height:1.4;">${escapeHtml(title)}</h2>
    ${summary ? paragraph(summary, MUTED) : ""}
    ${details ?? paragraph("資料取得失敗", "color:#b91c1c;")}
  </td>
</tr>`;
}

function weatherDetails(weather: Weather): string {
  return (
    paragraph(
      `${weather.location}　${weather.condition}　目前 ${weather.currentTemperature}°C`,
      "font-weight:bold;",
    ) +
    paragraph(
      `最低／最高 ${weather.minTemperature}／${weather.maxTemperature}°C，降雨機率 ${weather.rainProbability}%`,
    )
  );
}

/** 台股慣例：紅漲綠跌 */
function changeColor(change: number): string {
  return change > 0 ? "#dc2626" : change < 0 ? "#15803d" : "#18181b";
}

function goldDetails(gold: Gold): string {
  const sign = gold.change > 0 ? "+" : "";
  return (
    paragraph(
      `每公克 ${gold.twdPerGram} 元　${sign}${gold.change}（${sign}${gold.changePercent}%）`,
      `font-weight:bold;color:${changeColor(gold.change)};`,
    ) +
    paragraph(`國際金價每盎司 ${gold.usdPerOunce} 美元`) +
    paragraph(`${gold.date} 國際金價換算，非銀行牌價`, MUTED)
  );
}

function stockDetails(stock: Stock): string {
  const sign = stock.change > 0 ? "+" : "";
  return (
    paragraph(
      `${stock.close} 元　${sign}${stock.change}（${sign}${stock.changePercent}%）`,
      `font-weight:bold;color:${changeColor(stock.change)};`,
    ) +
    paragraph(`開盤 ${stock.open}，最高 ${stock.high}，最低 ${stock.low}`) +
    paragraph(`${stock.name} ${stock.symbol}，${stock.date} 收盤`, MUTED)
  );
}

function newsDetails(news: NewsItem[]): string {
  if (news.length === 0) return paragraph("今天還沒有新聞。", MUTED);

  return news
    .map((item) => {
      const time = timeFormatter.format(new Date(item.publishedAt));
      const title = escapeHtml(item.title);
      const content = /^https?:\/\//i.test(item.link)
        ? `<a href="${escapeHtml(item.link)}" style="color:#1d4ed8;">${title}</a>`
        : title;
      return `<p style="margin:0 0 12px;font-size:16px;line-height:1.6;"><span style="${MUTED}">${time}</span>　${content}</p>`;
    })
    .join("");
}

/** 信箱軟體對 CSS 支援有限，所以使用 table 排版與行內樣式 */
function renderHtml(data: DailyBriefingResponse, dateText: string): string {
  const { briefing, weather, stock, gold, news } = data;

  return `<!DOCTYPE html>
<html lang="zh-Hant-TW">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>每日晨報</title>
</head>
<body style="margin:0;padding:0;background-color:#f4f4f5;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f4f4f5;">
<tr>
<td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;background-color:#ffffff;color:#18181b;text-align:left;${FONT}">
<tr>
  <td style="padding:32px 32px 24px;">
    <h1 style="margin:0 0 4px;font-size:28px;line-height:1.3;">每日晨報</h1>
    <p style="margin:0;font-size:16px;${MUTED}">${escapeHtml(dateText)}</p>
  </td>
</tr>
${
  briefing
    ? `<tr>
  <td style="padding:0 32px 24px;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
    <tr><td style="padding:20px;background-color:#fffbeb;color:#451a03;font-size:17px;line-height:1.8;">${escapeHtml(briefing.encouragement)}</td></tr>
    </table>
  </td>
</tr>`
    : ""
}
${section("今日天氣", briefing?.weatherSummary, weather && weatherDetails(weather))}
${section("立端股價", briefing?.stockSummary, stock && stockDetails(stock))}
${section("黃金報價", briefing?.goldSummary, gold && goldDetails(gold))}
${section("科技新聞", briefing?.newsSummary, news && newsDetails(news))}
</table>
</td>
</tr>
</table>
</body>
</html>`;
}

/** 組出信件主旨與內容；資料格式不正確時會拋出錯誤 */
export function createBriefingEmail(data: DailyBriefingResponse) {
  const dateText = dateFormatter.format(
    new Date(`${data.date}T00:00:00+08:00`),
  );
  return { subject: `每日晨報｜${dateText}`, html: renderHtml(data, dateText) };
}

export type SentEmail = {
  status: "sent";
  resendId: string;
  to: string;
  subject: string;
  sentAt: Date;
};

export type FailedEmail = {
  status: "failed";
  error: string;
  to: string;
  subject: string;
  /** 嘗試寄信的時間 */
  sentAt: Date;
};

export async function sendEmail(email: {
  subject: string;
  html: string;
}): Promise<SentEmail> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) throw new Error("缺少環境變數 RESEND_API_KEY");

  // Resend SDK 失敗時不會拋出錯誤，而是放在 error 回傳
  const { data, error } = await new Resend(apiKey).emails.send({
    from: FROM,
    to: TO,
    ...email,
  });
  if (error) throw new Error(`Resend：${error.message}`);
  return {
    status: "sent",
    resendId: data.id,
    to: TO,
    subject: email.subject,
    sentAt: new Date(),
  };
}
