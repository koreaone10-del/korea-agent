package com.korea.agent;

import android.accessibilityservice.AccessibilityService;
import android.accessibilityservice.GestureDescription;
import android.graphics.Path;
import android.graphics.Rect;
import android.os.Bundle;
import android.view.accessibility.AccessibilityEvent;
import android.view.accessibility.AccessibilityNodeInfo;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.Locale;

/**
 * CHIBANI AGENT v17.8 — جسر التحكم بالهاتف (Accessibility).
 *
 * يعمل فقط بعد أن يُفعّل المستخدم الخدمة بنفسه من إعدادات أندرويد
 * (إمكانية الوصول). يقرأ شجرة عناصر الشاشة الحالية وينفّذ نقراً/كتابة/
 * إجراءات عامة بطلب صريح من واجهة التطبيق بعد بطاقة إذن — لا تحكم
 * صامتاً ولا في الخلفية، ولا يرسل أي بيانات خارج الجهاز.
 *
 * رفض بالتصميم: حقول كلمات السر لا تُقرأ نصوصها ولا تُكتب ولا تُنقر،
 * والشاشات الحساسة (بنوك/دفع/محافظ) يُرفض النقر والكتابة والتمرير
 * فيها؛ يبقى «رجوع/الرئيسية» مسموحاً كمخرج آمن فقط.
 */
public class PhoneControlService extends AccessibilityService {

    private static volatile PhoneControlService instance;

    private static final int MAX_NODES = 500;
    private static final int MAX_DEPTH = 40;

    /** حزم حساسة يُرفض التحكم فيها (بنوك/دفع/محافظ/تداول). */
    private static final String[] SENSITIVE_PACKAGES = {
            "com.binance", "com.paypal", "com.google.android.apps.walletnfcrel",
            "com.samsung.android.spay", "com.chase", "com.bankofamerica",
            "com.wellsfargo", "com.citi", "com.hsbc", "com.barclays",
            "com.revolut", "com.wise", "com.coinbase", "com.bybit",
            "com.okex", "com.kraken", "com.trustwallet", "io.metamask",
    };

    public static PhoneControlService getInstance() {
        return instance;
    }

    public static boolean isRunning() {
        return instance != null;
    }

    @Override
    protected void onServiceConnected() {
        super.onServiceConnected();
        instance = this;
    }

    @Override
    public void onDestroy() {
        if (instance == this) instance = null;
        super.onDestroy();
    }

    @Override
    public void onAccessibilityEvent(AccessibilityEvent event) {
        // لا تتبّع ولا تسجيل: القراءة تحدث فقط عند طلب صريح من الواجهة.
    }

    @Override
    public void onInterrupt() {
        // لا شيء لإيقافه — لا عمليات خلفية.
    }

    // ------------------------------------------------------------------
    // حساسية الشاشة
    // ------------------------------------------------------------------

    static boolean isSensitivePackage(String pkg) {
        if (pkg == null) return false;
        String p = pkg.toLowerCase(Locale.ROOT);
        for (String s : SENSITIVE_PACKAGES) {
            if (p.startsWith(s)) return true;
        }
        return p.contains("bank") || p.contains("banking");
    }

    private boolean hasPasswordNode(AccessibilityNodeInfo node, int depth) {
        if (node == null || depth > MAX_DEPTH) return false;
        if (node.isPassword()) return true;
        for (int i = 0; i < node.getChildCount(); i++) {
            AccessibilityNodeInfo child = node.getChild(i);
            if (child != null && hasPasswordNode(child, depth + 1)) return true;
        }
        return false;
    }

    /** سبب الرفض إن كانت الشاشة الحالية حساسة، وإلا null. */
    private String sensitiveBlockReason() {
        AccessibilityNodeInfo root = getRootInActiveWindow();
        if (root == null) return null;
        CharSequence pkg = root.getPackageName();
        if (pkg != null && isSensitivePackage(pkg.toString())) {
            return "sensitive-app";
        }
        if (hasPasswordNode(root, 0)) return "password-field";
        return null;
    }

