import { describe, expect, it } from "vitest";
import { browserInfo } from "@/lib/browser";

const UA = {
  iphoneSafari: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  macChrome: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  instagram: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22B83 Instagram 356.0.0.0.0",
  iosWebView: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148",
  androidChrome: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  googlebot: "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  headless: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/131.0.0.0 Safari/537.36",
};

describe("browser labels", () => {
  it("names the browser and device", () => {
    expect(browserInfo(UA.iphoneSafari).label).toBe("Safari · iPhone");
    expect(browserInfo(UA.macChrome).label).toBe("Chrome · Mac");
    expect(browserInfo(UA.androidChrome).label).toBe("Chrome · Android phone");
  });
  it("spots in-app browsers", () => {
    expect(browserInfo(UA.instagram)).toEqual({ label: "In-app (Instagram) · iPhone", bot: false, inApp: true });
    expect(browserInfo(UA.iosWebView)).toEqual({ label: "In-app browser · iPhone", bot: false, inApp: true });
  });
  it("spots bots and automated browsers", () => {
    expect(browserInfo(UA.googlebot).bot).toBe(true);
    expect(browserInfo(UA.headless).bot).toBe(true);
    expect(browserInfo(UA.macChrome, true).bot).toBe(true);
    expect(browserInfo("").bot).toBe(true);
  });
});
