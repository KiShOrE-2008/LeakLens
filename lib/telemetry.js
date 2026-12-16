"use strict";

// Device keys and packet checks. Used by server.js on a laptop and by api/ on Vercel.

const crypto = require("node:crypto");

// Every device that sends packets: 9 sensor nodes and 3 flow meters.
const DEVICES = [
  "N1", "N2", "N3", "N4", "N5", "N6", "N7", "N8", "N9",
  "MASTER", "SUB-A", "SUB-B"
];
const SESSION_HOURS = 24;
const SESSION_MS = SESSION_HOURS * 60 * 60 * 1000;
const MAX_TRACKED_SESSIONS = 10000;
const MAX_BODY_BYTES = 16 * 1024;

// Device keys are worked out from this secret, so any copy of the server can check any
// packet. On a laptop a new one is made at each start. Vercel runs several copies at
// once, so there it has to be set by hand.
const SECRET =
  process.env.DEVICE_KEY_SECRET || (process.env.VERCEL ? "" : crypto.randomBytes(32).toString("hex"));

// Optional shared memory for packet numbers. Vercel's Redis add-on sets these names.
const REDIS_URL = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const REDIS_TOKEN = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function hmac(key, message) {
  return crypto.createHmac("sha256", key).update(message).digest();
}

function matches(expected, hex) {
  if (typeof hex !== "string" || !/^[0-9a-f]{64}$/i.test(hex)) return false;
  return crypto.timingSafeEqual(expected, Buffer.from(hex, "hex"));
}

function requireSecret() {
  if (!SECRET) throw new HttpError(503, "DEVICE_KEY_SECRET is not set on the server");
}

function deviceKey(sessionId, device) {
  return hmac(SECRET, `device|${sessionId}|${device}`);
}

// A session id carries its start time and a signature, so it can be checked without
// storing it anywhere.
function isSessionValid(sessionId) {
  if (typeof sessionId !== "string" || sessionId.length > 200) return false;
  const [startedAt, random, signature, extra] = sessionId.split(".");
  if (extra !== undefined || !matches(hmac(SECRET, `session|${startedAt}.${random}`), signature)) return false;
  return Date.now() - Number(startedAt) < SESSION_MS;
}

// Stands in for installing the devices: gives each one its own key. The dashboard page
// plays all the devices, so it receives the keys once, when it opens.
function provisionSession() {
  requireSecret();
  const id = `${Date.now()}.${crypto.randomBytes(16).toString("hex")}`;
  const sessionId = `${id}.${hmac(SECRET, `session|${id}`).toString("hex")}`;
  const devices = {};
  for (const device of DEVICES) {
    const key = deviceKey(sessionId, device);
    const keyId = crypto.createHash("sha256").update(key).digest("hex").slice(0, 6);
    devices[device] = { key: key.toString("hex"), keyId };
  }
  return { sessionId, devices };
}

// sessionId -> Map(device -> last packet number), oldest session first.
const lastSeqs = new Map();

function acceptSeqInMemory(sessionId, device, seq) {
  let seqs = lastSeqs.get(sessionId);
  if (!seqs) {
    seqs = new Map();
    lastSeqs.set(sessionId, seqs);
    if (lastSeqs.size > MAX_TRACKED_SESSIONS) lastSeqs.delete(lastSeqs.keys().next().value);
  }
  if (seq <= (seqs.get(device) || 0)) return false;
  seqs.set(device, seq);
  return true;
}

// Compares and saves in one step, so two copies of a packet cannot both get through.
const ACCEPT_SEQ_SCRIPT = `
local last = tonumber(redis.call("GET", KEYS[1]) or "0")
if tonumber(ARGV[1]) <= last then return 0 end
redis.call("SET", KEYS[1], ARGV[1], "EX", ARGV[2])
return 1`;

