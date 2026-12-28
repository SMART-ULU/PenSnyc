package az.pensync.app;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.hardware.display.DisplayManager;
import android.hardware.display.VirtualDisplay;
import android.media.Image;
import android.media.ImageReader;
import android.media.projection.MediaProjection;
import android.media.projection.MediaProjectionManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.util.Base64;
import android.util.DisplayMetrics;
import android.webkit.WebView;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.ByteArrayOutputStream;
import java.nio.ByteBuffer;

/**
 * PenSync: şəffaf ekran (arxadakı proqram görünür) və ekrandan kəsmək (qayçı).
 * Ekran şəkli Android-in ekranı çəkmə icazəsi ilə alınır; icazə bir dəfə soruşulur
 * və şəffaf ekrandan çıxana qədər qalır.
 */
@CapacitorPlugin(name = "PenScreen")
public class PenScreenPlugin extends Plugin {
    static MediaProjection projection;
    static VirtualDisplay display;
    static ImageReader reader;
    static int dw, dh;
    static PenScreenPlugin self;
    private PluginCall waiting;
    private final Handler main = new Handler(Looper.getMainLooper());

    @Override
    public void load() {
        self = this;
    }

    @PluginMethod
    public void setTranslucent(final PluginCall call) {
        final boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        getActivity().runOnUiThread(() -> {
            boolean ok = true;
            if (Build.VERSION.SDK_INT >= 30) {
                try { ok = getActivity().setTranslucent(on); } catch (Exception e) { ok = false; }
            }
            WebView wv = getBridge().getWebView();
            if (wv != null) wv.setBackgroundColor(on ? Color.TRANSPARENT : Color.parseColor("#202020"));
            JSObject r = new JSObject();
            r.put("ok", ok);
            call.resolve(r);
        });
    }

    @PluginMethod
    public void captureRect(PluginCall call) {
        if (projection != null && display != null && reader != null) { capture(call); return; }
        MediaProjectionManager m = (MediaProjectionManager) getContext().getSystemService(Context.MEDIA_PROJECTION_SERVICE);
        if (m == null) { call.reject("unavailable"); return; }
        startActivityForResult(call, m.createScreenCaptureIntent(), "onConsent");
    }

    @PluginMethod
    public void stop(PluginCall call) {
        cleanup();
        try { getContext().stopService(new Intent(getContext(), PenScreenService.class)); } catch (Exception e) { }
        call.resolve();
    }

    @ActivityCallback
    private void onConsent(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) { call.reject("denied"); return; }
        waiting = call;
        Intent si = new Intent(getContext(), PenScreenService.class);
        si.putExtra("code", result.getResultCode());
        si.putExtra("data", result.getData());
        try {
            if (Build.VERSION.SDK_INT >= 26) getContext().startForegroundService(si); else getContext().startService(si);
        } catch (Exception e) { waiting = null; call.reject("service: " + e.getMessage()); }
    }

    /** Xidmət ekranı çəkmə icazəsini aldıqdan sonra çağırır (əsas axında). */
    static void onProjection(MediaProjection p, Exception err) {
        PenScreenPlugin s = self;
        if (s == null) return;
        PluginCall c = s.waiting;
        s.waiting = null;
        if (c == null) return;
        if (p == null) { c.reject(err != null ? String.valueOf(err.getMessage()) : "projection"); return; }
        try { s.setup(p); s.capture(c); } catch (Exception e) { c.reject(String.valueOf(e.getMessage())); }
    }

    private DisplayMetrics metrics() {
        DisplayMetrics dm = new DisplayMetrics();
        getActivity().getWindowManager().getDefaultDisplay().getRealMetrics(dm);
        return dm;
    }

    private void setup(MediaProjection p) {
        projection = p;
        DisplayMetrics dm = metrics();
        dw = dm.widthPixels;
        dh = dm.heightPixels;
        reader = ImageReader.newInstance(dw, dh, PixelFormat.RGBA_8888, 2);
        display = p.createVirtualDisplay("PenSync", dw, dh, dm.densityDpi, DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR, reader.getSurface(), null, main);
    }

    private void capture(final PluginCall call) {
        final Activity a = getActivity();
        a.runOnUiThread(() -> {
            try {
                DisplayMetrics dm = metrics();
                if (dm.widthPixels != dw || dm.heightPixels != dh) {
                    // ekran döndü: ölçünü yenilə
                    dw = dm.widthPixels;
                    dh = dm.heightPixels;
                    ImageReader old = reader;
                    reader = ImageReader.newInstance(dw, dh, PixelFormat.RGBA_8888, 2);
                    display.resize(dw, dh, dm.densityDpi);
                    display.setSurface(reader.getSurface());
                    if (old != null) old.close();
                }
                Image stale = null;
                try { stale = reader.acquireLatestImage(); } catch (Exception e) { }
                if (stale != null) stale.close();
                final WebView wv = getBridge().getWebView();
                // lövhəni bir anlıq gizlədirik ki, arxadakı proqram çəkilsin
                wv.setAlpha(0f);
                main.postDelayed(() -> grab(call, wv, 0), 280);
            } catch (Exception e) { call.reject(String.valueOf(e.getMessage())); }
        });
    }

    private void grab(final PluginCall call, final WebView wv, final int tries) {
        Image img = null;
        try { img = reader.acquireLatestImage(); } catch (Exception e) { }
        if (img == null && tries < 10) { main.postDelayed(() -> grab(call, wv, tries + 1), 80); return; }
        wv.setAlpha(1f);
        if (img == null) { call.reject("noframe"); return; }
        try {
            Image.Plane pl = img.getPlanes()[0];
            ByteBuffer buf = pl.getBuffer();
            int ps = pl.getPixelStride(), rs = pl.getRowStride(), w = img.getWidth(), h = img.getHeight();
            Bitmap full = Bitmap.createBitmap(rs / ps, h, Bitmap.Config.ARGB_8888);
            full.copyPixelsFromBuffer(buf);
            img.close();
            int[] loc = new int[2];
            wv.getLocationOnScreen(loc);
            float d = wv.getResources().getDisplayMetrics().density;
            double bx = call.getDouble("x", 0.0), by = call.getDouble("y", 0.0), bw = call.getDouble("width", 0.0), bh = call.getDouble("height", 0.0);
            int L = 0, T = 0, W = w, H = h;
            if (bw > 0 && bh > 0) {
                L = (int) Math.round(loc[0] + bx * d);
                T = (int) Math.round(loc[1] + by * d);
                W = (int) Math.round(bw * d);
                H = (int) Math.round(bh * d);
            }
            L = Math.max(0, Math.min(L, w - 1));
            T = Math.max(0, Math.min(T, h - 1));
            W = Math.max(1, Math.min(W, w - L));
            H = Math.max(1, Math.min(H, h - T));
            Bitmap out = Bitmap.createBitmap(full, L, T, W, H);
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            out.compress(Bitmap.CompressFormat.PNG, 100, bo);
            JSObject r = new JSObject();
            r.put("png", Base64.encodeToString(bo.toByteArray(), Base64.NO_WRAP));
            r.put("w", W);
            r.put("h", H);
            call.resolve(r);
        } catch (Exception e) { call.reject(String.valueOf(e.getMessage())); }
    }

    static void cleanup() {
        try { if (display != null) display.release(); } catch (Exception e) { }
        display = null;
        try { if (reader != null) reader.close(); } catch (Exception e) { }
        reader = null;
        MediaProjection p = projection;
        projection = null;
        try { if (p != null) p.stop(); } catch (Exception e) { }
    }
}