    // ------------------------------------------------------------------
    // قراءة الشاشة
    // ------------------------------------------------------------------

    public JSONObject screenTree() throws JSONException {
        JSONObject out = new JSONObject();
        AccessibilityNodeInfo root = getRootInActiveWindow();
        if (root == null) {
            out.put("ok", false);
            out.put("error", "no-active-window");
            return out;
        }
        CharSequence pkg = root.getPackageName();
        out.put("ok", true);
        out.put("packageName", pkg == null ? "" : pkg.toString());
        out.put("sensitive", sensitiveBlockReason() != null);
        int[] counter = {0};
        out.put("tree", nodeToJson(root, "0", 0, counter));
        out.put("nodeCount", counter[0]);
        out.put("truncated", counter[0] >= MAX_NODES);
        return out;
    }

    private JSONObject nodeToJson(AccessibilityNodeInfo node, String id, int depth, int[] counter)
            throws JSONException {
        counter[0]++;
        JSONObject o = new JSONObject();
        o.put("id", id);
        boolean password = node.isPassword();
        CharSequence text = node.getText();
        // نص حقل كلمة السر لا يغادر الخدمة أبداً.
        o.put("text", password ? "" : (text == null ? "" : text.toString()));
        CharSequence desc = node.getContentDescription();
        o.put("desc", desc == null ? "" : desc.toString());
        CharSequence cls = node.getClassName();
        o.put("className", cls == null ? "" : cls.toString());
        String viewId = node.getViewIdResourceName();
        o.put("viewId", viewId == null ? "" : viewId);
        Rect b = new Rect();
        node.getBoundsInScreen(b);
        JSONArray bounds = new JSONArray();
        bounds.put(b.left); bounds.put(b.top); bounds.put(b.right); bounds.put(b.bottom);
        o.put("bounds", bounds);
        o.put("clickable", node.isClickable());
        o.put("editable", node.isEditable());
        o.put("password", password);
        o.put("enabled", node.isEnabled());
        o.put("focused", node.isFocused());
        JSONArray children = new JSONArray();
        if (depth < MAX_DEPTH && counter[0] < MAX_NODES) {
            for (int i = 0; i < node.getChildCount(); i++) {
                if (counter[0] >= MAX_NODES) break;
                AccessibilityNodeInfo child = node.getChild(i);
                if (child != null) {
                    children.put(nodeToJson(child, id + "." + i, depth + 1, counter));
                }
            }
        }
        o.put("children", children);
        return o;
    }

    private AccessibilityNodeInfo resolveNode(String id) {
        AccessibilityNodeInfo root = getRootInActiveWindow();
        if (root == null || id == null) return null;
        String[] parts = id.split("\\.");
        if (parts.length == 0 || !"0".equals(parts[0])) return null;
        AccessibilityNodeInfo node = root;
        for (int i = 1; i < parts.length; i++) {
            int idx;
            try {
                idx = Integer.parseInt(parts[i]);
            } catch (NumberFormatException e) {
                return null;
            }
            if (idx < 0 || idx >= node.getChildCount()) return null;
            node = node.getChild(idx);
            if (node == null) return null;
        }
        return node;
    }

    // ------------------------------------------------------------------
    // أفعال التحكم (كلها ترفض الشاشات الحساسة عدا مخرج رجوع/الرئيسية)
    // ------------------------------------------------------------------

    private JSONObject result(boolean ok, String error) throws JSONException {
        JSONObject o = new JSONObject();
        o.put("ok", ok);
        if (error != null) o.put("error", error);
        return o;
    }

    public JSONObject clickAt(int x, int y) throws JSONException {
        String block = sensitiveBlockReason();
        if (block != null) return result(false, block);
        Path path = new Path();
        path.moveTo(x, y);
        GestureDescription gesture = new GestureDescription.Builder()
                .addStroke(new GestureDescription.StrokeDescription(path, 0, 80))
                .build();
        boolean dispatched = dispatchGesture(gesture, null, null);
        return result(dispatched, dispatched ? null : "gesture-rejected");
    }

