package ca.jaybeehan.deadice;

import android.app.Activity;
import android.content.SharedPreferences;
import android.content.pm.ActivityInfo;
import android.content.pm.PackageManager;
import android.os.Build;
import android.os.Bundle;
import android.util.Log;
import android.view.DisplayCutout;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.webkit.ConsoleMessage;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import org.json.JSONObject;

/** Full-screen shell: shows the game, passes it remote or gamepad presses, and stores its saves. */
public class MainActivity extends Activity {
    private WebView web;
    private SharedPreferences saves;
    private Updater updater;

    /** What the game can call. It only ever loads files packed in the app; web pages are blocked. Only Updater goes online. */
    private class Bridge {
        @JavascriptInterface public void save(String key, String value) { saves.edit().putString(key, value).commit(); }
        @JavascriptInterface public String load(String key) { return saves.getString(key, ""); }
        /** True on phones and tablets, which get the touch layout. TVs do not. */
        @JavascriptInterface public boolean touch() { return isPhone(); }
        @JavascriptInterface public int build() { return updater.build(); }
        @JavascriptInterface public void checkUpdate() { updater.check(); }
        @JavascriptInterface public void installUpdate() { updater.install(); }
        @JavascriptInterface public void allowInstalls() { runOnUiThread(updater::openSetting); }
        @JavascriptInterface public void exit() { runOnUiThread(MainActivity.this::finish); }
    }

    private boolean isPhone() {
        PackageManager pm = getPackageManager();
        return pm.hasSystemFeature(PackageManager.FEATURE_TOUCHSCREEN) && !pm.hasSystemFeature(PackageManager.FEATURE_LEANBACK);
    }

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        // Phones turn either way and respect the rotation lock. A TV is always landscape.
        setRequestedOrientation(isPhone() ? ActivityInfo.SCREEN_ORIENTATION_FULL_USER : ActivityInfo.SCREEN_ORIENTATION_LANDSCAPE);
        saves = getSharedPreferences("saves", MODE_PRIVATE);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        web = new WebView(this);
        web.setBackgroundColor(0xFF12201F);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.setVerticalScrollBarEnabled(false);
        web.setHorizontalScrollBarEnabled(false);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setUseWideViewPort(true);
        s.setTextZoom(100);
        s.setBlockNetworkLoads(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        // Without a client, Android sends page reloads to a browser app instead of doing them here.
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                Log.w("DeadIce", "app renderer lost, restarting"); // low memory, or the TV updated WebView
                recreate(); // the autosave brings the campaign back
                return true;
            }
        });
        web.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onConsoleMessage(ConsoleMessage m) {
                Log.i("DeadIce", m.message() + " (" + m.sourceId() + ":" + m.lineNumber() + ")");
                return true;
            }
        });
        updater = new Updater(this, (state, a, b) -> runOnUiThread(() -> {
            if (!isDestroyed()) web.evaluateJavascript("window._update&&_update(" + JSONObject.quote(state) + "," + JSONObject.quote(a) + "," + JSONObject.quote(b) + ")", null);
        }));
        web.addJavascriptInterface(new Bridge(), "Native");
        FrameLayout frame = new FrameLayout(this);
        frame.setBackgroundColor(0xFF12201F);
        frame.addView(web);
        // Keep the game clear of a phone's camera hole.
        frame.setOnApplyWindowInsetsListener((v, insets) -> {
            if (Build.VERSION.SDK_INT >= 28) {
                DisplayCutout c = insets.getDisplayCutout();
                if (c == null) v.setPadding(0, 0, 0, 0);
                else v.setPadding(c.getSafeInsetLeft(), c.getSafeInsetTop(), c.getSafeInsetRight(), c.getSafeInsetBottom());
            }
            return insets;
        });
        setContentView(frame);
        hideBars();
        web.loadUrl("file:///android_asset/index.html");
    }

    @SuppressWarnings("deprecation") // still the one way that works from Android 6 up
    private void hideBars() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
            | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
    }
    @Override public void onWindowFocusChanged(boolean focus) { super.onWindowFocusChanged(focus); if (focus) hideBars(); }

    private static String name(int code) {
        switch (code) {
            case KeyEvent.KEYCODE_DPAD_UP: return "up";
            case KeyEvent.KEYCODE_DPAD_DOWN: return "down";
            case KeyEvent.KEYCODE_DPAD_LEFT: return "left";
            case KeyEvent.KEYCODE_DPAD_RIGHT: return "right";
            case KeyEvent.KEYCODE_DPAD_CENTER:
            case KeyEvent.KEYCODE_ENTER:
            case KeyEvent.KEYCODE_NUMPAD_ENTER:
            case KeyEvent.KEYCODE_BUTTON_A: return "ok";
            case KeyEvent.KEYCODE_BACK:
            case KeyEvent.KEYCODE_ESCAPE:
            case KeyEvent.KEYCODE_BUTTON_B: return "back";
            case KeyEvent.KEYCODE_MENU:
            case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE:
            case KeyEvent.KEYCODE_BUTTON_START: return "play";
            default: return null;
        }
    }

    @Override public boolean dispatchKeyEvent(KeyEvent e) {
        String k = name(e.getKeyCode());
        if (k == null) return super.dispatchKeyEvent(e);
        boolean arrow = k.equals("up") || k.equals("down") || k.equals("left") || k.equals("right");
        // Holding an arrow repeats. Holding OK or Back does not, so nothing gets confirmed by accident.
        if (e.getAction() == KeyEvent.ACTION_DOWN && (arrow || e.getRepeatCount() == 0))
            web.evaluateJavascript("window.tv&&tv('" + k + "')", null);
        return true;
    }

    // Sleep only when fully hidden. A TV overlay can pause the activity while the game is still on screen.
    @Override protected void onStart() { super.onStart(); web.onResume(); Log.i("DeadIce", "app start"); }
    @Override protected void onResume() { super.onResume(); Log.i("DeadIce", "app resume"); }
    @Override protected void onPause() { super.onPause(); Log.i("DeadIce", "app pause"); }
    @Override protected void onStop() { web.onPause(); super.onStop(); Log.i("DeadIce", "app stop"); }
    @Override protected void onDestroy() { updater.close(); web.destroy(); super.onDestroy(); }
}
