// browser.ts — إدارة متصفح Chromium الدائم وجلسات التصفح.
// فكرة التصميم: سياق واحد دائم (launchPersistentContext) يُحفظ في مجلد
// profiles/default، وكل جلسة هي صفحة (Page) جديدة داخل هذا السياق.
// بهذا تبقى ملفات تعريف الارتباط (cookies) وتسجيلات الدخول محفوظة
// على الخادم بين إعادة التشغيل، دون حفظ أي كلمة سر في الكود أبداً.

import { randomUUID } from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import { chromium, type BrowserContext, type Page } from "playwright";

export const DEFAULT_VIEWPORT = { width: 1280, height: 800 };

// مجلد الملف الشخصي الدائم — قابل للضبط عبر متغير البيئة PROFILE_DIR.
// الافتراضي: server/profiles/default (نسبةً إلى مجلد server، أي مكان التشغيل).
export function profileDir(): string {
  if (process.env.PROFILE_DIR) return path.resolve(process.env.PROFILE_DIR);
  return path.resolve(process.cwd(), "profiles", "default");
}

export interface SessionInfo {
  id: string;
  url: string;
  title: string;
  /** وقت إنشاء الجلسة (ms) — به تختار اللوحة أحدث جلسة عند الاستئناف. */
  createdAt: number;
}

/**
 * بروكسي المتصفح من متغيرات البيئة (HTTPS_PROXY أو HTTP_PROXY) إن وُجدت.
 * مفيد خلف بروكسيات الشركات/البيئات المقيّدة؛ في Codespaces لا يوجد
 * بروكسي عادةً فيُتجاهل. لا تُطبع بيانات الاعتماد أبداً ولا تُحفظ في ملف.
 */
function proxyFromEnv():
  | { server: string; username?: string; password?: string; bypass?: string }
  | undefined {
  const raw = process.env.HTTPS_PROXY ?? process.env.HTTP_PROXY ?? "";
  if (!raw) return undefined;
  try {
    const u = new URL(raw);
    const server = `${u.protocol}//${u.hostname}:${u.port || 8080}`;
    const proxy: {
      server: string;
      username?: string;
      password?: string;
      bypass?: string;
    } = { server };
    if (u.username) proxy.username = decodeURIComponent(u.username);
    if (u.password) proxy.password = decodeURIComponent(u.password);
    // نطاقات الاستثناء (مثل localhost) من NO_PROXY حتى لا تمر عبر البروكسي.
    if (process.env.NO_PROXY) proxy.bypass = process.env.NO_PROXY;
    return proxy;
  } catch {
    return undefined;
  }
}

export interface TextResult {
  url: string;
  title: string;
  text: string;
  links: Array<{ text: string; href: string }>;
}

export interface SnapshotResult {
  pngBase64: string;
  width: number;
  height: number;
  url: string;
  title: string;
}

class SessionStore {
  private context: BrowserContext | null = null;
  private contextPromise: Promise<BrowserContext> | null = null;
  private readonly sessions = new Map<string, Page>();
  /** وقت إنشاء كل جلسة — بدونه كانت اللوحة تستأنف أقدم جلسة لا أحدثها. */
  private readonly createdAt = new Map<string, number>();

  /** إنشاء (أو إعادة استخدام) السياق الدائم. */
  private getContext(): Promise<BrowserContext> {
    if (this.context) return Promise.resolve(this.context);
    if (!this.contextPromise) {
      this.contextPromise = (async () => {
        const dir = profileDir();
        fs.mkdirSync(dir, { recursive: true });
        const options = {
          headless: true,
          viewport: DEFAULT_VIEWPORT,
          proxy: proxyFromEnv(),
          // إعدادات واقعية لتقليل كشف الأتمتة قدر الإمكان.
          userAgent:
            "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
          locale: "ar-EG",
          timezoneId: "Africa/Algiers",
        } as const;
        // المحاولة الأولى: الوضع الافتراضي (يستخدم headless shell إن وُجد).
        // إن فشل (مثلاً لم يُنزَّل headless shell)، نعيد المحاولة بمتصفح
        // Chromium الكامل في الوضع الخفي — يعمل بالثنائي chrome العادي.
        try {
          const ctx = await chromium.launchPersistentContext(dir, options);
          this.context = ctx;
          return ctx;
        } catch (firstErr) {
          console.warn(
            "[bridge] default launch failed, retrying with full chromium:",
            (firstErr as Error).message,
          );
          const ctx = await chromium.launchPersistentContext(dir, {
            ...options,
            channel: "chromium",
          });
          this.context = ctx;
          return ctx;
        }
      })().catch((err: unknown) => {
        this.contextPromise = null;
        throw err;
      });
    }
    return this.contextPromise;
  }

