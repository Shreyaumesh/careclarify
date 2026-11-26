# Capacitor packaging notes

CareClarify remains a server-rendered Next.js application. Capacitor should load the deployed HTTPS site in a WebView; it must not use static export because authentication, private file serving, AI routes, and database-backed APIs require the Next.js server.

## Before packaging

- Deploy the web app with the production environment variables from `.env.example` and use the public HTTPS deployment URL for `NEXTAUTH_URL`.
- Register the mobile WebView redirect/callback URL with Google OAuth before enabling Google sign-in in a packaged app. Test OAuth in the target Android and iOS WebViews; third-party cookie and redirect behaviour differs from desktop browsers.
- Keep API requests same-origin. Do not hard-code `localhost`, API keys, Blob URLs, or a development deployment URL in the WebView.
- Use HTTPS only. The app’s session cookie and server-side authorization remain the security boundary; a Capacitor profile picker must never be treated as record isolation.

## Uploads and files

- The current HTML file inputs work for files chosen in a mobile browser/WebView. Test image and PDF selection on each target OS.
- Camera capture or document scanning may require a Capacitor Camera/File Picker plugin later; no plugin is required for existing file selection.
- Private documents are served through authenticated API routes. Do not replace those links with public object-storage URLs or enable WebView caching for responses containing health data.

## Test checklist

1. Google sign-in and sign-out after a cold application start.
2. Upload JPEG/PNG/WebP X-rays and PDFs within server size limits.
3. Open a private report/image only while authenticated, then verify it fails after sign-out.
4. Verify browser speech synthesis for English, Kannada, and Hindi; device voice availability varies, so the interface must retain its unavailable-voice message.
5. Test deep links to reports and X-ray PDF downloads on both platforms.

This preparation is not an implementation of a native app and does not relax web authorization or storage protections.
