/* CHIBANI AGENT — Service Worker بسيط: offline shell + cache للأصول الثابتة.
   لا يلمس أي طلب شبكة للـ API (Pollinations وغيره يبقى مباشراً دائماً).
   v9: رُفع اسم الكاش إلى korea-agent-v9 مع اللوحة المضمَّنة في تدفق
   المحادثة (صغيرة افتراضياً 320px، تكبر إلى 85svh داخل التدفق) —
   عند التفعيل يحذف كل الكاشات القديمة (انظر activate). ملاحظة التشخيص
   (من v7): فرضية «الحزمة القديمة المخزنة» مرفوضة أصلاً كسبب لأي عطل —
   الموقع الحي يشير إلى نفس هاش الحزمة في dist/ المحلي، والتنقّل
   (index.html) network-first أصلاً أدناه؛ هذا الرفع وقاية فقط، لا
   إصلاحاً لسبب مثبت.
   v10.1: رُفع اسم الكاش إلى korea-agent-v10.1 مع إصلاحَي الجسر
   والشورتس — حتى لا يقدّم هاتف المستخدم حزمة v10 المخزنة.
   v11: رُفع اسم الكاش إلى korea-agent-v11 مع التشغيل الاحتياطي
   والوكيل الأذكى وواجهة ☰ — حتى لا يقدّم الهاتف حزمة v10.1 المخزنة.
   v11.1: رُفع اسم الكاش إلى korea-agent-v11.1 مع الجسر 1.2.0 (POST
   /sessions/:id/evaluate) وطريقة التشغيل (ب) — حتى لا يقدّم الهاتف
   حزمة v11 المخزنة.
   v11.2: رُفع اسم الكاش إلى korea-agent-v11.2 مع قبول مضيف
   ‎*.trycloudflare.com عنوان جسر (جسر Nodaroo الاحتياطي) — حتى لا
   يقدّم الهاتف حزمة v11.1 المخزنة.
   v12: رُفع اسم الكاش إلى korea-agent-v12 مع الاحتياط التلقائي
   للجسر عند تعثّر تشغيل الفيديو — حتى لا يقدّم الهاتف حزمة
   v11.2 المخزنة.
   v12.1: رُفع اسم الكاش إلى korea-agent-v12.1 مع الوضع الحرفي
   للتسلسلات الصريحة المرتبة (افتح… واكتب… ثم اضغط… ثم انقر…) —
   حتى لا يقدّم الهاتف حزمة v12 المخزنة.
   v12.2: رُفع اسم الكاش إلى korea-agent-v12.2 مع الجسر الاحتياطي
   المضمَّن في الكود (بلا عبارة وبلا لصق) — حتى لا يقدّم الهاتف
   حزمة v12.1 المخزنة.
   v12.3: رُفع اسم الكاش إلى korea-agent-v12.3 مع سلسلة الاحتياط
   (Render #2 أولاً ثم Nodaroo) — حتى لا يقدّم الهاتف حزمة
   v12.2 المخزنة.
   v12.4: رُفع اسم الكاش إلى korea-agent-v12.4 مع الوكيل الذكي
   (استئناف بعد كابتشا يدوية، تدوير الجسر عند الحجب، إعادة توجيه،
   إيقاظ عند فتح التطبيق) — حتى لا يقدّم الهاتف حزمة v12.3 المخزنة.
   v13.0: رُفع اسم الكاش إلى korea-agent-v13.0 مع إعادة بناء الواجهة
   كاملة (شريط جانبي + نافذة إعدادات منبثقة + حذف الأقسام الزائدة) —
   حتى لا يقدّم الهاتف حزمة v12.5 المخزنة.
   v13.1: رُفع اسم الكاش إلى korea-agent-v13.1 مع قسم «فحص الأمان»
   الدفاعي (8 وحدات + بوابة إذن + تقرير Markdown + وحدة بايثون) وإصلاح
   الملحن في الحالة الفارغة — حتى لا يقدّم الهاتف حزمة v13.0 المخزنة.
   v13.3: رُفع اسم الكاش إلى korea-agent-v13.3 مع «الطرفية» (بايثون
   حقيقي داخل المتصفح عبر Pyodide + خط DarkMoon) — حتى لا يقدّم الهاتف
   حزمة v13.1 المخزنة.
   v14.0: رُفع اسم الكاش إلى korea-agent-v14.0 مع بطاقة الخطة
   (معاينة + تعديل أثناء التشغيل) والأفاتار العاطفي ووضع المنافسة
   وجسر الهاتف — حتى لا يقدّم الهاتف حزمة v13.3 المخزنة.
   v15.0: رُفع اسم الكاش إلى korea-agent-v15.0 مع إعادة الهيكلة
   (محلية أولاً + مشغّل مضمّن + بحث بلا Google + مقابلة توضيح) —
   حتى لا يقدّم الهاتف حزمة v14.0 المخزنة.
   v15.1: رُفع اسم الكاش إلى korea-agent-v15.1 مع إصلاح الفيديو
   (خطة الفيديو تُنفَّذ فوراً بلا بطاقة معاينة + معرّف الفيديو لا
   يضيع + لصق رابط يوتيوب بلا جسر) — حتى لا يقدّم الهاتف حزمة
   v15.0 المخزنة.
   v16.0: رُفع اسم الكاش إلى korea-agent-v16.0 مع الوكيل المحلي
   داخل المتصفح (dudko.dev agent-web + WebLLM، بلا جسر وبلا مفتاح)
   — حتى لا يقدّم الهاتف حزمة v15.1 المخزنة.
   v17.0: رُفع اسم الكاش إلى korea-agent-v17.0 مع إعادة الهيكلة
   البيضاء البسيطة والشعار ومراحل العمل والتعلم المحلي — حتى لا
   يقدّم الهاتف حزمة v16.0 المخزنة.
   v17.1: رُفع اسم الكاش إلى korea-agent-v17.1 مع تنفيذ أمر
   المهمة تلقائياً (وضع الوكيل يُفعَّل وحده + النافذة تُفتح داخل
   الواجهة) — حتى لا يقدّم الهاتف حزمة v17.0 المخزنة. */
const CACHE = 'korea-agent-v17.1';
const PRECACHE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(PRECACHE))
      .then(() => self.skipWaiting())
      .catch(() => undefined), // فشل التخزين المسبق لا يمنع التثبيت
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // طلبات خارجية (API) تمر مباشرة

  // التنقّل (HTML): الشبكة أولاً، والـ cache احتياطياً عند انقطاع الاتصال
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put('./index.html', copy)).catch(() => undefined);
          return res;
        })
        .catch(() => caches.match('./index.html')),
    );
    return;
  }

  // الأصول الثابتة (JS/CSS/صور/خطوط): الـ cache أولاً، ثم الشبكة مع التخزين
  event.respondWith(
    caches.match(request).then(
      (cached) =>
        cached ||
        fetch(request).then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(request, copy)).catch(() => undefined);
          }
          return res;
        }),
    ),
  );
});
