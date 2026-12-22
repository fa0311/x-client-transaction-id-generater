// @ts-check
// Compares the animation key of createSession with the one X's own web client hashes on the same page.

const puppeteer = require("puppeteer-core");
const { createSession } = require("../src/main");

const url = "https://x.com/i/jf/"; // the logged-in web client, also served without a login
const count = 5;

/** @param {string} input */
const animationKey = (input) => input.split("obfiowerehiring")[1];

/** @param {import("puppeteer-core").Browser} browser */
const fromWebClient = async (browser) => {
  const page = await browser.newPage();
  const userAgent = await browser.userAgent();
  await page.setUserAgent({ userAgent: userAgent.replace("HeadlessChrome/", "Chrome/") });
  await page.evaluateOnNewDocument(() => {
    const digest = crypto.subtle.digest.bind(crypto.subtle);
    crypto.subtle.digest = (algorithm, data) => {
      const input = new TextDecoder().decode(data);
      if (input.includes("obfiowerehiring")) globalThis.hashed = input;
      return digest(algorithm, data);
    };
  });
  const response = await page.goto(url);
  const html = await response.text();
  const hashed = await page.waitForFunction(() => globalThis.hashed);
  const input = await hashed.jsonValue();
  await page.close();
  return { html, key: animationKey(input) };
};

/** @param {string} html */
const fromPackage = async (html) => {
  const { fetch } = globalThis;
  const digest = crypto.subtle.digest.bind(crypto.subtle);
  let input = "";
  globalThis.fetch = async (...args) => (args[0] === "https://x.com" ? new Response(html) : fetch(...args));
  crypto.subtle.digest = (algorithm, data) => {
    input = new TextDecoder().decode(data);
    return digest(algorithm, data);
  };
  const session = await createSession({});
  await session.get("GET", "/");
  globalThis.fetch = fetch;
  crypto.subtle.digest = digest;
  return animationKey(input);
};

(async () => {
  const browser = await puppeteer.launch({ channel: "chrome", args: ["--no-sandbox"] });
  for (let i = 0; i < count; i++) {
    const { html, key } = await fromWebClient(browser);
    const actual = await fromPackage(html);
    console.log(actual === key ? "ok  " : "diff", key, actual);
    if (actual !== key) process.exitCode = 1;
  }
  await browser.close();
})().catch((error) => {
  console.error(error);
  process.exit(1);
});