async function acceptSeqInRedis(sessionId, device, seq) {
  let result;
  try {
    const res = await fetch(REDIS_URL, {
      method: "POST",
      headers: { Authorization: `Bearer ${REDIS_TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify([
        "EVAL", ACCEPT_SEQ_SCRIPT, "1",
        `leaklens:${sessionId}:${device}`, String(seq), String(SESSION_HOURS * 3600)
      ]),
      signal: AbortSignal.timeout(4000)
    });
    ({ result } = await res.json());
  } catch {
    result = undefined;
  }
  // Without an answer the packet cannot be called new, so it is not accepted.
  if (result !== 0 && result !== 1) throw new HttpError(503, "Packet number store is not available");
  return result === 1;
}

// True if this number is higher than any the device has used, and remembers it.
async function acceptSeq(sessionId, device, seq) {
  return REDIS_URL && REDIS_TOKEN
    ? acceptSeqInRedis(sessionId, device, seq)
    : acceptSeqInMemory(sessionId, device, seq);
}

// Returns why a packet is refused, or "" if it is genuine and new.
async function checkPacket(sessionId, { device, seq, payload, signature }) {
  if (!DEVICES.includes(device)) return "Unknown device";
  if (!signature) return "Missing signature";
  const expected = hmac(deviceKey(sessionId, device), `${sessionId}|${device}|${seq}|${payload}`);
  if (!matches(expected, signature)) return `Signature does not match ${device}'s key`;
  if (!(await acceptSeq(sessionId, device, seq))) return `Replayed packet, number ${seq} was already used`;
  return "";
}

function sendJson(res, statusCode, data) {
  const body = JSON.stringify(data);
  res.writeHead(statusCode, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store"
  });
  res.end(body);
}

async function readJsonBody(req) {
  let body;
  if ("body" in req) {
    // Vercel has already read it, and throws here if it is not valid JSON.
    try {
      body = req.body;
    } catch {
      throw new HttpError(400, "Invalid JSON");
    }
  } else {
    const chunks = [];
    let size = 0;
    for await (const chunk of req) {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) throw new HttpError(413, "Payload too large");
      chunks.push(chunk);
    }
    body = Buffer.concat(chunks).toString("utf8");
  }
  if (typeof body === "string") {
    try {
      body = JSON.parse(body || "{}");
    } catch {
      throw new HttpError(400, "Invalid JSON");
    }
  }
  if (!body || typeof body !== "object") throw new HttpError(400, "Invalid JSON");
  return body;
}

// Wraps a route so that it answers one method and reports errors as JSON.
function route(method, handler) {
  return async (req, res) => {
    if (req.method !== method) {
      res.setHeader("Allow", method);
      sendJson(res, 405, { error: "Method not allowed" });
      return;
    }
    try {
      await handler(req, res);
    } catch (err) {
      if (!(err instanceof HttpError)) console.error(err);
      sendJson(res, err.status || 500, { error: err.status ? err.message : "Internal server error" });
    }
  };
}

const health = route("GET", (req, res) => {
  sendJson(res, SECRET ? 200 : 503, {
    ok: Boolean(SECRET),
    service: "LeakLens",
    auth: "HMAC-SHA256, one key per device",
    deviceKeySecret: SECRET ? "ready" : "DEVICE_KEY_SECRET is not set",
    packetNumbers: REDIS_URL && REDIS_TOKEN ? "redis" : "memory"
  });
});

const provision = route("POST", (req, res) => {
  sendJson(res, 200, provisionSession());
});

const verify = route("POST", async (req, res) => {
  requireSecret();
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
    throw new HttpError(400, "A packet needs device, seq and payload");
  }
  if (!isSessionValid(body.sessionId)) throw new HttpError(401, "Unknown session");

  const reason = await checkPacket(body.sessionId, packet);
  sendJson(res, reason ? 403 : 200, {
    verified: !reason,
    rejected: Boolean(reason),
    reason,
    device: packet.device,
    checkedAt: new Date().toISOString()
  });
});

module.exports = { health, provision, verify, sendJson };
