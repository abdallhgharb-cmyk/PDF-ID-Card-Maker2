import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const ANDROID_DIR = path.join(ROOT, 'android');
const APP_DIR = path.join(ANDROID_DIR, 'app');
const RES_DIR = path.join(APP_DIR, 'src/main/res');
const MANIFEST_PATH = path.join(APP_DIR, 'src/main/AndroidManifest.xml');
const BUILD_GRADLE_PATH = path.join(APP_DIR, 'build.gradle');
const MAIN_ACTIVITY_PATH = path.join(
  APP_DIR,
  'src/main/java/com/alrazi/midwiferypdf/MainActivity.java'
);

const ICON_SRC = path.join(ROOT, 'public/pwa-512x512.png');
const FOREGROUND_SRC = path.join(ROOT, 'public/android-icon-foreground.png');
const ICON_BG_HEX = '#077488';

if (!fs.existsSync(ANDROID_DIR)) {
  throw new Error('android/ directory not found. Run "npx cap add android" first.');
}

function generateIcons() {
  if (!fs.existsSync(ICON_SRC)) {
    throw new Error(`Missing launcher icon source: ${ICON_SRC}`);
  }
  const fgSrc = fs.existsSync(FOREGROUND_SRC) ? FOREGROUND_SRC : ICON_SRC;

  const densities = [
    { name: 'mipmap-mdpi', launcher: 48, foreground: 108 },
    { name: 'mipmap-hdpi', launcher: 72, foreground: 162 },
    { name: 'mipmap-xhdpi', launcher: 96, foreground: 216 },
    { name: 'mipmap-xxhdpi', launcher: 144, foreground: 324 },
    { name: 'mipmap-xxxhdpi', launcher: 192, foreground: 432 },
  ];

  for (const d of densities) {
    const dir = path.join(RES_DIR, d.name);
    fs.mkdirSync(dir, { recursive: true });

    // Standard launcher icon
    execFileSync('convert', [
      ICON_SRC,
      '-resize',
      `${d.launcher}x${d.launcher}`,
      '-depth',
      '8',
      '-strip',
      path.join(dir, 'ic_launcher.png'),
    ]);

    // Round launcher icon
    const half = d.launcher / 2;
    const edge = d.launcher - 1;
    execFileSync('convert', [
      '-size',
      `${d.launcher}x${d.launcher}`,
      'xc:none',
      '-fill',
      'white',
      '-draw',
      `circle ${half},${half} ${half},${edge}`,
      '(',
      ICON_SRC,
      '-resize',
      `${d.launcher}x${d.launcher}`,
      ')',
      '-compose',
      'SrcIn',
      '-composite',
      '-depth',
      '8',
      '-strip',
      path.join(dir, 'ic_launcher_round.png'),
    ]);

    // Adaptive icon foreground
    execFileSync('convert', [
      fgSrc,
      '-resize',
      `${d.foreground}x${d.foreground}`,
      '-depth',
      '8',
      '-strip',
      path.join(dir, 'ic_launcher_foreground.png'),
    ]);
  }

  // Adaptive icon solid teal background
  const valuesDir = path.join(RES_DIR, 'values');
  fs.mkdirSync(valuesDir, { recursive: true });
  fs.writeFileSync(
    path.join(valuesDir, 'ic_launcher_background.xml'),
    `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="ic_launcher_background">${ICON_BG_HEX}</color>\n</resources>\n`,
    'utf8'
  );

  // Adaptive icon XML definitions for Android 8+
  const anydpiDir = path.join(RES_DIR, 'mipmap-anydpi-v26');
  fs.mkdirSync(anydpiDir, { recursive: true });
  const adaptiveXml = `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
</adaptive-icon>
`;
  fs.writeFileSync(path.join(anydpiDir, 'ic_launcher.xml'), adaptiveXml, 'utf8');
  fs.writeFileSync(path.join(anydpiDir, 'ic_launcher_round.xml'), adaptiveXml, 'utf8');

  // Arabic app name in strings.xml
  const stringsPath = path.join(valuesDir, 'strings.xml');
  fs.writeFileSync(
    stringsPath,
    `<?xml version='1.0' encoding='utf-8'?>
<resources>
    <string name="app_name">تكليف قبالة</string>
    <string name="title_activity_main">تكليف قبالة</string>
    <string name="package_name">com.alrazi.midwiferypdf</string>
    <string name="custom_url_scheme">com.alrazi.midwiferypdf</string>
</resources>
`,
    'utf8'
  );

  // Deep teal status/splash colors
  const colorsPath = path.join(valuesDir, 'colors.xml');
  fs.writeFileSync(
    colorsPath,
    `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="colorPrimary">${ICON_BG_HEX}</color>
    <color name="colorPrimaryDark">#055866</color>
    <color name="colorAccent">#e0b354</color>
    <color name="splashBackground">#eaf0f2</color>
</resources>
`,
    'utf8'
  );

  console.log('✓ Generated all Android launcher & adaptive icons and Arabic strings.');
}

