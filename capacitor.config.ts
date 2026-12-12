import type { CapacitorConfig } from '@capacitor/cli';

// CHIBANI AGENT — إعداد Capacitor لبناء APK مباشر (مجاني) من نفس كود الويب.
// ملاحظة: النشر على Google Play يحتاج حساب مطوّر مدفوع (25$ لمرة واحدة) —
// أما APK المباشر (debug) الذي يبنيه GitHub Actions فمجاني تماماً.
const config: CapacitorConfig = {
  // appId ثابت عمداً: تغييره يجعل أندرويد يعامل APK الجديد كتطبيق آخر
  // ولا يحدّث النسخة المثبتة عند المستخدم.
  appId: 'com.korea.agent',
  appName: 'CHIBANI AGENT',
  webDir: 'dist',
  backgroundColor: '#f7f9fc',
  server: {
    // التطبيق يعمل من الملفات المحلية بعد البناء؛ لا خادم خارجي.
    androidScheme: 'https',
  },
  android: {
    // يسمح بالتنقّل داخل التطبيق فقط؛ روابط API الخارجية تبقى عبر fetch.
    allowMixedContent: false,
  },
};

export default config;
