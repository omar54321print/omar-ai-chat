const messagesEl = document.getElementById("messages");
const form = document.getElementById("chatForm");
const promptEl = document.getElementById("prompt");
const sendButton = document.getElementById("sendButton");
const statusDot = document.getElementById("statusDot");
const statusText = document.getElementById("statusText");
const modelText = document.getElementById("modelText");

const MODEL = "qwen2.5-coder:0.5b";
let backendUrl = "";
let history = [];

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
}

function formatText(value) {
  const parts = value.split(/(```[\s\S]*?```)/g);
  return parts.map((part) => {
    if (part.startsWith("```")) {
      const code = part.replace(/^```[a-z]*\n?/i, "").replace(/```$/, "");
      return `<code>${escapeHtml(code)}</code>`;
    }
    return escapeHtml(part).replace(/\n/g, "<br>");
  }).join("");
}

function addMessage(role, text) {
  const article = document.createElement("article");
  article.className = `message ${role}`;
  article.innerHTML = `
    <div class="avatar">${role === "user" ? "أنت" : "AI"}</div>
    <div class="bubble">${formatText(text)}</div>
  `;
  messagesEl.appendChild(article);
  messagesEl.scrollTop = messagesEl.scrollHeight;
  return article.querySelector(".bubble");
}

async function loadBackend() {
  try {
    const response = await fetch(`./config.json?t=${Date.now()}`, { cache: "no-store" });
    if (!response.ok) throw new Error("config");
    const config = await response.json();
    backendUrl = (config.backend_url || "").replace(/\/$/, "");
    if (!backendUrl) throw new Error("empty backend");

    const health = await fetch(`${backendUrl}/api/tags`, { cache: "no-store" });
    if (!health.ok) throw new Error("offline");
    statusDot.className = "status-dot online";
    statusText.textContent = "متصل";
  } catch {
    statusDot.className = "status-dot offline";
    statusText.textContent = "غير متصل";
  }
}

async function sendMessage(text) {
  addMessage("user", text);
  history.push({ role: "user", content: text });
  const thinking = addMessage("assistant", "جارٍ التفكير...");
  sendButton.disabled = true;
  promptEl.disabled = true;

  try {
    if (!backendUrl) await loadBackend();
    if (!backendUrl) throw new Error("الخادم غير متصل");

    const response = await fetch(`${backendUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODEL,
        messages: history,
        stream: false,
        options: { num_ctx: 8192, temperature: 0.2 }
      })
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    const answer = data.message?.content || "لم أستطع إنشاء رد.";
    thinking.innerHTML = formatText(answer);
    history.push({ role: "assistant", content: answer });
  } catch (error) {
    thinking.textContent = `تعذر الاتصال: ${error.message}`;
    statusDot.className = "status-dot offline";
    statusText.textContent = "غير متصل";
  } finally {
    sendButton.disabled = false;
    promptEl.disabled = false;
    promptEl.focus();
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const text = promptEl.value.trim();
  if (!text || sendButton.disabled) return;
  promptEl.value = "";
  promptEl.style.height = "auto";
  sendMessage(text);
});

promptEl.addEventListener("input", () => {
  promptEl.style.height = "auto";
  promptEl.style.height = `${Math.min(promptEl.scrollHeight, 180)}px`;
});

document.getElementById("newChat").addEventListener("click", () => {
  history = [];
  messagesEl.innerHTML = "";
  addMessage("assistant", "محادثة جديدة. اكتب سؤالك.");
});

document.getElementById("clearChat").addEventListener("click", () => {
  history = [];
  messagesEl.innerHTML = "";
  addMessage("assistant", "تم مسح المحادثة.");
});

modelText.textContent = "Qwen2.5-Coder 0.5B";
loadBackend();
setInterval(loadBackend, 30000);