function patchManifest() {
  if (!fs.existsSync(MANIFEST_PATH)) {
    throw new Error(`Missing AndroidManifest.xml at ${MANIFEST_PATH}`);
  }
  let manifest = fs.readFileSync(MANIFEST_PATH, 'utf8');

  // Ensure RTL support and disable cleartext traffic
  if (!manifest.includes('android:supportsRtl=')) {
    manifest = manifest.replace(
      '<application',
      '<application\n        android:supportsRtl="true"\n        android:usesCleartextTraffic="false"'
    );
  } else {
    manifest = manifest.replace(/android:supportsRtl="[^"]*"/, 'android:supportsRtl="true"');
  }

  // Legacy write permission strictly scoped to Android 9 and below (Android 10+ uses MediaStore.Downloads)
  if (!manifest.includes('android.permission.WRITE_EXTERNAL_STORAGE')) {
    manifest = manifest.replace(
      '</manifest>',
      '    <uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="28" />\n</manifest>'
    );
  }

  fs.writeFileSync(MANIFEST_PATH, manifest, 'utf8');

  // Ensure FileProvider file_paths.xml exposes cache/exports for offline PDF sharing
  const filePathsDir = path.join(RES_DIR, 'xml');
  const filePathsXml = path.join(filePathsDir, 'file_paths.xml');
  fs.mkdirSync(filePathsDir, { recursive: true });
  if (!fs.existsSync(filePathsXml)) {
    fs.writeFileSync(
      filePathsXml,
      `<?xml version="1.0" encoding="utf-8"?>
<paths xmlns:android="http://schemas.android.com/apk/res/android">
    <external-path name="my_images" path="." />
    <cache-path name="my_cache_images" path="." />
    <cache-path name="exports_cache" path="exports/" />
</paths>
`,
      'utf8'
    );
  } else {
    let xml = fs.readFileSync(filePathsXml, 'utf8');
    if (!xml.includes('path="exports/"') && !xml.includes('name="my_cache_images" path="."')) {
      xml = xml.replace('</paths>', '    <cache-path name="exports_cache" path="exports/" />\n</paths>');
      fs.writeFileSync(filePathsXml, xml, 'utf8');
    }
  }

  console.log('✓ Patched AndroidManifest.xml (RTL, offline security, legacy storage scope, FileProvider).');
}

