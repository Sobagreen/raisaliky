package com.raisaliky.khet;

import android.app.Activity;
import android.os.Bundle;
import android.os.Build;
import android.content.res.Configuration;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.TextView;
import java.io.IOException;

/** Thin native shell; gameplay and rules run in the bundled WebView. */
public final class MainActivity extends Activity {
    private static final int PORT = 42817;
    private LocalAssetServer server;
    private WebView webView;
    private final String origin = "http://127.0.0.1:" + PORT;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(0xff07110f);
        getWindow().setNavigationBarColor(0xff07110f);
        try {
            server = new LocalAssetServer(getAssets(), PORT);
            server.start();
        } catch (IOException error) {
            TextView message = new TextView(this);
            message.setTextColor(0xffddf0df);
            message.setBackgroundColor(0xff07110f);
            message.setPadding(32, 64, 32, 32);
            message.setText("Не удалось запустить локальное поле Khet. Закройте другие копии приложения и повторите попытку.");
            setContentView(message);
            return;
        }
        webView = new WebView(this);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        settings.setMediaPlaybackRequiresUserGesture(true);
        if (Build.VERSION.SDK_INT >= 26) settings.setSafeBrowsingEnabled(true);
        webView.setWebChromeClient(new WebChromeClient());
        webView.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !isLocal(request.getUrl().toString());
            }
            @Override public boolean shouldOverrideUrlLoading(WebView view, String url) {
                return !isLocal(url);
            }
            private boolean isLocal(String url) {
                return url.equals(origin) || url.startsWith(origin + "/") || url.startsWith(origin + "?") || url.startsWith(origin + "#");
            }
        });
        setContentView(webView);
        if (state == null || webView.restoreState(state) == null) webView.loadUrl(origin + "/");
    }

    @Override public void onConfigurationChanged(Configuration config) { super.onConfigurationChanged(config); }
    @Override public void onSaveInstanceState(Bundle out) {
        if (webView != null) webView.saveState(out);
        super.onSaveInstanceState(out);
    }
    @Override public void onBackPressed() {
        if (webView != null && webView.canGoBack()) webView.goBack();
        else super.onBackPressed();
    }
    @Override public void onDestroy() {
        if (webView != null) { webView.destroy(); webView = null; }
        if (server != null) { server.close(); server = null; }
        super.onDestroy();
    }
}
