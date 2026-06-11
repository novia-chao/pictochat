import express from "express";
import { WebSocketServer } from "ws";
import { createServer } from "node:http";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 3000;
const DATA_DIR = join(__dirname, "data");
const DATA_FILE = join(DATA_DIR, "messages.json");
const MAX_MESSAGES = 200; // keep the room from growing unbounded

// --- persistence -----------------------------------------------------------

async function loadMessages() {
  if (!existsSync(DATA_FILE)) return [];
  try {
    return JSON.parse(await readFile(DATA_FILE, "utf8"));
  } catch {
    return [];
  }
}

let messages = [];
let saveQueued = false;

async function persist() {
  // debounce writes so a burst of drawings doesn't hammer the disk
  if (saveQueued) return;
  saveQueued = true;
  setTimeout(async () => {
    saveQueued = false;
    await mkdir(DATA_DIR, { recursive: true });
    await writeFile(DATA_FILE, JSON.stringify(messages.slice(-MAX_MESSAGES)));
  }, 250);
}

// --- http + websocket -------------------------------------------------------

const app = express();
app.use(express.json({ limit: "2mb" })); // PNG data URLs can be chunky
app.use(express.static(join(__dirname, "public")));

app.get("/api/messages", (_req, res) => {
  res.json(messages.slice(-MAX_MESSAGES));
});

app.post("/api/messages", (req, res) => {
  const { name, image } = req.body ?? {};
  if (typeof image !== "string" || !image.startsWith("data:image/")) {
    return res.status(400).json({ error: "image must be a data URL" });
  }
  const message = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: (typeof name === "string" && name.trim().slice(0, 10)) || "Me",
    image,
    ts: Date.now(),
  };
  messages.push(message);
  if (messages.length > MAX_MESSAGES) messages = messages.slice(-MAX_MESSAGES);
  persist();
  broadcast({ type: "message", message });
  res.status(201).json(message);
});

const server = createServer(app);
const wss = new WebSocketServer({ server });

function broadcast(payload) {
  const data = JSON.stringify(payload);
  for (const client of wss.clients) {
    if (client.readyState === 1) client.send(data);
  }
}

function announcePresence() {
  broadcast({ type: "presence", count: wss.clients.size });
}

wss.on("connection", (ws) => {
  announcePresence();
  ws.on("close", announcePresence);
  ws.on("error", () => {});
});

messages = await loadMessages();
server.listen(PORT, () => {
  console.log(`PictoChat running → http://localhost:${PORT}`);
});
