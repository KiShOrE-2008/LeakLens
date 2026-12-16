"use strict";

const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || "127.0.0.1";
const PUBLIC_DIR = path.join(__dirname, "public");

// Every device that sends packets: 9 sensor nodes and 3 flow meters.
const DEVICES = [
  "N1", "N2", "N3", "N4", "N5", "N6", "N7", "N8", "N9",
  "MASTER", "SUB-A", "SUB-B"
];
const MAX_SESSIONS = 200;

// sessionId -> Map(device -> { key, keyId, lastSeq }). Kept in memory only.
const sessions = new Map();

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon"
};

// Stands in for installing the devices: gives each one its own random key. The dashboard
// page plays all the devices, so it receives the keys once, when it opens.
function provisionSession() {
  const sessionId = crypto.randomBytes(16).toString("hex");
  const registry = new Map();
  const devices = {};
  for (const device of DEVICES) {
    const key = crypto.randomBytes(32);
    const keyId = crypto.createHash("sha256").update(key).digest("hex").slice(0, 6);
    registry.set(device, { key, keyId, lastSeq: 0 });
    devices[device] = { key: key.toString("hex"), keyId };
  }
  sessions.set(sessionId, registry);
  if (sessions.size > MAX_SESSIONS) {
    sessions.delete(sessions.keys().next().value);
  }
  return { sessionId, devices };
}

function signatureMatches(key, message, signatureHex) {
  if (!/^[0-9a-f]{64}$/i.test(signatureHex)) return false;
  const expected = crypto.createHmac("sha256", key).update(message).digest();
  return crypto.timingSafeEqual(Buffer.from(signatureHex, "hex"), expected);
}

// Returns why a packet is refused, or "" if it is genuine and new.
function checkPacket(registry, sessionId, { device, seq, payload, signature }) {
  const record = registry.get(device);
  if (!record) return "Unknown device";
  if (!signature) return "Missing signature";
  if (!signatureMatches(record.key, `${sessionId}|${device}|${seq}|${payload}`, signature)) {
    return `Signature does not match ${device}'s key`;
  }
  if (seq <= record.lastSeq) return `Replayed packet, number ${seq} was already used`;
  record.lastSeq = seq;
  return "";
}

function sendJson(res, statusCode, data) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body)
  });
  res.end(body);
}

function readJsonBody(req, maxBytes = 16 * 1024) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > maxBytes) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const raw = Buffer.concat(chunks).toString("utf8");
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

function serveStatic(req, res, urlPath) {
  const cleanPath = urlPath === "/" ? "/index.html" : urlPath;
  const resolved = path.resolve(PUBLIC_DIR, `.${cleanPath}`);

  if (!resolved.startsWith(PUBLIC_DIR + path.sep) && resolved !== path.join(PUBLIC_DIR, "index.html")) {
    sendJson(res, 403, { error: "Forbidden" });
    return;
  }

  fs.readFile(resolved, (err, content) => {
    if (err) {
      if (err.code === "ENOENT") {
        sendJson(res, 404, { error: "Not found" });
      } else {
        sendJson(res, 500, { error: "Internal server error" });
      }
      return;
    }

    const ext = path.extname(resolved).toLowerCase();
    res.writeHead(200, {
      "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
      "Content-Length": content.length
    });
    res.end(content);
  });
}

const server = http.createServer(async (req, res) => {
  let reqUrl;
  try {
    reqUrl = new URL(req.url || "/", "http://localhost");
  } catch {
    sendJson(res, 400, { error: "Invalid URL" });
    return;
  }

  if (req.method === "GET" && reqUrl.pathname === "/api/health") {
    sendJson(res, 200, {
      ok: true,
      service: "LeakLens",
      city: "Chennai",
      zone: "T. Nagar DMA Zone 4",
      runtime: `node ${process.version}`,
      auth: "HMAC-SHA256, one key per device"
    });
    return;
  }

  if (req.method === "POST" && reqUrl.pathname === "/api/devices/provision") {
    res.setHeader("Cache-Control", "no-store");
    sendJson(res, 200, provisionSession());
    return;
  }

  if (req.method === "POST" && reqUrl.pathname === "/api/telemetry/verify") {
    try {
      const body = await readJsonBody(req);
      const packet = {
        device: body.device,
        seq: body.seq,
        payload: body.payload,
        signature: typeof body.signature === "string" ? body.signature : ""
      };
      if (
        typeof packet.device !== "string" ||
        typeof packet.payload !== "string" ||
        !packet.payload ||
        !Number.isSafeInteger(packet.seq) ||
        packet.seq < 1
      ) {
        sendJson(res, 400, { error: "A packet needs device, seq and payload" });
        return;
      }

      const registry = sessions.get(body.sessionId);
      if (!registry) {
        sendJson(res, 401, { error: "Unknown session" });
        return;
      }

      const reason = checkPacket(registry, body.sessionId, packet);
      sendJson(res, reason ? 403 : 200, {
        verified: !reason,
        rejected: Boolean(reason),
        reason,
        device: packet.device,
        checkedAt: new Date().toISOString()
      });
    } catch (err) {
      sendJson(res, 400, { error: err.message || "Bad request" });
    }
    return;
  }

  if (req.method === "GET" || req.method === "HEAD") {
    serveStatic(req, res, reqUrl.pathname);
    return;
  }

  sendJson(res, 405, { error: "Method not allowed" });
});

server.listen(PORT, HOST, () => {
  console.log(`LeakLens Node.js control room running at http://${HOST}:${PORT}`);
});
