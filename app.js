const logEl = document.getElementById("log");
const statusEl = document.getElementById("status");
const lineCountEl = document.getElementById("lineCount");
const rateEl = document.getElementById("rate");
const searchEl = document.getElementById("search");
const pauseBtn = document.getElementById("pause");
const clearBtn = document.getElementById("clear");
const autoEl = document.getElementById("autoscroll");

let lines = [];
let paused = false;
let events = 0;
let lastRate = Date.now();

function classify(line) {
  const x = line.toLowerCase();
  if (x.includes("error") || x.includes("fatal") || x.includes("assert")) return "error";
  if (x.includes("warning") || x.includes("warn")) return "warning";
  if (x.includes("action")) return "action";
  if (x.includes("info")) return "info";
  return "";
}

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, c => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
  }[c]));
}

function render() {
  const query = searchEl.value.trim().toLowerCase();
  const visible = query ? lines.filter(x => x.toLowerCase().includes(query)) : lines;

  logEl.innerHTML = visible.map(line => {
    let html = escapeHtml(line);
    if (query) {
      const safe = escapeHtml(query).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      html = html.replace(new RegExp(safe, "gi"), m => `<mark>${m}</mark>`);
    }
    return `<span class="line ${classify(line)}">${html}</span>`;
  }).join("\n");

  lineCountEl.textContent = `${lines.length.toLocaleString("fr-FR")} lignes`;
  if (autoEl.checked && !paused) logEl.scrollTop = logEl.scrollHeight;
}

function addLines(chunk) {
  const incoming = chunk.split(/\r?\n/);
  if (incoming.length && incoming[incoming.length - 1] === "") incoming.pop();
  lines.push(...incoming);
  // Évite que le navigateur finisse par manquer de mémoire.
  const MAX_LINES = 100000;
  if (lines.length > MAX_LINES) lines.splice(0, lines.length - MAX_LINES);
  events += incoming.length;
  render();
}

function connect() {
  const url = window.DEBUG_SERVER_URL || (
    location.protocol === "https:"
      ? "wss://" + location.host
      : "ws://" + location.host
  );

  const ws = new WebSocket(url);

  ws.onopen = () => {
    statusEl.textContent = "● Connecté";
    statusEl.className = "status online";
  };

  ws.onmessage = e => {
    if (!paused) addLines(String(e.data));
  };

  ws.onclose = () => {
    statusEl.textContent = "● Déconnecté — reconnexion…";
    statusEl.className = "status offline";
    setTimeout(connect, 2000);
  };

  ws.onerror = () => ws.close();
}

pauseBtn.onclick = () => {
  paused = !paused;
  pauseBtn.textContent = paused ? "Reprendre" : "Pause";
  pauseBtn.classList.toggle("active", paused);
};

clearBtn.onclick = () => {
  lines = [];
  render();
};

searchEl.oninput = render;

setInterval(() => {
  const now = Date.now();
  const seconds = Math.max((now - lastRate) / 1000, 0.001);
  rateEl.textContent = `${Math.round(events / seconds)}/s`;
  events = 0;
  lastRate = now;
}, 1000);

connect();
