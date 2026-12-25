# بناء تطبيق أندرويد (APK) بدون إنترنت عبر GitHub

تم تجهيز المشروع بالكامل لبناء تطبيق أندرويد أصلي موقّع وجاهز للتثبيت مع:
- أيقونة رسمية مخصصة للتطبيق (تدعم الأيقونات الدائرية والتكيفية على Android 8+).
- عمل كامل بدون إنترنت (تضمين الملفات والصور + Service Worker + حفظ تلقائي محلي).
- دعم تصدير وحفظ ملفات PDF وصور PNG مباشرة في مجلد **التنزيلات (Downloads)** داخل تطبيق الأندرويد عبر جسر أصلي (`AndroidFileBridge`).
- توقيع رقمي تلقائي (`V1 + V2`) ليكون ملف APK قابلاً للتثبيت فوراً.

## كيف تحصل على ملف APK الجاهز؟
1. ادفع (Push / Sync) التحديثات إلى مستودع GitHub:
   `https://github.com/abdallhgharb-cmyk/PDF-ID-Card-Maker`
2. سيبدأ GitHub Actions البناء تلقائياً خلال بضع دقائق. يمكنك متابعة التقدم من تبويب **Actions**:
   `https://github.com/abdallhgharb-cmyk/PDF-ID-Card-Maker/actions`
3. بعد اكتمال البناء بنجاح، ستجد ملف **`midwifery-assignment-signed.apk`** جاهزاً للتحميل المباشر من:
   - صفحة الإصدارات (الأسهل للجوال):
     `https://github.com/abdallhgharb-cmyk/PDF-ID-Card-Maker/releases/tag/android-latest`
   - أو من تبويب **Actions → Build Signed Android APK → Artifacts**.

## (اختياري) استخدام مفتاح توقيع ثابت للتحديثات المستقبلية
يعمل البناء تلقائياً بدون أي إعدادات عبر توليد مفتاح توقيع صالح في كل بناء. وإذا أردت تحديث التطبيق مستقبلاً فوق النسخة القديمة بدون حذفها، أضف هذه الأسرار في إعدادات مستودع GitHub (`Settings → Secrets and variables → Actions`):
- `ANDROID_KEYSTORE_BASE64`
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`
