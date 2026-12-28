package az.pensync.app;

import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(PenScreenPlugin.class);
        super.onCreate(savedInstanceState);
        // pəncərə şəffaf yaradılır ki, şəffaf ekranda arxadakı proqram görünsün;
        // adi işdə isə tam ekran (qeyri-şəffaf) olur, bu daha sürətlidir
        if (Build.VERSION.SDK_INT >= 30) getWindow().getDecorView().post(() -> { try { setTranslucent(false); } catch (Exception e) { } });
    }

    @Override
    public void onDestroy() {
        PenScreenPlugin.cleanup();
        try { stopService(new Intent(this, PenScreenService.class)); } catch (Exception e) { }
        super.onDestroy();
    }
}
