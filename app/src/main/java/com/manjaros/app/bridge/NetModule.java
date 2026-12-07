package com.manjaros.app.bridge;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.net.wifi.WifiManager;

import com.manjaros.app.MainActivity;
import com.manjaros.app.util.Exec;
import com.manjaros.app.util.J;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.InetAddress;
import java.net.DatagramPacket;
import java.net.DatagramSocket;
import java.net.URL;
import java.nio.ByteBuffer;
import java.util.Locale;

/** تست‌های واقعی شبکه: پینگ، DNS، سرعت و وضعیت وای‌فای */
public class NetModule implements NativeBridge.Module {

    private final MainActivity activity;
    private final NativeBridge bridge;

    public NetModule(MainActivity activity, NativeBridge bridge) {
        this.activity = activity;
        this.bridge = bridge;
    }

    @Override
    public JSONObject handle(String method, JSONObject args) throws Exception {
        switch (method) {
            case "pingTest": return pingTest(J.s(args, "host", "8.8.8.8"));
            case "dnsTest": return dnsTest();
            case "speedTest": return speedTest(Math.max(1, J.i(args, "megaBytes", 4)));
            case "wifiInfo": return wifiInfo();
            default: throw new IllegalArgumentException(method);
        }
    }

    private JSONObject pingTest(String host) {
        JSONObject o = new JSONObject();
        try {
            String safeHost = host.replaceAll("[^a-zA-Z0-9.\\-]", "");
            Exec.Result r = Exec.sh("ping -c 4 -W 2 " + safeHost, 15000);
            JSONArray samples = new JSONArray();
            double avg = 0;
            int n = 0;
            double loss = 0;
            for (String line : r.stdout.split("\n")) {
                java.util.regex.Matcher m = java.util.regex.Pattern
                        .compile("time[=<>]\\s*([0-9.]+)\\s*ms").matcher(line);
                if (m.find()) {
                    double v = Double.parseDouble(m.group(1));
                    samples.put(Math.round(v));
                    avg += v;
                    n++;
                }
                java.util.regex.Matcher lm = java.util.regex.Pattern
                        .compile("([0-9]+)% packet loss").matcher(line);
                if (lm.find()) loss = Double.parseDouble(lm.group(1));
            }
            o.put("host", safeHost);
            o.put("samples", samples);
            o.put("avgMs", n > 0 ? Math.round(avg / n) : 0);
            o.put("lossPct", Math.round(loss));
            o.put("ok", r.code == 0 && n > 0);
            if (r.code != 0 && n == 0) o.put("message", "پینگ ناموفق بود — دسترسی ICMP ممکن است مسدود باشد");
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }

    private JSONObject dnsTest() {
        JSONObject o = new JSONObject();
        try {
            String[] servers = {"8.8.8.8", "1.1.1.1", "9.9.9.9", "4.2.2.4"};
            JSONArray results = new JSONArray();
            long best = Long.MAX_VALUE;
            for (String server : servers) {
                long ms = dnsQuery(server);
                JSONObject r = new JSONObject();
                r.put("server", server);
                r.put("ms", ms < 0 ? -1 : Math.round(ms));
                results.put(r);
                if (ms >= 0 && ms < best) best = ms;
            }
            o.put("results", results);
            o.put("bestMs", best == Long.MAX_VALUE ? -1 : Math.round(best));
            o.put("ok", best != Long.MAX_VALUE);
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }

    /** یک کوئری DNS واقعی (A record) به سرور مشخص — بدون وابستگی خارجی */
    private long dnsQuery(String serverIp) {
        DatagramSocket socket = null;
        try {
            String host = "time" + System.currentTimeMillis() + "-manjaros.example.org";
            /* نام تصادفی؛ اگر از cache پاسخ نیاید زمان واقعی اندازه‌گیری می‌شود.
               برای مقایسه نسبی سرورها از یک نام پرتکرار استفاده می‌کنیم */
            host = "cloudflare.com";

            short id = (short) (System.currentTimeMillis() & 0xFFFF);
            ByteBuffer buf = ByteBuffer.allocate(512);
            buf.putShort(id);            // id
            buf.putShort((short) 0x0100); // flags: recursion desired
            buf.putShort((short) 1);      // qdcount
            buf.putShort((short) 0); buf.putShort((short) 0); buf.putShort((short) 0);
            for (String part : host.split("\\.")) {
                buf.put((byte) part.length());
                buf.put(part.getBytes("ASCII"));
            }
            buf.put((byte) 0);
            buf.putShort((short) 1);      // type A
            buf.putShort((short) 1);      // class IN

            socket = new DatagramSocket();
            socket.setSoTimeout(2500);
            DatagramPacket req = new DatagramPacket(buf.array(), buf.position(),
                    InetAddress.getByName(serverIp), 53);
            long t0 = System.nanoTime();
            socket.send(req);
            byte[] resp = new byte[512];
            DatagramPacket packet = new DatagramPacket(resp, resp.length);
            socket.receive(packet);
            long t1 = System.nanoTime();
            return (t1 - t0) / 1_000_000L;
        } catch (Exception e) {
            return -1;
        } finally {
            if (socket != null) socket.close();
        }
    }

    private JSONObject speedTest(int megaBytes) {
        JSONObject o = new JSONObject();
        try {
            long bytes = megaBytes * 1024L * 1024L;
            URL url = new URL("https://speed.cloudflare.com/__down?bytes=" + bytes);
            HttpURLConnection conn = (HttpURLConnection) url.openConnection();
            conn.setConnectTimeout(8000);
            conn.setReadTimeout(30000);
            long t0 = System.nanoTime();
            int code = conn.getResponseCode();
            long total = 0;
            if (code == 200) {
                try (InputStream in = conn.getInputStream()) {
                    byte[] buf = new byte[65536];
                    int n;
                    while ((n = in.read(buf)) > 0) total += n;
                }
            }
            long ms = (System.nanoTime() - t0) / 1_000_000L;
            conn.disconnect();
            double mbps = ms > 0 && total > 0 ? (total * 8.0) / (ms / 1000.0) / 1_000_000.0 : 0;
            o.put("mbps", Math.round(mbps * 10) / 10.0);
            o.put("ms", ms);
            o.put("ok", total > 0);
            if (total == 0) o.put("message", "دانلود فایل تست ناموفق بود");
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }

    private JSONObject wifiInfo() {
        JSONObject o = new JSONObject();
        try {
            WifiManager wm = (WifiManager) activity.getApplicationContext().getSystemService(Context.WIFI_SERVICE);
            android.net.wifi.WifiInfo info = wm != null ? wm.getConnectionInfo() : null;
            if (info == null || info.getSSID() == null || info.getSSID().equals("<unknown ssid>")) {
                o.put("ok", false);
                o.put("message", "به وای‌فای متصل نیستید");
                o.put("netType", activeNetworkType());
                return o;
            }
            String ssid = info.getSSID().replaceAll("^\"|\"$", "");
            if (ssid.equals("<unknown ssid>")) ssid = "—";
            try {
                if (activity.checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION)
                        != android.content.pm.PackageManager.PERMISSION_GRANTED) {
                    ssid = "—"; /* اندروید ۹+ بدون دسترسی موقعیت، SSID نمی‌دهد */
                }
            } catch (Exception ignored) {}
            int rssi = info.getRssi();
            int bars = rssi >= -55 ? 4 : rssi >= -67 ? 3 : rssi >= -75 ? 2 : rssi >= -85 ? 1 : 0;
            o.put("ssid", ssid);
            o.put("rssi", rssi);
            o.put("bars", bars);
            o.put("linkSpeedMbps", info.getLinkSpeed());
            o.put("freqMHz", info.getFrequency());
            int ip = info.getIpAddress();
            o.put("ip", ip != 0 ? String.format(Locale.US, "%d.%d.%d.%d",
                    ip & 0xff, (ip >> 8) & 0xff, (ip >> 16) & 0xff, (ip >> 24) & 0xff) : "—");
            o.put("netType", activeNetworkType());
            o.put("ok", true);
        } catch (Exception e) {
            return J.err(e);
        }
        return o;
    }

    private String activeNetworkType() {
        try {
            ConnectivityManager cm =
                    (ConnectivityManager) activity.getSystemService(Context.CONNECTIVITY_SERVICE);
            NetworkCapabilities caps = cm != null
                    ? cm.getNetworkCapabilities(cm.getActiveNetwork()) : null;
            if (caps == null) return "قطع";
            if (caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)) return "Wi-Fi";
            if (caps.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR)) return "داده موبایل";
            if (caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)) return "اترنت";
        } catch (Exception ignored) {}
        return "—";
    }
}
