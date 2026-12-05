// browser.ts — إدارة متصفح Chromium الدائم وجلسات التصفح.
// فكرة التصميم: سياق واحد دائم (launchPersistentContext) يُحفظ في مجلد
// profiles/default، وكل جلسة هي صفحة (Page) جديدة داخل هذا السياق.
// بهذا تبقى ملفات تعريف الارتباط (cookies) وتسجيلات الدخول محفوظة
// على الخادم بين إعادة التشغيل، دون حفظ أي كلمة سر في الكود أبداً.
// (v8) لا خروج من الجلسة: أي نافذة منبثقة (popup) يفتحها رابط
// target=_blank أو window.open تُحوَّل إلى تنقّل في الصفحة الرئيسية
// نفسها (نفس الجلسة) ثم تُغلق صفحة الـ popup — فلا يضيع الرابط ولا
// يُفتح تبويب خارج الجلسة أبداً.

import { randomUUID } from "node:crypto";
import * as fs from "node:fs";
import * as path from "node:path";
import { chromium, type BrowserContext, type Page } from "playwright";

export const DEFAULT_VIEWPORT = { width: 390, height: 844 };

// (v8) نافذة العرض الافتراضية مقاس هاتف (Galaxy A05s) لا سطح مكتب:
// بعرض 1280 كانت الصفحة تُعرض مصغّرة ×3.5 على الهاتف فإصبع 40px يغطي
// ~140px من الصفحة والنقر على حقول صغيرة غير دقيق. بعرض 390 تُعرض
// اللقطة بنسبة ~1:1 على الهاتف فالنقر دقيق. للرجوع لسطح المكتب:
//   BRIDGE_VIEWPORT=1280x800
export function viewportFromEnv(): { width: number; height: number } {
  const raw = (process.env.BRIDGE_VIEWPORT || "").trim();
  const m = /^(\d{2,5})x(\d{2,5})$/.exec(raw);
  if (m) {
    const width = Number(m[1]);
    const height = Number(m[2]);
    if (width >= 200 && width <= 4000 && height >= 200 && height <= 4000) {
      return { width, height };
    }
  }
  return DEFAULT_VIEWPORT;
}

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
  /** آخر مرة لُمست فيها الجلسة بأي طلب (ms) — لتشخيص قِدم الجلسة. */
  lastSeenAt: number;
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
  /** موضع التمرير العمودي الحالي (بكسل) — به تستعيد اللوحة موضع المستخدم بعد إعادة إنشاء صامتة. */
  scrollY: number;
}

// ---------------------------------------------------------------------------
// حقل النص المركَّز (v8) — أساس الكتابة الحقيقية من اللوحة.
// بعد أي نقرة قد يركّز Chromium حقل إدخال؛ اللوحة تحتاج معرفة ذلك
// لتفتح خانة كتابة حقيقية. كل المعلومات تُحسب داخل الصفحة نفسها.
// ---------------------------------------------------------------------------

/** وصف العنصر المركَّز حالياً في الصفحة (أو «لا شيء مركَّز»). */
export interface FocusedFieldInfo {
  /** true إن كان العنصر حقل نص قابلاً للكتابة فيه. */
  editable: boolean;
  tag: string;
  type: string;
  placeholder: string;
  name: string;
  value: string;
  /** محدد CSS قوي للحقل (id ثم name ثم مسار nth-of-type) — لإعادة تركيزه قبل الكتابة. */
  selector: string | null;
}

/**
 * يقرأ العنصر المركَّز حالياً (document.activeElement) ويصفه.
 * لا ينقر شيئاً ولا يغيّر التركيز — قراءة فقط.
 */
