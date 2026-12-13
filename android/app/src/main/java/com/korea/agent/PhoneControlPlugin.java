package com.korea.agent;

import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.provider.Settings;
import android.text.TextUtils;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.json.JSONException;
import org.json.JSONObject;

import java.util.Iterator;

/**
 * CHIBANI AGENT v17.8 — إضافة Capacitor لجسر التحكم بالهاتف.
 * تعرض خدمة إمكانية الوصول (PhoneControlService) لواجهة الويب.
 * كل نداء يعيد خطأً صادقاً عندما تكون الخدمة غير مفعّلة —
 * لا تفعيل تلقائي ولا حيل: التفعيل يدوي من إعدادات أندرويد فقط.
 */
@CapacitorPlugin(name = "PhoneControl")
public class PhoneControlPlugin extends Plugin {

    private boolean serviceEnabledInSettings() {
        Context ctx = getContext();
        String enabled = Settings.Secure.getString(
                ctx.getContentResolver(),
                Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
        if (TextUtils.isEmpty(enabled)) return false;
        ComponentName expected = new ComponentName(ctx, PhoneControlService.class);
        TextUtils.SimpleStringSplitter splitter = new TextUtils.SimpleStringSplitter(':');
        splitter.setString(enabled);
        while (splitter.hasNext()) {
            ComponentName cn = ComponentName.unflattenFromString(splitter.next());
            if (cn != null && cn.equals(expected)) return true;
        }
        return false;
    }

    private PhoneControlService requireService(PluginCall call) {
        PhoneControlService svc = PhoneControlService.getInstance();
        if (svc == null) {
            call.reject("accessibility-disabled");
            return null;
        }
        return svc;
    }

    private void resolveJson(PluginCall call, JSONObject json) {
        try {
            JSObject out = new JSObject();
            Iterator<String> keys = json.keys();
            while (keys.hasNext()) {
                String key = keys.next();
                out.put(key, json.get(key));
            }
            call.resolve(out);
        } catch (JSONException e) {
            call.reject("json-error");
        }
    }

    @PluginMethod
    public void isEnabled(PluginCall call) {
        JSObject out = new JSObject();
        out.put("enabled", serviceEnabledInSettings());
        out.put("running", PhoneControlService.isRunning());
        call.resolve(out);
    }

    @PluginMethod
    public void openAccessibilitySettings(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            JSObject out = new JSObject();
            out.put("ok", true);
            call.resolve(out);
        } catch (Exception e) {
            call.reject("settings-unavailable");
        }
    }

    @PluginMethod
    public void getScreenTree(PluginCall call) {
        PhoneControlService svc = requireService(call);
        if (svc == null) return;
        try {
            resolveJson(call, svc.screenTree());
        } catch (JSONException e) {
            call.reject("json-error");
        }
    }

    @PluginMethod
    public void click(PluginCall call) {
        PhoneControlService svc = requireService(call);
        if (svc == null) return;
        Integer x = call.getInt("x");
        Integer y = call.getInt("y");
        if (x == null || y == null) {
            call.reject("missing-coordinates");
            return;
        }
        try {
            resolveJson(call, svc.clickAt(x, y));
        } catch (JSONException e) {
            call.reject("json-error");
        }
    }

    @PluginMethod
    public void clickNode(PluginCall call) {
        PhoneControlService svc = requireService(call);
        if (svc == null) return;
        String id = call.getString("id");
        if (id == null) {
            call.reject("missing-node-id");
            return;
        }
        try {
            resolveJson(call, svc.clickNode(id));
        } catch (JSONException e) {
            call.reject("json-error");
        }
    }

    @PluginMethod
    public void setText(PluginCall call) {
        PhoneControlService svc = requireService(call);
        if (svc == null) return;
        String text = call.getString("text", "");
        try {
            resolveJson(call, svc.setText(text));
        } catch (JSONException e) {
            call.reject("json-error");
        }
    }

    @PluginMethod
    public void scroll(PluginCall call) {
        PhoneControlService svc = requireService(call);
        if (svc == null) return;
        String direction = call.getString("direction", "down");
        try {
            resolveJson(call, svc.scroll(direction));
        } catch (JSONException e) {
            call.reject("json-error");
        }
    }

    @PluginMethod
    public void globalAction(PluginCall call) {
        PhoneControlService svc = requireService(call);
        if (svc == null) return;
        String name = call.getString("name");
        if (name == null) {
            call.reject("missing-action-name");
            return;
        }
        try {
            resolveJson(call, svc.globalAction(name));
        } catch (JSONException e) {
            call.reject("json-error");
        }
    }
}
