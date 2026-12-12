package com.yejian.reader;

import android.content.SharedPreferences;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.EOFException;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.SocketTimeoutException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.Locale;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

final class AiClient {
    interface Reply { void send(String method, Object value); }
    private static final String KEY_ALIAS = "yejian-ai-key";
    private static final int MAX_ERROR_BYTES = 16 * 1024;
    private static final int MAX_ERROR_MESSAGE_LENGTH = 600;
    private static final int MAX_RESPONSE_SIZE = 4 * 1024 * 1024;
    private final SharedPreferences settings;
    private final Reply reply;
    private final ExecutorService network = Executors.newFixedThreadPool(2);
    private final ConcurrentHashMap<String, Request> requests = new ConcurrentHashMap<>();

    AiClient(SharedPreferences settings, Reply reply) {
        this.settings = settings;
        this.reply = reply;
    }

    String configuration() {
        JSONObject config = new JSONObject();
        try {
            config.put("endpoint", settings.getString("endpoint", ""));
            config.put("model", settings.getString("model", ""));
            config.put("hasKey", settings.contains("key"));
        } catch (Exception ignored) { }
        return config.toString();
    }

    private static URI endpoint(String value) {
        URI uri = URI.create(value.trim());
        if (!"https".equalsIgnoreCase(uri.getScheme()) || uri.getHost() == null ||
            uri.getRawUserInfo() != null || uri.getRawFragment() != null || uri.getRawQuery() != null) {
            throw new IllegalArgumentException();
        }
        String base = uri.toString().replaceAll("/+$", "");
        return URI.create(base.endsWith("/chat/completions") ? base : base + "/chat/completions");
    }

    synchronized String configure(String endpoint, String key, String model) {
        try { endpoint(endpoint); }
        catch (Exception invalid) { return "请填写 HTTPS 服务地址，例如 https://example.com/v1。"; }
        if (model.trim().isEmpty()) return "请填写模型名称。";
        if (!key.isEmpty() && !key.matches("[!-~]+")) return "请检查 API Key，移除空格或换行。";
        try {
            SharedPreferences.Editor editor = settings.edit().putString("endpoint", endpoint.trim())
                .putString("model", model.trim());
            if (!key.isEmpty()) {
                Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
                cipher.init(Cipher.ENCRYPT_MODE, secretKey());
                byte[] encrypted = cipher.doFinal(key.getBytes(StandardCharsets.UTF_8));
                editor.putString("iv", Base64.encodeToString(cipher.getIV(), Base64.NO_WRAP));
                editor.putString("key", Base64.encodeToString(encrypted, Base64.NO_WRAP));
            } else if (!endpoint.trim().equals(settings.getString("endpoint", ""))) {
                editor.remove("key").remove("iv");
            }
            return editor.commit() ? "" : "设置保存失败，请重试。";
        } catch (Exception e) { return "安卓凭据存储暂不可用，请重试。"; }
    }