function writeMainActivity() {
  fs.mkdirSync(path.dirname(MAIN_ACTIVITY_PATH), { recursive: true });
  const javaCode = `package com.alrazi.midwiferypdf;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.Toast;

import androidx.core.content.FileProvider;

import com.getcapacitor.BridgeActivity;

import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                getWindow().setStatusBarColor(Color.parseColor("#077488"));
            }
        } catch (Exception ignored) {
        }

        WebView webView = getBridge() != null ? getBridge().getWebView() : null;
        if (webView != null) {
            WebSettings settings = webView.getSettings();
            settings.setDomStorageEnabled(true);
            settings.setDatabaseEnabled(true);
            settings.setCacheMode(WebSettings.LOAD_DEFAULT);
            settings.setAllowFileAccess(true);
            webView.addJavascriptInterface(new AndroidFileBridge(), "AndroidFileBridge");
        }
    }

    private String sanitizeFileName(String raw) {
        if (raw == null || raw.trim().isEmpty()) {
            return "midwifery-assignment.pdf";
        }
        String cleaned = raw.trim().replaceAll("[\\\\\\\\/:*?\\"<>|]+", "-");
        return cleaned.isEmpty() ? "midwifery-assignment.pdf" : cleaned;
    }

    private File writeToDownloads(byte[] bytes, String filename, String mimeType) throws Exception {
        File cacheDir = new File(getCacheDir(), "exports");
        if (!cacheDir.exists()) {
            cacheDir.mkdirs();
        }
        File shareFile = new File(cacheDir, filename);
        try (FileOutputStream fos = new FileOutputStream(shareFile)) {
            fos.write(bytes);
            fos.flush();
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            ContentResolver resolver = getContentResolver();
            ContentValues values = new ContentValues();
            values.put(MediaStore.MediaColumns.DISPLAY_NAME, filename);
            values.put(MediaStore.MediaColumns.MIME_TYPE, mimeType);
            values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS);
            Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
            if (uri != null) {
                try (OutputStream out = resolver.openOutputStream(uri)) {
                    if (out != null) {
                        out.write(bytes);
                        out.flush();
                    }
                }
            }
        } else {
            File downloadsDir = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
            if (!downloadsDir.exists()) {
                downloadsDir.mkdirs();
            }
            File target = new File(downloadsDir, filename);
            try (FileOutputStream fos = new FileOutputStream(target)) {
                fos.write(bytes);
                fos.flush();
            }
        }
        return shareFile;
    }

    public class AndroidFileBridge {
        @JavascriptInterface
        public void saveFile(String base64Data, String filename, String mimeType) {
            final String safeName = sanitizeFileName(filename);
            final String safeMime = (mimeType == null || mimeType.isEmpty()) ? "application/pdf" : mimeType;
            try {
                byte[] bytes = Base64.decode(base64Data, Base64.DEFAULT);
                writeToDownloads(bytes, safeName, safeMime);
                runOnUiThread(() ->
                    Toast.makeText(
                        MainActivity.this,
                        "تم الحفظ في التنزيلات: " + safeName,
                        Toast.LENGTH_LONG
                    ).show()
                );
            } catch (Exception e) {
                runOnUiThread(() ->
                    Toast.makeText(
                        MainActivity.this,
                        "تعذر حفظ الملف على الجهاز",
                        Toast.LENGTH_SHORT
                    ).show()
                );
            }
        }

        @JavascriptInterface
        public void saveAndOpenFile(String base64Data, String filename, String mimeType) {
            final String safeName = sanitizeFileName(filename);
            final String safeMime = (mimeType == null || mimeType.isEmpty()) ? "application/pdf" : mimeType;
            try {
                byte[] bytes = Base64.decode(base64Data, Base64.DEFAULT);
                File shareFile = writeToDownloads(bytes, safeName, safeMime);
                runOnUiThread(() -> {
                    Toast.makeText(
                        MainActivity.this,
                        "تم الحفظ في التنزيلات: " + safeName,
                        Toast.LENGTH_SHORT
                    ).show();
                    try {
                        Uri contentUri = FileProvider.getUriForFile(
                            MainActivity.this,
                            getPackageName() + ".fileprovider",
                            shareFile
                        );
                        Intent shareIntent = new Intent(Intent.ACTION_SEND);
                        shareIntent.setType(safeMime);
                        shareIntent.putExtra(Intent.EXTRA_STREAM, contentUri);
                        shareIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                        startActivity(Intent.createChooser(shareIntent, "مشاركة أو فتح الملف"));
                    } catch (Exception ignored) {
                    }
                });
            } catch (Exception e) {
                runOnUiThread(() ->
                    Toast.makeText(
                        MainActivity.this,
                        "تعذر حفظ الملف أو مشاركته",
                        Toast.LENGTH_SHORT
                    ).show()
                );
            }
        }
    }
}
`;
  fs.writeFileSync(MAIN_ACTIVITY_PATH, javaCode, 'utf8');
  console.log('✓ Wrote MainActivity.java with offline AndroidFileBridge.');
}

function patchBuildGradle() {
  if (!fs.existsSync(BUILD_GRADLE_PATH)) {
    throw new Error(`Missing build.gradle at ${BUILD_GRADLE_PATH}`);
  }
  let gradle = fs.readFileSync(BUILD_GRADLE_PATH, 'utf8');

  const versionCode = Number.parseInt(process.env.APP_VERSION_CODE || '1', 10) || 1;
  const versionName = process.env.APP_VERSION_NAME || `1.0.${versionCode}`;

  gradle = gradle.replace(/versionCode\s+\d+/, `versionCode ${versionCode}`);
  gradle = gradle.replace(/versionName\s+"[^"]*"/, `versionName "${versionName}"`);

  if (!gradle.includes('signingConfigs')) {
    const signingBlock = `    signingConfigs {
        release {
            def ksPath = System.getenv("ANDROID_KEYSTORE_PATH")
            if (ksPath && file(ksPath).exists()) {
                storeFile file(ksPath)
                storePassword System.getenv("ANDROID_KEYSTORE_PASSWORD")
                keyAlias System.getenv("ANDROID_KEY_ALIAS")
                keyPassword System.getenv("ANDROID_KEY_PASSWORD")
                enableV1Signing true
                enableV2Signing true
            }
        }
    }
`;
    gradle = gradle.replace(/android\s*\{/, `android {\n${signingBlock}`);
  }

  if (!gradle.includes('signingConfig signingConfigs.release')) {
    gradle = gradle.replace(
      /buildTypes\s*\{\s*release\s*\{/,
      `buildTypes {\n        release {\n            signingConfig signingConfigs.release`
    );
  }

  // Note: allow unsigned fallback only if keystore isn't passed (CI always passes keystore)
  fs.writeFileSync(BUILD_GRADLE_PATH, gradle, 'utf8');
  console.log(`✓ Patched android/app/build.gradle (version ${versionName} / code ${versionCode}, V1+V2 signing).`);
}

generateIcons();
patchManifest();
writeMainActivity();
patchBuildGradle();
