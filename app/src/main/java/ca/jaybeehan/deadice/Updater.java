package ca.jaybeehan.deadice;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageInstaller;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.util.Log;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * The "Check for updates" button. Goes online only when it is pressed, only to this project's GitHub releases.
 * Android shows its own confirmation, and refuses any file not signed with the same key as this app.
 */
class Updater {
    interface Listener { void on(String state, String a, String b); }

    // This page forwards to the newest release, so its address gives the version. GitHub's API would too, but it limits how often it can be asked.
    private static final String LATEST = "https://github.com/jaybeehan/TurnGame/releases/latest";
    private static final String FILES = "https://github.com/jaybeehan/TurnGame/releases/download/";
    private static final String ACTION = "ca.jaybeehan.deadice.INSTALL_RESULT";

    private final Activity app;
    private final Listener out;
    private volatile boolean busy;
    private volatile String apk;
    private volatile long size;

    private final BroadcastReceiver result = new BroadcastReceiver() {
        @Override public void onReceive(Context c, Intent i) {
            int status = i.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
            Log.i("DeadIce", "update status " + status + " " + i.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE));
            if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                Intent ask = i.getParcelableExtra(Intent.EXTRA_INTENT);
                out.on("confirm", "", "");
                try { app.startActivity(ask); } catch (Exception e) { out.on("error", "Android could not open the install screen.", ""); }
            } else if (status == PackageInstaller.STATUS_FAILURE_ABORTED) out.on("cancelled", "", "");
            else if (status != PackageInstaller.STATUS_SUCCESS) out.on("error", "Android would not install it (code " + status + ").", "");
        }
    };

    Updater(Activity app, Listener out) {
        this.app = app; this.out = out;
        IntentFilter f = new IntentFilter(ACTION);
        if (Build.VERSION.SDK_INT >= 33) app.registerReceiver(result, f, Context.RECEIVER_NOT_EXPORTED); else app.registerReceiver(result, f);
    }
    void close() { app.unregisterReceiver(result); }

    @SuppressWarnings("deprecation")
    int build() { try { return app.getPackageManager().getPackageInfo(app.getPackageName(), 0).versionCode; } catch (Exception e) { return 0; } }

    private interface Job { void run() throws Exception; }
    private void work(Job j) {
        if (busy) return; busy = true;
        new Thread(() -> {
            try { j.run(); }
            catch (IOException e) { Log.w("DeadIce", "update: " + e); out.on("error", "Could not reach GitHub. Is this device online?", ""); }
            catch (Exception e) { Log.w("DeadIce", "update: " + e); out.on("error", "The update did not work: " + e.getMessage(), ""); }
            finally { busy = false; }
        }).start();
    }

    private static HttpURLConnection open(String url) throws IOException {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000); c.setReadTimeout(30000); c.setRequestProperty("User-Agent", "DeadIce");
        if (c.getResponseCode() != 200) { int r = c.getResponseCode(); c.disconnect(); throw new IOException("HTTP " + r); }
        return c;
    }

    void check() {
        work(() -> {
            HttpURLConnection c = (HttpURLConnection) new URL(LATEST).openConnection();
            c.setInstanceFollowRedirects(false); c.setConnectTimeout(15000); c.setReadTimeout(30000); c.setRequestProperty("User-Agent", "DeadIce");
            int code = c.getResponseCode(); String to = c.getHeaderField("Location"); c.disconnect();
            java.util.regex.Matcher m = java.util.regex.Pattern.compile("/releases/tag/(v\\d+\\.\\d+\\.(\\d+))$").matcher(to == null ? "" : to);
            if (!m.find()) throw new IllegalStateException("GitHub gave no version (HTTP " + code + ")");
            String tag = m.group(1); int latest = Integer.parseInt(m.group(2)); apk = null;
            if (latest > build()) { String u = FILES + tag + "/DeadIce.apk"; HttpURLConnection f = open(u); size = f.getContentLength(); f.disconnect(); if (size > 0) apk = u; }
            Log.i("DeadIce", "update check: have " + build() + ", latest " + latest);
            if (latest > build() && apk != null) out.on("found", tag.replace("v", ""), String.valueOf(Math.max(1, size / 1024))); else out.on("latest", "", "");
        });
    }

    boolean allowed() { return Build.VERSION.SDK_INT < 26 || app.getPackageManager().canRequestPackageInstalls(); }

    void openSetting() {
        try { app.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + app.getPackageName()))); }
        catch (Exception e) {
            try { app.startActivity(new Intent(Settings.ACTION_SETTINGS)); } catch (Exception f) { out.on("error", "Open your device's Settings and look for Unknown sources, under Apps or Security.", ""); }
        }
    }

    void install() {
        if (!allowed()) { out.on("permission", "", ""); return; }
        if (apk == null) return;
        work(() -> {
            PackageInstaller pi = app.getPackageManager().getPackageInstaller();
            PackageInstaller.SessionParams p = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
            p.setAppPackageName(app.getPackageName());
            int id = pi.createSession(p); boolean sent = false;
            try (PackageInstaller.Session s = pi.openSession(id)) {
                HttpURLConnection c = open(apk); long got = 0; int last = -1;
                try (InputStream in = c.getInputStream(); OutputStream o = s.openWrite("DeadIce.apk", 0, size)) {
                    byte[] buf = new byte[16384]; int n;
                    while ((n = in.read(buf)) > 0) {
                        o.write(buf, 0, n); got += n; int pct = (int) (got * 100 / Math.max(1, size));
                        if (pct / 5 != last) { last = pct / 5; out.on("progress", String.valueOf(Math.min(100, pct)), ""); }
                    }
                    s.fsync(o);
                } finally { c.disconnect(); }
                if (got != size) throw new IOException("got " + got + " of " + size);
                Intent back = new Intent(ACTION).setPackage(app.getPackageName());
                int flags = PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 31 ? PendingIntent.FLAG_MUTABLE : 0); // the installer adds its answer
                s.commit(PendingIntent.getBroadcast(app, id, back, flags).getIntentSender()); sent = true;
            } finally { if (!sent) try { pi.abandonSession(id); } catch (Exception e) { /* already gone */ } }
        });
    }
}
