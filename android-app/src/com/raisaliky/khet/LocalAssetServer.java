package com.raisaliky.khet;

import android.content.res.AssetManager;
import java.io.BufferedReader;
import java.io.BufferedOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.io.IOException;
import java.net.InetAddress;
import java.net.ServerSocket;
import java.net.Socket;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Read-only asset server bound to loopback; paths never access device storage. */
final class LocalAssetServer {
    private final AssetManager assets;
    private final ServerSocket socket;
    private final ExecutorService workers = Executors.newFixedThreadPool(4);
    private volatile boolean running;

    LocalAssetServer(AssetManager assets, int port) throws IOException {
        this.assets = assets;
        this.socket = new ServerSocket(port, 32, InetAddress.getByName("127.0.0.1"));
    }

    void start() {
        running = true;
        Thread thread = new Thread(new Runnable() {
            @Override public void run() {
                while (running) {
                    try {
                        final Socket client = socket.accept();
                        workers.execute(new Runnable() {
                            @Override public void run() { handle(client); }
                        });
                    } catch (IOException error) {
                        if (running) android.util.Log.e("Khet", "Local server error", error);
                    }
                }
            }
        }, "khet-http");
        thread.setDaemon(true);
        thread.start();
    }

    void close() {
        running = false;
        try { socket.close(); } catch (IOException ignored) { }
        workers.shutdownNow();
    }

    private void handle(Socket client) {
        try (Socket connection = client) {
            connection.setSoTimeout(5000);
            BufferedReader reader = new BufferedReader(new InputStreamReader(connection.getInputStream(), StandardCharsets.US_ASCII));
            OutputStream output = new BufferedOutputStream(connection.getOutputStream());
            String request = reader.readLine();
            if (request == null || request.length() > 4096) { response(output, 400, "Bad Request"); return; }
            String[] parts = request.split(" ");
            if (parts.length < 3 || !(parts[0].equals("GET") || parts[0].equals("HEAD"))) { response(output, 405, "Method Not Allowed"); return; }
            String line;
            int headerBytes = 0;
            while ((line = reader.readLine()) != null && !line.isEmpty()) {
                headerBytes += line.length();
                if (headerBytes > 16384) { response(output, 400, "Bad Request"); return; }
            }
            String rawPath = parts[1].split("\\?", 2)[0];
            String path = URLDecoder.decode(rawPath, "UTF-8");
            if (path.equals("/")) path = "/index.html";
            if (!path.matches("/[a-zA-Z0-9_./-]+") || path.contains("..") || path.contains("//")) { response(output, 404, "Not Found"); return; }
            try (InputStream input = assets.open("www" + path, AssetManager.ACCESS_STREAMING)) {
                String headers = "HTTP/1.1 200 OK\r\nContent-Type: " + contentType(path)
                    + "\r\nCache-Control: no-cache\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n";
                output.write(headers.getBytes(StandardCharsets.US_ASCII));
                if (parts[0].equals("GET")) {
                    byte[] buffer = new byte[32768];
                    int count;
                    while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
                }
                output.flush();
            } catch (IOException missing) { response(output, 404, "Not Found"); }
        } catch (IOException | IllegalArgumentException ignored) { }
    }

    private static void response(OutputStream output, int code, String message) throws IOException {
        output.write(("HTTP/1.1 " + code + " " + message + "\r\nContent-Length: 0\r\nConnection: close\r\n\r\n").getBytes(StandardCharsets.US_ASCII));
        output.flush();
    }
    private static String contentType(String path) {
        String name = path.toLowerCase(Locale.ROOT);
        if (name.endsWith(".html")) return "text/html; charset=utf-8";
        if (name.endsWith(".js")) return "text/javascript; charset=utf-8";
        if (name.endsWith(".css")) return "text/css; charset=utf-8";
        if (name.endsWith(".json")) return "application/json; charset=utf-8";
        if (name.endsWith(".png")) return "image/png";
        if (name.endsWith(".jpg") || name.endsWith(".jpeg")) return "image/jpeg";
        if (name.endsWith(".svg")) return "image/svg+xml";
        if (name.endsWith(".glb")) return "model/gltf-binary";
        if (name.endsWith(".py")) return "text/plain; charset=utf-8";
        return "application/octet-stream";
    }
}