  /** إنشاء جلسة جديدة (صفحة جديدة في السياق الدائم). */
  async createSession(): Promise<string> {
    const ctx = await this.getContext();
    const page = await ctx.newPage();
    const id = randomUUID();
    this.sessions.set(id, page);
    this.createdAt.set(id, Date.now());
    // إن أُغلقت الصفحة من المتصفح نفسه، أزلها من القائمة.
    page.on("close", () => {
      this.sessions.delete(id);
      this.createdAt.delete(id);
    });
    return id;
  }

  /** جلب صفحة الجلسة أو رمي خطأ إن لم تكن موجودة. */
  getPage(id: string): Page {
    const page = this.sessions.get(id);
    if (!page) {
      const err = new Error(`Session not found: ${id}`) as Error & { status?: number };
      err.status = 404;
      throw err;
    }
    return page;
  }

  /** قائمة الجلسات الحية مع عنوانها ورابطها الحاليين. */
  async listSessions(): Promise<SessionInfo[]> {
    const out: SessionInfo[] = [];
    for (const [id, page] of this.sessions) {
      if (page.isClosed()) continue;
      let title = "";
      try {
        title = await page.title();
      } catch {
        title = "";
      }
      out.push({ id, url: page.url(), title, createdAt: this.createdAt.get(id) ?? 0 });
    }
    return out;
  }

  /** إغلاق جلسة وحذفها من القائمة. */
  async closeSession(id: string): Promise<void> {
    const page = this.getPage(id);
    this.sessions.delete(id);
    this.createdAt.delete(id);
    try {
      await page.close();
    } catch {
      // الصفحة مغلقة أصلاً — لا مشكلة.
    }
  }

  /** إغلاق كل شيء عند إيقاف الخادم. */
  async shutdown(): Promise<void> {
    for (const page of [...this.sessions.values()]) {
      try {
        await page.close();
      } catch {
        /* تجاهل */
      }
    }
    this.sessions.clear();
    this.createdAt.clear();
    if (this.context) {
      try {
        await this.context.close();
      } catch {
        /* تجاهل */
      }
      this.context = null;
      this.contextPromise = null;
    }
  }
}

export const store = new SessionStore();

/** استخراج النص والروابط من الصفحة (بحد أقصى 200 رابط لتجنب الردود الضخمة). */
export async function extractText(page: Page): Promise<TextResult> {
  const title = await page.title();
  const data = await page.evaluate(() => {
    const text = document.body ? document.body.innerText : "";
    const links: Array<{ text: string; href: string }> = [];
    const seen = new Set<string>();
    for (const a of Array.from(document.querySelectorAll("a[href]"))) {
      const href = (a as HTMLAnchorElement).href;
      const label = (a.textContent ?? "").trim().replace(/\s+/g, " ");
      if (!href || seen.has(href)) continue;
      seen.add(href);
      links.push({ text: label.slice(0, 120), href });
      if (links.length >= 200) break;
    }
    return { text, links };
  });
  return { url: page.url(), title, text: data.text, links: data.links };
}

/** لقطة PNG للصفحة الحالية بصيغة base64 مع أبعاد نافذة العرض. */
export async function takeSnapshot(page: Page): Promise<SnapshotResult> {
  const buffer = await page.screenshot({ type: "png" });
  const viewport = page.viewportSize() ?? DEFAULT_VIEWPORT;
  return {
    pngBase64: buffer.toString("base64"),
    width: viewport.width,
    height: viewport.height,
    url: page.url(),
    title: await page.title(),
  };
}
