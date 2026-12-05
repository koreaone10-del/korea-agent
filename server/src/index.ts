// index.ts — خادم جسر المتصفح (Browser Bridge) لمشروع KOREA AGENT.
// خادم HTTP صغير (Express) يتحكم في Chromium حقيقي عبر Playwright،
// ليستطيع تطبيق الويب الثابت عرض صفحات وتسجيل الدخول (مثل فيسبوك)
// من داخل التطبيق — وهو ما لا يستطيع موقع ثابت فعله إطلاقاً.
//
// العقد الكامل موثّق في server/README.md. كل الأخطاء بصيغة:
//   { ok: false, error: "..." }
// مع رمز HTTP مناسب (400 مدخلات خاطئة، 404 جلسة غير موجودة، 500 غير ذلك).
// (v8 — 1.1.0) النوافذ المنبثقة (popup) لا تخرج من الجلسة أبداً: معالج
// popup في browser.ts يحوّل أي popup إلى تنقّل في صفحة الجلسة نفسها.

import cors from "cors";
import express, {
  type NextFunction,
  type Request,
  type Response,
} from "express";
import { clickAt, extractText, focusFirstEditable, getFocusedField, store, takeSnapshot, viewportFromEnv } from "./browser.js";

const VERSION = "1.2.0";
const PORT = Number(process.env.PORT ?? 3100);

const app = express();

// CORS مفتوح: التطبيق الثابت سيتصل بالجسر من أي نطاق (Netlify / GitHub Pages...).
app.use(cors());
app.use(express.json({ limit: "1mb" }));

// ---------- أدوات مساعدة ----------

type AsyncHandler = (
  req: Request,
  res: Response,
  next: NextFunction,
) => Promise<unknown>;

/** يلتقط أخطاء المعالجات غير المتزامنة ويمررها إلى معالج الأخطاء. */
function wrap(fn: AsyncHandler) {
  return (req: Request, res: Response, next: NextFunction) => {
    fn(req, res, next).catch(next);
  };
}

function httpError(status: number, message: string): Error & { status: number } {
  const err = new Error(message) as Error & { status: number };
  err.status = status;
  return err;
}

function sessionId(req: Request): string {
  const id = req.params.id;
  return Array.isArray(id) ? id[0] : id;
}

function requireString(value: unknown, name: string): string {
  if (typeof value !== "string" || value.trim() === "") {
    throw httpError(400, `Missing or invalid field: ${name}`);
  }
  return value.trim();
}

function requireNumber(value: unknown, name: string): number {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw httpError(400, `Missing or invalid field: ${name}`);
  }
  return value;
}

// ---------- المسارات ----------

// فحص الصحة — يستخدمه التطبيق لمعرفة أن الجسر حي.
app.get("/health", (_req, res) => {
  res.json({ ok: true, bridge: "korea-agent-bridge", version: VERSION });
});

// إنشاء جلسة جديدة (سياق Chromium دائم).
app.post(
  "/sessions",
  wrap(async (_req, res) => {
    const sessionId = await store.createSession();
    res.status(201).json({ sessionId });
  }),
);

// قائمة الجلسات الحية.
app.get(
  "/sessions",
  wrap(async (_req, res) => {
    const sessions = await store.listSessions();
    res.json({ sessions });
  }),
);

// حالة جلسة واحدة دون إنشائها من جديد (v8 — نقطة الاستئناف/التحقق).
// اللوحة تتحقق بها صامتاً أن جلستها المحفوظة ما زالت حية بعد نوم
// الجسر أو عودة الاتصال؛ 404 تعني أن الجلسة ماتت (إعادة تشغيل
// الحاوية تمسح جلسات الذاكرة) فتُعاد إنشاؤها على نفس الـ URL.
app.get(
  "/sessions/:id",
  wrap(async (req, res) => {
    const session = await store.getSessionInfo(sessionId(req));
    res.json({ ok: true, session });
  }),
);

// الانتقال إلى رابط.
app.post(
  "/sessions/:id/navigate",
  wrap(async (req, res) => {
    const url = requireString(req.body?.url, "url");
    const page = store.getPage(sessionId(req));
    await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
    res.json({ ok: true, title: await page.title(), url: page.url() });
  }),
);

// لقطة PNG بصيغة base64.
app.get(
  "/sessions/:id/snapshot",
  wrap(async (req, res) => {
    const page = store.getPage(sessionId(req));
    const snap = await takeSnapshot(page);
    res.json({ ok: true, ...snap });
  }),
);

// نص الصفحة وروابطها.
app.get(
  "/sessions/:id/text",
  wrap(async (req, res) => {
    const page = store.getPage(sessionId(req));
    const data = await extractText(page);
    res.json({ ok: true, ...data });
  }),
);

// نقرة بإحداثيات الصفحة — وتعيد وصف العنصر الذي ركّزته النقرة (v8)
// حتى تفتح اللوحة خانة كتابة حقيقية إن كان حقل نص.
app.post(
  "/sessions/:id/click",
  wrap(async (req, res) => {
    const x = requireNumber(req.body?.x, "x");
    const y = requireNumber(req.body?.y, "y");
    const page = store.getPage(sessionId(req));
    const focused = await clickAt(page, x, y);
    res.json({ ok: true, focused });
  }),
);

// العنصر المركَّز حالياً في الصفحة (v8) — قراءة فقط، بلا نقر.
app.get(
  "/sessions/:id/focus",
  wrap(async (req, res) => {
    const page = store.getPage(sessionId(req));
    const focused = await getFocusedField(page);
    res.json({ ok: true, focused });
  }),
);