    public JSONObject clickNode(String id) throws JSONException {
        String block = sensitiveBlockReason();
        if (block != null) return result(false, block);
        AccessibilityNodeInfo node = resolveNode(id);
        if (node == null) return result(false, "node-not-found");
        if (node.isPassword()) return result(false, "password-field");
        AccessibilityNodeInfo target = node;
        while (target != null && !target.isClickable()) {
            target = target.getParent();
        }
        if (target != null && target.performAction(AccessibilityNodeInfo.ACTION_CLICK)) {
            return result(true, null);
        }
        Rect b = new Rect();
        node.getBoundsInScreen(b);
        return clickAt(b.centerX(), b.centerY());
    }

    public JSONObject setText(String text) throws JSONException {
        String block = sensitiveBlockReason();
        if (block != null) return result(false, block);
        AccessibilityNodeInfo root = getRootInActiveWindow();
        if (root == null) return result(false, "no-active-window");
        AccessibilityNodeInfo target = root.findFocus(AccessibilityNodeInfo.FOCUS_INPUT);
        if (target == null || !target.isEditable()) {
            target = firstEditable(root, 0);
        }
        if (target == null) return result(false, "no-editable-field");
        if (target.isPassword()) return result(false, "password-field");
        Bundle args = new Bundle();
        args.putCharSequence(
                AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE,
                text == null ? "" : text);
        boolean ok = target.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, args);
        return result(ok, ok ? null : "set-text-rejected");
    }

    private AccessibilityNodeInfo firstEditable(AccessibilityNodeInfo node, int depth) {
        if (node == null || depth > MAX_DEPTH) return null;
        if (node.isEditable() && !node.isPassword()) return node;
        for (int i = 0; i < node.getChildCount(); i++) {
            AccessibilityNodeInfo found = firstEditable(node.getChild(i), depth + 1);
            if (found != null) return found;
        }
        return null;
    }

    public JSONObject scroll(String direction) throws JSONException {
        String block = sensitiveBlockReason();
        if (block != null) return result(false, block);
        AccessibilityNodeInfo root = getRootInActiveWindow();
        if (root == null) return result(false, "no-active-window");
        Rect b = new Rect();
        root.getBoundsInScreen(b);
        int cx = b.centerX();
        int y1 = b.top + (int) (b.height() * 0.75);
        int y2 = b.top + (int) (b.height() * 0.25);
        boolean down = !"up".equals(direction);
        Path path = new Path();
        path.moveTo(cx, down ? y1 : y2);
        path.lineTo(cx, down ? y2 : y1);
        GestureDescription gesture = new GestureDescription.Builder()
                .addStroke(new GestureDescription.StrokeDescription(path, 0, 300))
                .build();
        boolean dispatched = dispatchGesture(gesture, null, null);
        return result(dispatched, dispatched ? null : "gesture-rejected");
    }

    public JSONObject globalAction(String name) throws JSONException {
        int action;
        if ("back".equals(name)) action = GLOBAL_ACTION_BACK;
        else if ("home".equals(name)) action = GLOBAL_ACTION_HOME;
        else if ("recents".equals(name)) action = GLOBAL_ACTION_RECENTS;
        else if ("notifications".equals(name)) action = GLOBAL_ACTION_NOTIFICATIONS;
        else return result(false, "unknown-action");
        // رجوع/الرئيسية مخرج آمن مسموح حتى في الشاشات الحساسة؛
        // الباقي يخضع لرفض الحساسية.
        if (!"back".equals(name) && !"home".equals(name)) {
            String block = sensitiveBlockReason();
            if (block != null) return result(false, block);
        }
        boolean ok = performGlobalAction(action);
        return result(ok, ok ? null : "global-action-rejected");
    }
}