export async function getFocusedField(page: Page): Promise<FocusedFieldInfo> {
  return await page.evaluate((): FocusedFieldInfo => {
    const empty: FocusedFieldInfo = {
      editable: false,
      tag: '',
      type: '',
      placeholder: '',
      name: '',
      value: '',
      selector: null,
    };
    const el = document.activeElement as HTMLElement | null;
    if (!el || el === document.body || el === document.documentElement) return empty;
    const tag = (el.tagName || '').toLowerCase();
    const input = el as HTMLInputElement;
    const type = (input.type || '').toLowerCase();
    const TEXT_INPUT_TYPES = new Set([
      '',
      'text',
      'search',
      'email',
      'password',
      'tel',
      'url',
      'number',
      'date',
      'time',
      'datetime-local',
      'month',
      'week',
    ]);
    const isTextInput = tag === 'input' && TEXT_INPUT_TYPES.has(type);
    const isTextarea = tag === 'textarea';
    const isContentEditable = el.isContentEditable === true;
    const editable =
      (isTextInput || isTextarea || isContentEditable) && !input.disabled && !input.readOnly;
    // محدد قوي: id فريد، ثم name، ثم مسار nth-of-type كملاذ أخير.
    let selector: string | null = null;
    if (el.id) {
      selector = `#${CSS.escape(el.id)}`;
    } else {
      const name = el.getAttribute('name');
      if (name) {
        selector = `${tag}[name="${CSS.escape(name)}"]`;
      } else if (tag === 'input' || tag === 'textarea') {
        const siblings = Array.from(document.querySelectorAll(tag));
        const idx = siblings.indexOf(el as HTMLInputElement);
        if (idx >= 0) selector = `${tag}:nth-of-type(${idx + 1})`;
      }
    }
    return {
      editable,
      tag,
      type,
      placeholder: el.getAttribute('placeholder') || '',
      name: el.getAttribute('name') || '',
      value: isContentEditable ? (el.textContent ?? '') : (input.value ?? ''),
      selector,
    };
  });
}

/**
 * نقرة حقيقية بإحداثيات الصفحة ثم قراءة العنصر الذي ركّزته النقرة
 * (حقل نص غالباً). مهلة قصيرة لتستقر معالجات التركيز في الصفحة.
 */
export async function clickAt(page: Page, x: number, y: number): Promise<FocusedFieldInfo> {
  await page.mouse.click(x, y);
  await page.waitForTimeout(150);
  return getFocusedField(page);
}

/**
 * تركيز أول حقل نص مرئي في الصفحة (زر «اكتب» في اللوحة).
 * إن كان حقل نص مركَّزاً أصلاً يُعاد كما هو دون نقر جديد.
 * يعيد وصف الحقل المركَّز (editable=false إن لم يوجد أي حقل).
 */
export async function focusFirstEditable(page: Page): Promise<FocusedFieldInfo> {
  const current = await getFocusedField(page);
  if (current.editable) return current;
  await page.evaluate(() => {
    const SKIP_TYPES = new Set([
      'hidden',
      'checkbox',
      'radio',
      'submit',
      'button',
      'file',
      'range',
      'color',
      'image',
      'reset',
    ]);
    const candidates = Array.from(
      document.querySelectorAll('input, textarea, [contenteditable="true"]'),
    ) as HTMLElement[];
    for (const el of candidates) {
      const input = el as HTMLInputElement;
      const type = (input.type || '').toLowerCase();
      if (el.tagName === 'INPUT' && SKIP_TYPES.has(type)) continue;
      if (input.disabled || input.readOnly) continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      const style = getComputedStyle(el);
      if (style.display === 'none' || style.visibility === 'hidden') continue;
      el.focus();
      return;
    }
  });
  await page.waitForTimeout(100);
  return getFocusedField(page);
}

class SessionStore {
  private context: BrowserContext | null = null;
  private contextPromise: Promise<BrowserContext> | null = null;
  private readonly sessions = new Map<string, Page>();
  /** وقت إنشاء كل جلسة — بدونه كانت اللوحة تستأنف أقدم جلسة لا أحدثها. */
  private readonly createdAt = new Map<string, number>();
  /** آخر لمسة لكل جلسة — يُحدَّث مع كل طلب يمسّ الجلسة. */
  private readonly lastSeenAt = new Map<string, number>();