// تركيز أول حقل نص مرئي في الصفحة (v8 — زر «اكتب» في اللوحة).
// إن كان حقل نص مركَّزاً أصلاً يُعاد كما هو دون نقر جديد.
app.post(
  "/sessions/:id/focus-first",
  wrap(async (req, res) => {
    const page = store.getPage(sessionId(req));
    const focused = await focusFirstEditable(page);
    res.json({ ok: true, focused });
  }),
);

// كتابة نص: في العنصر المحدد، أو في العنصر المركّز حالياً.
// إن طُلب submit يُضغط Enter بعد الكتابة.
// (v8) إن طُلب clear يُحدَّد كل نص الحقل أولاً (Ctrl+A) ثم يُستبدل
// بالنص الجديد — أو يُمسح تماماً إن كان النص فارغاً (Backspace).
app.post(
  "/sessions/:id/type",
  wrap(async (req, res) => {
    const clear = req.body?.clear === true;
    const text = typeof req.body?.text === "string" ? req.body.text : "";
    if (!clear && text.trim() === "") {
      throw httpError(400, "Missing or invalid field: text");
    }
    const selector =
      typeof req.body?.selector === "string" && req.body.selector.trim() !== ""
        ? req.body.selector.trim()
        : undefined;
    const submit = req.body?.submit === true;
    const page = store.getPage(sessionId(req));
    if (selector) {
      await page.click(selector, { timeout: 10000 });
    }
    if (clear) {
      await page.keyboard.press("Control+A");
      if (text) {
        await page.keyboard.type(text);
      } else {
        await page.keyboard.press("Backspace");
      }
    } else {
      await page.keyboard.type(text);
    }
    if (submit) {
      await page.keyboard.press("Enter");
    }
    res.json({ ok: true });
  }),
);

// تمرير عمودي بمقدار dy بكسل.
app.post(
  "/sessions/:id/scroll",
  wrap(async (req, res) => {
    const dy = requireNumber(req.body?.dy, "dy");
    const page = store.getPage(sessionId(req));
    await page.mouse.wheel(0, dy);
    res.json({ ok: true });
  }),
);

// استعادة موضع تمرير مطلق (v8): بعد إعادة إنشاء صامتة لجلسة منتهية،
// تعيد اللوحة المستخدم إلى موضعه المحفوظ (y بكسل) دون إعادة تحميل.
app.post(
  "/sessions/:id/scrollTo",
  wrap(async (req, res) => {
    const y = requireNumber(req.body?.y, "y");
    await store.scrollToPage(sessionId(req), y);
    res.json({ ok: true });
  }),
);

// التنقل في السجل.
app.post(
  "/sessions/:id/back",
  wrap(async (req, res) => {
    await store.getPage(sessionId(req)).goBack({ timeout: 15000 }).catch(() => {
      // لا سجل سابق — ليست خطأً قاتلاً.
    });
    res.json({ ok: true });
  }),
);

app.post(
  "/sessions/:id/forward",
  wrap(async (req, res) => {
    await store.getPage(sessionId(req)).goForward({ timeout: 15000 }).catch(() => {
      // لا سجل لاحق — ليست خطأً قاتلاً.
    });
    res.json({ ok: true });
  }),
);

app.post(
  "/sessions/:id/reload",
  wrap(async (req, res) => {
    await store.getPage(sessionId(req)).reload({ timeout: 30000 });
    res.json({ ok: true });
  }),
);

// تنفيذ JS داخل صفحة الجلسة (v11.1 — طريقة b لتشغيل الفيديو).
// يستخدمه العميل فقط من خطوات الخطة لأوامر المستخدم المباشرة: تشغيل
// فيديو أمر بتشغيله، وقراءة حالة عنصر الفيديو (currentTime وpaused
// وreadyState). ملاحظة أمان موثقة: الجسر بلا مصادقة أصلاً ومساراته
// (navigate/click/type) تتحكم بالمتصفح كاملاً — أي من يملك رابط الجسر
// يستطيع التنقل والكتابة والنقر في أي موقع؛ هذا المسار لا يوسّع نموذج
// الثقة القائم، ولا ينفَّذ إلا سكربت العميل نفسه في جلسة المستخدم.
// يُعاد value كما هو (JSON) أو null إن كان undefined.
app.post(
  "/sessions/:id/evaluate",
  wrap(async (req, res) => {
    const script = requireString(req.body?.script, "script");
    if (script.length > 20000) throw httpError(400, "Script too long");
    const page = store.getPage(sessionId(req));
    const value = await page.evaluate(script);
    res.json({ ok: true, value: value ?? null });
  }),
);

// حذف جلسة.
app.delete(
  "/sessions/:id",
  wrap(async (req, res) => {
    await store.closeSession(sessionId(req));
    res.json({ ok: true });
  }),
);

// ---------- معالجة الأخطاء ----------

// مسار غير معروف.
app.use((_req, res) => {
  res.status(404).json({ ok: false, error: "Not found" });
});

// معالج الأخطاء العام — كل الأخطاء تخرج بصيغة { ok:false, error }.
app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const status =
    err instanceof Error && "status" in err
      ? Number((err as Error & { status?: unknown }).status) || 500
      : 500;
  const message = err instanceof Error ? err.message : "Internal error";
  if (status >= 500) console.error("[bridge]", err);
  res.status(status).json({ ok: false, error: message });
});

// ---------- التشغيل والإيقاف النظيف ----------

const server = app.listen(PORT, () => {
  const viewport = viewportFromEnv();
  console.log(`[bridge] korea-agent-bridge v${VERSION} listening on :${PORT}`);
  console.log(`[bridge] viewport ${viewport.width}x${viewport.height}`);
});

async function shutdown(signal: string): Promise<void> {
  console.log(`[bridge] ${signal} — shutting down...`);
  server.close();
  await store.shutdown();
  process.exit(0);
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
