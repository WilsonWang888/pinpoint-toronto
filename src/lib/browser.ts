/**
 * A short, non-identifying label for a browser, from its user agent, for
 * usage stats ("Safari · iPhone", "In-app (Instagram) · Android", "Bot").
 */
export interface BrowserInfo {
  label: string;
  bot: boolean;
  inApp: boolean;
}

const BOT_RE =
  /bot\b|bot\/|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|facebookexternalhit|embedly|quora link|vercel-|uptime|monitor|curl\/|wget\/|python-|node-fetch|axios\/|playwright|puppeteer|phantomjs|selenium/i;

const IN_APP: [RegExp, string][] = [
  [/Instagram/i, "Instagram"],
  [/FBAN|FBAV|FB_IAB/i, "Facebook"],
  [/musical_ly|BytedanceWebview|TikTok/i, "TikTok"],
  [/Snapchat/i, "Snapchat"],
  [/LinkedInApp/i, "LinkedIn"],
  [/Twitter|TwitterAndroid/i, "X"],
  [/Discord/i, "Discord"],
  [/Slack/i, "Slack"],
  [/Line\//i, "Line"],
  [/MicroMessenger/i, "WeChat"],
  [/KAKAOTALK/i, "KakaoTalk"],
  [/GSA\//i, "Google app"],
  [/Reddit/i, "Reddit"],
];

function device(ua: string): string {
  if (/iPad/.test(ua)) return "iPad";
  if (/iPhone|iPod/.test(ua)) return "iPhone";
  if (/Android/.test(ua)) return /Mobile/.test(ua) ? "Android phone" : "Android tablet";
  if (/CrOS/.test(ua)) return "Chromebook";
  if (/Macintosh|Mac OS X/.test(ua)) return "Mac";
  if (/Windows/.test(ua)) return "Windows";
  if (/Linux/.test(ua)) return "Linux";
  return "Other";
}

function engine(ua: string): string {
  if (/Edg\//.test(ua)) return "Edge";
  if (/OPR\/|Opera/.test(ua)) return "Opera";
  if (/SamsungBrowser/.test(ua)) return "Samsung Internet";
  if (/Firefox\/|FxiOS/.test(ua)) return "Firefox";
  if (/CriOS|Chrome\//.test(ua)) return "Chrome";
  if (/Safari\//.test(ua)) return "Safari";
  return "Other";
}

export function browserInfo(ua: string, webdriver = false): BrowserInfo {
  if (webdriver || !ua || BOT_RE.test(ua)) return { label: "Bot", bot: true, inApp: false };
  const app = IN_APP.find(([re]) => re.test(ua));
  // iOS/Android web views that aren't a named app (no "Safari/" token, or Android "; wv)").
  const webView = !app && ((/iPhone|iPad|iPod/.test(ua) && !/Safari\//.test(ua) && !/CriOS|FxiOS|EdgiOS/.test(ua)) || /; wv\)/.test(ua));
  const where = device(ua);
  if (app) return { label: `In-app (${app[1]}) · ${where}`, bot: false, inApp: true };
  if (webView) return { label: `In-app browser · ${where}`, bot: false, inApp: true };
  return { label: `${engine(ua)} · ${where}`, bot: false, inApp: false };
}