  /** إنشاء (أو إعادة استخدام) السياق الدائم. */
  private getContext(): Promise<BrowserContext> {
    if (this.context) return Promise.resolve(this.context);
    if (!this.contextPromise) {
      this.contextPromise = (async () => {
        const dir = profileDir();
        fs.mkdirSync(dir, { recursive: true });
        const viewport = viewportFromEnv();
        // نافذة هاتف (<=500px) تعني سياق جوال حقيقي: وكيل مستخدم جوال
        // وأحداث لمس، حتى تعرض المواقع نسختها المحمولة بحقول كبيرة.
        const mobile = viewport.width <= 500;
        // حاويات بلا root (مثل Pterodactyl في Nodaroo) تحتاج تعطيل sandbox
        // وتجاوز /dev/shm الصغير — يُفعَّل فقط عند CHROMIUM_NO_SANDBOX=1.
        const sandboxArgs =
          process.env.CHROMIUM_NO_SANDBOX === "1"
            ? ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"]
            : [];
        const options = {
          headless: true,
          viewport,
          isMobile: mobile,
          hasTouch: mobile,
          args: sandboxArgs,
          proxy: proxyFromEnv(),
          // إعدادات واقعية لتقليل كشف الأتمتة قدر الإمكان.
          userAgent: mobile
            ? "Mozilla/5.0 (Linux; Android 14; SM-A057F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36"
            : "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
          locale: "ar-EG",
          timezoneId: "Africa/Algiers",
        } as const;
        // المحاولة الأولى: الوضع الافتراضي (يستخدم headless shell إن وُجد).
        // إن فشل (مثلاً لم يُنزَّل headless shell)، نعيد المحاولة بمتصفح
        // Chromium الكامل في الوضع الخفي — يعمل بالثنائي chrome العادي.
        let ctx: BrowserContext;
        try {
          ctx = await chromium.launchPersistentContext(dir, options);
        } catch (firstErr) {
          console.warn(
            "[bridge] default launch failed, retrying with full chromium:",
            (firstErr as Error).message,
          );
          ctx = await chromium.launchPersistentContext(dir, {
            ...options,
            channel: "chromium",
          });
        }
        // v8: Chromium يفتح تبويب about:blank افتراضياً عند بدء السياق
        // الدائم — أغلقه حتى لا يبقى تبويب يتيم خارج الجلسات؛ كل صفحة
        // بعدها هي جلسة مسجلة (أو popup يُعاد توجيهه ثم يُغلق)، فيبقى
        // عدد صفحات السياق مساوياً لعدد الجلسات تماماً.
        for (const p of ctx.pages()) {
          await p.close().catch(() => {
            // تبويب البدء — إغلاقه آمن دائماً.
          });
        }
        this.context = ctx;
        return ctx;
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
    this.lastSeenAt.set(id, Date.now());
    // إن أُغلقت الصفحة من المتصفح نفسه، أزلها من القائمة.
    page.on("close", () => {
      this.sessions.delete(id);
      this.createdAt.delete(id);
      this.lastSeenAt.delete(id);
    });
    // v8 — لا خروج من الجلسة: أي popup (رابط target=_blank أو
    // window.open) يُحوَّل إلى تنقّل في هذه الصفحة نفسها ثم يُغلق.
    this.attachPopupGuard(page, id);
    return id;
  }

  /**
   * v8 — حارس النوافذ المنبثقة: أي صفحة popup جديدة تُحوَّل إلى تنقّل
   * في الصفحة الرئيسية نفسها (نفس الجلسة، نفس الـ Page) بدل فقدانها
   * أو فتحها خارج الجلسة، ثم تُغلق صفحة الـ popup.
   * - popup برابط فوري (target=_blank أو window.open(url)): يُنقَّل إليه فوراً.
   * - window.open() بلا URL فوري: ننتظر حتى يظهر رابط (حتى 10 ثوانٍ)
   *   ثم ننقّل إليه بالطريقة نفسها.
   * - روابط غير http(s) (مثل about:blank أو مخططات التطبيقات) لا تُنقَّل؛
   *   تُغلق الـ popup فقط حتى لا يبقى تبويب يتيم.
   * - popup يكتب محتواه عبر document.write بلا رابط أبداً لا يمكن
   *   تحويله (لا رابط للتنقّل إليه) — يُغلق بعد مهلة الانتظار.
   * المعالج غير متزامن (fire-and-forget) فلا يحجب النقرة الأصلية،
   * وكل خطوة محمية بـ catch حتى لا يسقط الجسر إن أُغلقت الجلسة أثناءه.
   */
  private attachPopupGuard(page: Page, id: string): void {
    page.on("popup", (popup) => {
      void (async () => {
        let url = popup.url();
        if (!url || url === "about:blank") {
          // window.open() بلا URL فوري — انتظر حتى يظهر رابط.
          try {
            await popup.waitForURL(
              (u) => u.toString() !== "about:blank",
              { timeout: 10000 },
            );
            url = popup.url();
          } catch {
            url = "";
          }
        }
        if (url && /^https?:\/\//i.test(url)) {
          console.log(`[bridge] popup -> ${url} (session ${id})`);
          await page
            .goto(url, { waitUntil: "domcontentloaded", timeout: 30000 })
            .catch(() => {
              // التنقّل فشل — تبقى الصفحة الرئيسية على رابطها الحالي.
            });
        } else if (url) {
          console.log(
            `[bridge] popup ignored (non-http url): ${url} (session ${id})`,
          );
        }
        await popup.close().catch(() => {
          // أُغلقت أصلاً — لا مشكلة.
        });
      })();
    });
  }

  /** جلب صفحة الجلسة أو رمي خطأ إن لم تكن موجودة. */
  getPage(id: string): Page {
    const page = this.sessions.get(id);
    if (!page) {
      const err = new Error(`Session not found: ${id}`) as Error & { status?: number };
      err.status = 404;
      throw err;
    }
    this.lastSeenAt.set(id, Date.now());
    return page;
  }

  /**
   * حالة جلسة واحدة دون إنشائها من جديد (v8 — نقطة الاستئناف/التحقق).
   * تُستخدم للتحقق الصامت أن الجلسة المحفوظة ما زالت حية قبل استئنافها،
   * فلا تُعاد إنشاء جلسة ولا يُعاد تحميل الصفحة عند عودة الاتصال.
   * ترمي 404 برسالة «Session not found» إن كانت الجلسة منتهية فعلاً
   * (مثلاً بعد إعادة تشغيل الحاوية التي تمسح جلسات الذاكرة).
   */
  async getSessionInfo(id: string): Promise<SessionInfo> {
    const page = this.getPage(id);
    let title = "";
    try {
      title = await page.title();
    } catch {
      title = "";
    }
    return {
      id,
      url: page.url(),
      title,
      createdAt: this.createdAt.get(id) ?? 0,
      lastSeenAt: this.lastSeenAt.get(id) ?? 0,
    };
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
      out.push({
        id,
        url: page.url(),
        title,
        createdAt: this.createdAt.get(id) ?? 0,
        lastSeenAt: this.lastSeenAt.get(id) ?? Date.now(),
      });
    }
    return out;
  }

  /** إغلاق جلسة وحذفها من القائمة. */
  async closeSession(id: string): Promise<void> {
    const page = this.getPage(id);
    this.sessions.delete(id);
    this.createdAt.delete(id);
    this.lastSeenAt.delete(id);
    try {
      await page.close();
    } catch {
      // الصفحة مغلقة أصلاً — لا مشكلة.
    }
  }

  /**
   * استعادة موضع التمرير العمودي (v8): بعد إعادة إنشاء صامتة لجلسة
   * منتهية، تعيد اللوحة المستخدم إلى موضعه المحفوظ دون إعادة تحميل.
   */
  async scrollToPage(id: string, y: number): Promise<void> {
    const page = this.getPage(id);
    const target = Math.max(0, Math.round(y) || 0);
    await page.evaluate((yy) => window.scrollTo(0, yy), target);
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
    this.lastSeenAt.clear();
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

/** لقطة PNG للصفحة الحالية بصيغة base64 مع أبعاد نافذة العرض وموضع التمرير. */
export async function takeSnapshot(page: Page): Promise<SnapshotResult> {
  const buffer = await page.screenshot({ type: "png" });
  const viewport = page.viewportSize() ?? DEFAULT_VIEWPORT;
  let scrollY = 0;
  try {
    scrollY = await page.evaluate(() => window.scrollY || 0);
  } catch {
    scrollY = 0;
  }
  return {
    pngBase64: buffer.toString("base64"),
    width: viewport.width,
    height: viewport.height,
    url: page.url(),
    title: await page.title(),
    scrollY,
  };
}