    private static synchronized SecretKey secretKey() throws Exception {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        if (store.containsAlias(KEY_ALIAS)) return (SecretKey) store.getKey(KEY_ALIAS, null);
        KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        generator.init(new KeyGenParameterSpec.Builder(KEY_ALIAS,
            KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
        return generator.generateKey();
    }

    private String readKey() throws Exception {
        String encrypted = settings.getString("key", null);
        if (encrypted == null) return "";
        byte[] iv = Base64.decode(settings.getString("iv", ""), Base64.DEFAULT);
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.DECRYPT_MODE, secretKey(), new GCMParameterSpec(128, iv));
        return new String(cipher.doFinal(Base64.decode(encrypted, Base64.DEFAULT)), StandardCharsets.UTF_8);
    }

    void request(String id, String messages) {
        if (!id.matches("[a-zA-Z0-9-]{1,64}")) return;
        Request request = new Request(id);
        if (requests.putIfAbsent(id, request) == null) network.execute(() -> request.run(messages));
    }

    void cancel(String id) {
        Request request = requests.remove(id);
        if (request != null) request.stop();
    }

    void close() {
        for (String id : requests.keySet()) cancel(id);
        network.shutdownNow();
    }

    private static String httpError(HttpURLConnection connection, int status, String key) {
        String heading = "AI 服务返回 HTTP " + status + "。";
        String detail = errorDetail(connection, key);
        if (!detail.isEmpty()) return heading + " " + detail;

        switch (status) {
            case 400: return heading + "请核对模型名称和服务地址是否符合服务商要求。";
            case 401:
            case 403: return heading + "请检查 API Key 和模型访问权限。";
            case 404: return heading + "请检查服务地址和模型名称。";
            case 429: return heading + "请检查 API 额度或稍后重试。";
            default: return heading + "请稍后重试或检查服务设置。";
        }
    }

    private static String errorDetail(HttpURLConnection connection, String key) {
        try (InputStream input = connection.getErrorStream()) {
            if (input == null) return "";
            ByteArrayOutputStream body = new ByteArrayOutputStream();
            byte[] chunk = new byte[2048];
            int read;
            while ((read = input.read(chunk)) != -1) {
                if (body.size() + read > MAX_ERROR_BYTES) return "";
                body.write(chunk, 0, read);
            }
            return errorMessage(new JSONObject(body.toString("UTF-8")), key);
        } catch (IOException | org.json.JSONException ignored) {
            return "";
        }
    }

    private static String errorMessage(JSONObject response, String key) {
        Object error = response.opt("error");
        Object message = error instanceof JSONObject ? ((JSONObject) error).opt("message") : error;
        if (!(message instanceof String)) message = response.opt("message");
        if (!(message instanceof String)) return "";

        String detail = (String) message;
        if (!key.isEmpty()) detail = detail.replace(key, "[已隐藏]");
        detail = detail.replaceAll("[\\p{Cc}\\p{Cf}\\s]+", " ").trim();
        return detail.length() <= MAX_ERROR_MESSAGE_LENGTH ? detail :
            detail.substring(0, MAX_ERROR_MESSAGE_LENGTH) + "…";
    }

    private final class Request {
        private final String id;
        private volatile boolean cancelled;
        private volatile HttpURLConnection connection;

        Request(String id) { this.id = id; }

        void stop() {
            cancelled = true;
            HttpURLConnection current = connection;
            if (current != null && !network.isShutdown()) {
                new Thread(current::disconnect, "yejian-ai-cancel").start();
            }
        }

        void run(String messages) {
            JSONObject result = new JSONObject();
            try {
                result.put("id", id);
                if (cancelled) return;
                String endpoint;
                String model;
                String key;
                synchronized (AiClient.this) {
                    endpoint = settings.getString("endpoint", "");
                    model = settings.getString("model", "");
                    key = readKey();
                }
                if (endpoint.isEmpty() || model.isEmpty()) {
                    result.put("error", "请先配置 AI 服务地址和模型。");
                    return;
                }
                if (messages.length() > 1000000) throw new IllegalArgumentException();
                byte[] payload = new JSONObject().put("model", model).put("messages", new JSONArray(messages))
                    .put("stream", true).toString().getBytes(StandardCharsets.UTF_8);
                HttpURLConnection current = (HttpURLConnection) AiClient.endpoint(endpoint).toURL().openConnection();
                connection = current;
                if (cancelled) return;
                current.setInstanceFollowRedirects(false);
                current.setRequestMethod("POST");
                current.setConnectTimeout(15000);
                current.setReadTimeout(90000);
                current.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                current.setRequestProperty("Accept", "text/event-stream, application/json");
                if (!key.isEmpty()) current.setRequestProperty("Authorization", "Bearer " + key);
                current.setDoOutput(true);
                current.setFixedLengthStreamingMode(payload.length);
                try (java.io.OutputStream out = current.getOutputStream()) { out.write(payload); }
                int status = current.getResponseCode();
                if (status < 200 || status >= 300) {
                    result.put("error", httpError(current, status, key));
                    return;
                }
                try (InputStream input = current.getInputStream()) {
                    String type = current.getContentType();
                    if (type != null && type.split(";", 2)[0].trim().toLowerCase(Locale.ROOT).equals("text/event-stream")) {
                        readStream(input, key, result);
                    } else {
                        readCompletion(input, key, result);
                    }
                }
            } catch (Exception e) {
                String message = e instanceof org.json.JSONException ? "AI 服务没有返回可读的对话文本。" :
                    e instanceof EOFException || e instanceof SocketTimeoutException ? "AI 回复中断或超时，请重试。" :
                    e instanceof javax.net.ssl.SSLException ? "无法验证 AI 服务的 HTTPS 连接。" :
                    "AI 请求失败，请检查网络和服务设置后重试。";
                try { result.put("error", message); } catch (Exception ignored) { }
            } finally {
                if (connection != null) connection.disconnect();
                if (requests.remove(id, this) && !cancelled) reply.send("aiResult", result);
            }
        }

        private void readStream(InputStream input, String key, JSONObject result) throws IOException, org.json.JSONException {
            BufferedReader reader = new BufferedReader(new InputStreamReader(input, StandardCharsets.UTF_8));
            StringBuilder line = new StringBuilder();
            StringBuilder event = new StringBuilder();
            StringBuilder answer = new StringBuilder();
            boolean afterCr = false;
            boolean finished = false;
            int size = 0;
            int character;
            while (!cancelled && (character = reader.read()) != -1) {
                if (++size > MAX_RESPONSE_SIZE) throw new IOException("Response too large");
                if (size == 1 && character == '\uFEFF') continue;
                if (afterCr && character == '\n') {
                    afterCr = false;
                    continue;
                }
                afterCr = character == '\r';
                if (character != '\n' && !afterCr) {
                    line.append((char) character);
                    continue;
                }
                if (line.length() > 0) {
                    // Blank lines dispatch events. Comment lines are used as keep-alives.
                    if (line.indexOf("data:") == 0) {
                        int start = line.length() > 5 && line.charAt(5) == ' ' ? 6 : 5;
                        event.append(line, start, line.length()).append('\n');
                    }
                    line.setLength(0);
                    continue;
                }
                if (event.length() == 0) continue;
                String data = event.toString().trim();
                event.setLength(0);
                if (data.isEmpty()) continue;
                if ("[DONE]".equals(data)) {
                    finished = true;
                    break;
                }
                JSONObject chunk = new JSONObject(data);
                if (setResponseError(chunk, key, result)) return;
                JSONArray choices = chunk.optJSONArray("choices");
                JSONObject choice = choices == null ? null : choices.optJSONObject(0);
                if (choice == null) continue;
                if (!choice.isNull("finish_reason")) finished = true;
                JSONObject delta = choice.optJSONObject("delta");
                Object content = delta == null ? null : delta.opt("content");
                if (content instanceof String && !((String) content).isEmpty()) {
                    answer.append((String) content);
                    if (!cancelled) reply.send("aiResult", new JSONObject().put("id", id).put("delta", content));
                }
            }
            if (cancelled) return;
            if (!finished) throw new EOFException("Incomplete AI stream");
            setAnswer(result, answer.toString());
        }

        private void readCompletion(InputStream input, String key, JSONObject result) throws IOException, org.json.JSONException {
            byte[] chunk = new byte[8192];
            ByteArrayOutputStream body = new ByteArrayOutputStream();
            int read;
            while (!cancelled && (read = input.read(chunk)) != -1) {
                if (body.size() + read > MAX_RESPONSE_SIZE) throw new IOException("Response too large");
                body.write(chunk, 0, read);
            }
            if (cancelled) return;
            JSONObject response = new JSONObject(body.toString("UTF-8"));
            if (setResponseError(response, key, result)) return;
            Object content = response.getJSONArray("choices").getJSONObject(0).getJSONObject("message").opt("content");
            setAnswer(result, content instanceof String ? (String) content : "");
        }

        private boolean setResponseError(JSONObject response, String key, JSONObject result) throws org.json.JSONException {
            if (response.isNull("error")) return false;
            String detail = errorMessage(response, key);
            result.put("error", detail.isEmpty() ? "AI 服务返回错误，请重试。" : "AI 服务返回错误。 " + detail);
            return true;
        }

        private void setAnswer(JSONObject result, String content) throws org.json.JSONException {
            String answer = content.trim();
            if (answer.isEmpty()) throw new org.json.JSONException("Empty response");
            result.put("text", answer);
        }
    }
}
