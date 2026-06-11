// ===== PictoChat client =====

const pad = document.getElementById("pad");
const ctx = pad.getContext("2d");
const log = document.getElementById("log");
const presence = document.getElementById("presence");
const nameInput = document.getElementById("name");

const INK = "#202020";
const PAPER = "#ffffff";

let penSize = 4;
let erasing = false;
const seen = new Set();

// --- canvas sizing: match internal resolution to displayed size for crisp pixels ---
function fitCanvas() {
  const rect = pad.getBoundingClientRect();
  const w = Math.max(1, Math.round(rect.width));
  const h = Math.max(1, Math.round(rect.height));
  if (pad.width === w && pad.height === h) return;
  pad.width = w;
  pad.height = h;
  clearPad();
}
function clearPad() {
  ctx.fillStyle = PAPER;
  ctx.fillRect(0, 0, pad.width, pad.height);
}

// --- drawing ---
let drawing = false;
let last = null;

function pos(e) {
  const r = pad.getBoundingClientRect();
  return {
    x: (e.clientX - r.left) * (pad.width / r.width),
    y: (e.clientY - r.top) * (pad.height / r.height),
  };
}

function stroke(a, b) {
  ctx.strokeStyle = erasing ? PAPER : INK;
  ctx.lineWidth = erasing ? penSize * 2.5 + 4 : penSize;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

pad.addEventListener("pointerdown", (e) => {
  pad.setPointerCapture(e.pointerId);
  drawing = true;
  last = pos(e);
  stroke(last, last); // dot on a single tap
});
pad.addEventListener("pointermove", (e) => {
  if (!drawing) return;
  const p = pos(e);
  stroke(last, p);
  last = p;
});
function endStroke() {
  drawing = false;
  last = null;
}
pad.addEventListener("pointerup", endStroke);
pad.addEventListener("pointercancel", endStroke);

// --- tools ---
document.querySelectorAll(".tool.pen").forEach((btn) => {
  btn.addEventListener("click", () => {
    erasing = false;
    penSize = Number(btn.dataset.size);
    document
      .querySelectorAll(".tool.pen")
      .forEach((b) => b.classList.toggle("is-active", b === btn));
    document.getElementById("eraser").classList.remove("is-active");
  });
});

const eraserBtn = document.getElementById("eraser");
eraserBtn.addEventListener("click", () => {
  erasing = !erasing;
  eraserBtn.classList.toggle("is-active", erasing);
  if (erasing)
    document.querySelectorAll(".tool.pen").forEach((b) => b.classList.remove("is-active"));
});

document.getElementById("clear").addEventListener("click", clearPad);

// --- name persistence ---
nameInput.value = localStorage.getItem("pictochat-name") || "";
nameInput.addEventListener("input", () =>
  localStorage.setItem("pictochat-name", nameInput.value)
);

// --- send ---
const sendBtn = document.getElementById("send");
async function send() {
  if (isBlank()) return;
  const image = pad.toDataURL("image/png");
  sendBtn.disabled = true;
  try {
    await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: nameInput.value, image }),
    });
    clearPad();
  } catch {
    /* connection will retry on next send */
  } finally {
    sendBtn.disabled = false;
  }
}
sendBtn.addEventListener("click", send);
document.addEventListener("keydown", (e) => {
  if (e.key === "Enter" && document.activeElement !== nameInput) {
    e.preventDefault();
    send();
  }
});

// don't send an untouched (all-white) canvas
function isBlank() {
  const { data } = ctx.getImageData(0, 0, pad.width, pad.height);
  for (let i = 0; i < data.length; i += 4) {
    if (data[i] < 250 || data[i + 1] < 250 || data[i + 2] < 250) return false;
  }
  return true;
}

// --- render log ---
function addMessage(m) {
  if (seen.has(m.id)) return;
  seen.add(m.id);
  const nearBottom = log.scrollHeight - log.scrollTop - log.clientHeight < 60;

  const row = document.createElement("div");
  row.className = "msg";
  const name = document.createElement("span");
  name.className = "msg-name";
  name.textContent = m.name;
  const bubble = document.createElement("div");
  bubble.className = "msg-bubble";
  const img = document.createElement("img");
  img.src = m.image;
  img.alt = `drawing from ${m.name}`;
  bubble.appendChild(img);
  row.append(name, bubble);
  log.appendChild(row);

  if (nearBottom) log.scrollTop = log.scrollHeight;
}

function renderEmpty() {
  if (log.children.length) return;
  const empty = document.createElement("div");
  empty.className = "pc-empty";
  empty.append("✎ no messages yet", document.createElement("br"), "draw something below!");
  log.appendChild(empty);
}

// --- load history ---
async function loadHistory() {
  try {
    const res = await fetch("/api/messages");
    const list = await res.json();
    list.forEach(addMessage);
  } catch {
    /* websocket will still deliver new ones */
  }
  renderEmpty();
  log.scrollTop = log.scrollHeight;
}

// --- websocket: live updates ---
function connect() {
  const proto = location.protocol === "https:" ? "wss" : "ws";
  const ws = new WebSocket(`${proto}://${location.host}`);
  ws.addEventListener("message", (e) => {
    const data = JSON.parse(e.data);
    if (data.type === "message") {
      log.querySelector(".pc-empty")?.remove();
      addMessage(data.message);
    } else if (data.type === "presence") {
      presence.textContent = `● ${data.count}`;
    }
  });
  // auto-reconnect if the server restarts
  ws.addEventListener("close", () => setTimeout(connect, 1500));
  ws.addEventListener("error", () => ws.close());
}

// --- boot ---
fitCanvas();
window.addEventListener("resize", fitCanvas);
loadHistory();
connect();
