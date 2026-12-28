package az.pensync.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.Service;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.media.projection.MediaProjection;
import android.media.projection.MediaProjectionManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import androidx.core.app.NotificationCompat;

/** Android ekranı çəkməyə yalnız ön planda işləyən xidmətlə icazə verir. */
public class PenScreenService extends Service {
    private static final String CH = "pensync_screen";

    @Override
    public IBinder onBind(Intent intent) { return null; }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationManager nm = getSystemService(NotificationManager.class);
            if (nm != null) nm.createNotificationChannel(new NotificationChannel(CH, "Ekrandan kəsmə", NotificationManager.IMPORTANCE_LOW));
        }
        Notification n = new NotificationCompat.Builder(this, CH)
            .setContentTitle("PenSync")
            .setContentText("Qayçı ekrandan kəsməyə hazırdır")
            .setSmallIcon(android.R.drawable.ic_menu_crop)
            .setOngoing(true)
            .build();
        final Handler main = new Handler(Looper.getMainLooper());
        try {
            if (Build.VERSION.SDK_INT >= 29) startForeground(7, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION);
            else startForeground(7, n);
            if (intent == null) throw new IllegalStateException("no intent");
            int code = intent.getIntExtra("code", 0);
            Intent data = intent.getParcelableExtra("data");
            MediaProjectionManager m = (MediaProjectionManager) getSystemService(MEDIA_PROJECTION_SERVICE);
            final MediaProjection p = m.getMediaProjection(code, data);
            if (p == null) throw new IllegalStateException("no projection");
            p.registerCallback(new MediaProjection.Callback() {
                @Override
                public void onStop() {
                    PenScreenPlugin.cleanup();
                    PenScreenService.this.stopSelf();
                }
            }, main);
            main.post(() -> PenScreenPlugin.onProjection(p, null));
        } catch (final Exception e) {
            main.post(() -> PenScreenPlugin.onProjection(null, e));
            stopSelf();
        }
        return START_NOT_STICKY;
    }
}
