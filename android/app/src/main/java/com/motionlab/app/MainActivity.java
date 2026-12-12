package com.motionlab.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.res.Resources;
import android.graphics.drawable.ColorDrawable;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.view.View;
import android.view.Window;
import android.view.WindowInsets;
import android.view.WindowInsetsController;

import androidx.webkit.WebViewAssetLoader;

import java.io.IOException;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

/**
 * A full-screen WebView for the local studio bundle.
 *
 * The bundle is served from the app's own assets through WebViewAssetLoader,
 * so it gets an https origin and no network server is needed.
 */
public class MainActivity extends Activity {

    private static final String HOST = "appassets.androidplatform.net";
    private static final String ORIGIN = "https://" + HOST;
    private static final String START_URL = ORIGIN + "/";

    /* The theme the page reported last time. The window behind the page and
       the system bar icons use it until the page reports again. */
    private static final String PREFS = "shell";
    private static final String PREF_DARK = "dark";

    private WebView webView;
    private WebViewAssetLoader assets;
    private FrameLayout root;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);

        assets = new WebViewAssetLoader.Builder()
                .addPathHandler("/", new WebViewAssetLoader.AssetsPathHandler(this))
                .build();

        webView = new WebView(this);

        // The page already handles its own safe areas. Inset the whole
        // WebView and consume the window insets, so the page sees a normal
        // browser-sized viewport instead of drawing under the status bar.
        root = new FrameLayout(this);
        root.addView(webView, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT,
                FrameLayout.LayoutParams.MATCH_PARENT));
        setContentView(root);

        // The launch frame is one fixed dark canvas, so it cannot go stale.
        // Clear any splash theme an older version stored per package, outside
        // the app's data, so the manifest frame is the one that draws.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            getSplashScreen().setSplashScreenTheme(Resources.ID_NULL);
        }
        applyTheme(rememberedDark());
        root.setOnApplyWindowInsetsListener((view, insets) -> {
            view.setPadding(
                    insets.getSystemWindowInsetLeft(),
                    insets.getSystemWindowInsetTop(),
                    insets.getSystemWindowInsetRight(),
                    insets.getSystemWindowInsetBottom());
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) return WindowInsets.CONSUMED;
            return insets.consumeSystemWindowInsets();
        });

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        settings.setSupportZoom(false);

        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) {
            WebView.setWebContentsDebuggingEnabled(true);
        }

        webView.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (!isAppOrigin(url)) return null;

                // The studio is a single page: the root and every route it
                // knows must receive the shell. Assets keep their own paths.
                if (request.isForMainFrame() && !hasExtension(url.getPath())) return indexHtml();

                return assets.shouldInterceptRequest(url);
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri url = request.getUrl();
                if (isAppOrigin(url)) return false;
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, url));
                } catch (ActivityNotFoundException ignored) {
                    // Nothing on the device can open this link.
                }
                return true;
            }
        });
        webView.setWebChromeClient(new WebChromeClient());
        webView.addJavascriptInterface(new ShellBridge(), "MotionLabShell");

        if (state != null) {
            webView.restoreState(state);
        } else {
            webView.loadUrl(START_URL);
        }
        root.requestApplyInsets();
    }

    /* The studio's switch reports the web theme here, so the strips and the
       status and navigation bar icons change with the page. */
    public final class ShellBridge {
        @JavascriptInterface
        public void setTheme(String theme) {
            // The bridge runs off the UI thread. Views and window bars must
            // change on the UI thread, or the icon appearance is dropped.
            boolean dark = "dark".equals(theme);
            runOnUiThread(() -> applyTheme(dark));
        }
    }

    /* The page is the only judge of its theme: the WebView reports its own
       light or dark, which need not match the phone. Keep its answer. With no
       answer yet the app opens dark, the same as its launch frame. */
    private boolean rememberedDark() {
        return getSharedPreferences(PREFS, MODE_PRIVATE).getBoolean(PREF_DARK, true);
    }

    private void rememberTheme(boolean dark) {
        getSharedPreferences(PREFS, MODE_PRIVATE).edit().putBoolean(PREF_DARK, dark).apply();
    }

    private void applyTheme(boolean dark) {
        // The page is the only judge of its theme. Remember its answer, so the
        // next boot paints the window and the bar icons on the same colour
        // before the page speaks.
        rememberTheme(dark);

        int color = getColor(dark ? R.color.canvas_dark : R.color.canvas);
        root.setBackgroundColor(color);
        webView.setBackgroundColor(color);

        Window window = getWindow();
        window.setBackgroundDrawable(new ColorDrawable(color));

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowInsetsController bars = window.getInsetsController();
            if (bars == null) return;
            int mask = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS
                    | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
            bars.setSystemBarsAppearance(dark ? 0 : mask, mask);
        } else {
            int flags = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR
                    | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            window.getDecorView().setSystemUiVisibility(dark ? 0 : flags);
        }
    }

    private static boolean isAppOrigin(Uri url) {
        return "https".equals(url.getScheme()) && HOST.equals(url.getHost());
    }

    private static boolean hasExtension(String path) {
        if (path == null) return false;
        return path.substring(path.lastIndexOf('/') + 1).contains(".");
    }

    private WebResourceResponse indexHtml() {
        try {
            InputStream stream = getAssets().open("index.html");
            WebResourceResponse response = new WebResourceResponse("text/html", "utf-8", stream);
            Map<String, String> headers = new HashMap<>();
            headers.put("Cache-Control", "no-store");
            response.setResponseHeaders(headers);
            return response;
        } catch (IOException missing) {
            return null;
        }
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        if (webView != null) webView.saveState(outState);
    }

    @Override
    protected void onPause() {
        super.onPause();
        if (webView != null) webView.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (webView != null) webView.onResume();
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.loadUrl("about:blank");
            webView.stopLoading();
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
