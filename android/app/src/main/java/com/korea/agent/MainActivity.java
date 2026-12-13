package com.korea.agent;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // v17.8: إضافة التحكم بالهاتف تُسجَّل قبل إنشاء الجسر.
        registerPlugin(PhoneControlPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
    }
}
