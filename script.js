/**
 * NexusAI — Frontend Logic
 * ========================
 * Handles: chat state, API calls, markdown rendering,
 * dark/light mode, sidebar, chat history, animations.
 */

"use strict";

/* ── Lucide icon initialisation ─────────────────────────────────────── */
document.addEventListener("DOMContentLoaded", () => {
  if (window.lucide) lucide.createIcons();
  init();
});

/* ══════════════════════════  STATE  ═══════════════════════════════════ */

let conversations = [];   // [ { id, title, messages: [{role, content}] } ]
let activeId      = null; // current conversation id
let isLoading     = false;

/* ══════════════════════════  DOM REFS  ════════════════════════════════ */

const $ = id => document.getElementById(id);

const sidebar        = $("sidebar");
const sidebarOverlay = $("sidebarOverlay");
const chatList       = $("chatList");
const chatArea       = $("chatArea");
const welcomeScreen  = $("welcomeScreen");
const messageInput   = $("messageInput");
const sendBtn        = $("sendBtn");
const charCounter    = $("charCounter");
const newChatBtn     = $("newChatBtn");
const hamburgerBtn   = $("hamburgerBtn");
const themeToggle    = $("themeToggle");
const themeToggleMobile = $("themeToggleMobile");
const themeIcon      = $("themeIcon");
const themeIconMobile = $("themeIconMobile");
const searchInput    = $("searchInput");
const toast          = $("toast");

/* ══════════════════════════  INIT  ════════════════════════════════════ */

function init() {
  loadState();
  renderSidebar();
  bindEvents();
  applyTheme();
  adjustTextarea();

  // If we have an active conversation, show it
  if (activeId) renderChat(activeId);
  else showWelcome();
}

/* ══════════════════════════  EVENTS  ══════════════════════════════════ */

function bindEvents() {
  // Send on button click
  sendBtn.addEventListener("click", handleSend);

  // Send on Enter (Shift+Enter = newline)
  messageInput.addEventListener("keydown", e => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  });

  // Live textarea adjustment + button state
  messageInput.addEventListener("input", () => {
    adjustTextarea();
    updateSendBtn();
    updateCharCounter();
  });

  // New chat
  newChatBtn.addEventListener("click", startNewChat);

  // Sidebar toggle (mobile)
  hamburgerBtn.addEventListener("click", openSidebar);
  sidebarOverlay.addEventListener("click", closeSidebar);

  // Theme toggle
  themeToggle.addEventListener("click", toggleTheme);
  themeToggleMobile.addEventListener("click", toggleTheme);

  // Sidebar search filter
  searchInput.addEventListener("input", () => filterChats(searchInput.value));

  // Suggestion chips
  document.querySelectorAll(".suggestion-chip").forEach(chip => {
    chip.addEventListener("click", () => {
      const prompt = chip.dataset.prompt;
      if (prompt) {
        messageInput.value = prompt;
        adjustTextarea();
        updateSendBtn();
        handleSend();
      }
    });
  });
}

/* ══════════════════════════  CHAT LOGIC  ══════════════════════════════ */

/**
 * Called when the user hits Send.
 * Creates a new conversation if needed, appends messages, calls API.
 */
async function handleSend() {
  const text = messageInput.value.trim();
  if (!text || isLoading) return;

  // Clear input immediately
  messageInput.value = "";
  adjustTextarea();
  updateSendBtn();
  updateCharCounter();

  // Create new conversation on first message
  if (!activeId) {
    activeId = createConversation(text);
    renderSidebar();
  }

  const convo = getConvo(activeId);

  // Add user message to state
  convo.messages.push({ role: "user", content: text });

  // Hide welcome screen
  hideWelcome();

  // Render user bubble
  appendUserMessage(text);
  scrollToBottom();

  // Show typing indicator
  const typingEl = appendTypingIndicator();
  scrollToBottom();
  isLoading = true;
  updateSendBtn();

  try {
    // Build history for API (all messages except the one we just sent)
    const history = convo.messages.slice(0, -1).map(m => ({
      role:    m.role,
      content: m.content,
    }));

    const response = await fetch("/api/chat", {
      method:  "POST",
      headers: { "Content-Type": "application/json" },
      body:    JSON.stringify({ message: text, history }),
    });

    const data = await response.json();

    if (!response.ok || data.error) {
      throw new Error(data.error || "Server error");
    }

    // Remove typing indicator, add AI reply
    typingEl.remove();
    const reply = data.reply || "";
    convo.messages.push({ role: "assistant", content: reply });
    appendAIMessage(reply);

    // Update sidebar title after first reply
    if (convo.messages.length === 2) {
      convo.title = truncate(text, 38);
      renderSidebar();
    }

  } catch (err) {
    typingEl.remove();
    const errMsg = `⚠️ ${err.message || "Something went wrong. Please try again."}`;
    convo.messages.push({ role: "assistant", content: errMsg, error: true });
    appendAIMessage(errMsg, true);
    showToast("Failed to get response — check your API key.");
  } finally {
    isLoading = false;
    updateSendBtn();
    saveState();
    scrollToBottom();
  }
}

/* ══════════════════════  RENDER HELPERS  ══════════════════════════════ */

/** Fully re-render the chat area for a given conversation id */
function renderChat(id) {
  activeId = id;
  chatArea.innerHTML = "";
  hideWelcome();

  const convo = getConvo(id);
  if (!convo) { showWelcome(); return; }

  // Wrap in a centred container
  const inner = document.createElement("div");
  inner.className = "chat-messages-inner";
  chatArea.appendChild(inner);

  convo.messages.forEach(msg => {
    if (msg.role === "user") {
      inner.appendChild(buildUserBubble(msg.content));
    } else {
      inner.appendChild(buildAIBubble(msg.content, msg.error));
    }
  });

  scrollToBottom();
  renderSidebar();
}

/** Build + append a user message bubble to the live chat */
function appendUserMessage(text) {
  ensureChatInner();
  getChatInner().appendChild(buildUserBubble(text));
}

/** Build + append an AI message bubble to the live chat */
function appendAIMessage(text, isError = false) {
  ensureChatInner();
  getChatInner().appendChild(buildAIBubble(text, isError));
}

/** Append the animated typing indicator */
function appendTypingIndicator() {
  ensureChatInner();
  const group = document.createElement("div");
  group.className = "message-group ai-group";
  group.innerHTML = `
    <div class="msg-avatar ai-avatar">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
        <path d="M12 2L2 7l10 5 10-5-10-5z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
        <path d="M2 17l10 5 10-5" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
        <path d="M2 12l10 5 10-5" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
      </svg>
    </div>
    <div>
      <div class="typing-indicator">
        <div class="typing-dot"></div>
        <div class="typing-dot"></div>
        <div class="typing-dot"></div>
      </div>
    </div>
  `;
  getChatInner().appendChild(group);
  return group;
}

/** Build a user message group element */
function buildUserBubble(text) {
  const group = document.createElement("div");
  group.className = "message-group user-group";
  group.innerHTML = `
    <div class="msg-avatar user-avatar-icon">U</div>
    <div>
      <div class="msg-bubble">${escapeHTML(text)}</div>
      <div class="msg-time">${formatTime(new Date())}</div>
    </div>
  `;
  return group;
}

/** Build an AI message group element (supports markdown) */
function buildAIBubble(text, isError = false) {
  const group = document.createElement("div");
  group.className = "message-group ai-group";
  const bubbleClass = isError ? "msg-bubble error-bubble" : "msg-bubble";
  const renderedText = renderMarkdown(text);
  group.innerHTML = `
    <div class="msg-avatar ai-avatar">
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
        <path d="M12 2L2 7l10 5 10-5-10-5z" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
        <path d="M2 17l10 5 10-5" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
        <path d="M2 12l10 5 10-5" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>
      </svg>
    </div>
    <div>
      <div class="${bubbleClass}">${renderedText}</div>
      <div class="msg-time">${formatTime(new Date())}</div>
    </div>
  `;
  return group;
}

/** Ensure the chat inner container exists */
function ensureChatInner() {
  if (!getChatInner()) {
    const inner = document.createElement("div");
    inner.className = "chat-messages-inner";
    chatArea.appendChild(inner);
  }
}

/** Get the inner container */
function getChatInner() {
  return chatArea.querySelector(".chat-messages-inner");
}

/* ══════════════════════  SIDEBAR RENDERING  ═══════════════════════════ */

function renderSidebar(filter = "") {
  chatList.innerHTML = "";

  const filtered = conversations.filter(c =>
    c.title.toLowerCase().includes(filter.toLowerCase())
  );

  if (filtered.length === 0) {
    chatList.innerHTML = `<div class="chat-empty">No conversations yet.<br>Start a new chat!</div>`;
    return;
  }

  filtered.forEach(convo => {
    const li = document.createElement("li");
    li.className = `chat-list-item${convo.id === activeId ? " active" : ""}`;
    li.innerHTML = `
      <i data-lucide="message-square" width="15" height="15" class="chat-item-icon"></i>
      <span title="${escapeAttr(convo.title)}">${escapeHTML(convo.title)}</span>
      <button class="delete-btn" data-id="${convo.id}" title="Delete">
        <i data-lucide="trash-2" width="14" height="14"></i>
      </button>
    `;
    // Click conversation
    li.addEventListener("click", e => {
      if (!e.target.closest(".delete-btn")) {
        closeSidebar();
        renderChat(convo.id);
      }
    });
    chatList.appendChild(li);
  });

  // Re-create icons in newly inserted elements
  if (window.lucide) lucide.createIcons();

  // Delete buttons
  chatList.querySelectorAll(".delete-btn").forEach(btn => {
    btn.addEventListener("click", e => {
      e.stopPropagation();
      deleteConversation(btn.dataset.id);
    });
  });
}

function filterChats(query) {
  renderSidebar(query);
}

/* ══════════════════════  CONVERSATION CRUD  ═══════════════════════════ */

function createConversation(firstMessage) {
  const id = `chat_${Date.now()}`;
  conversations.unshift({ id, title: truncate(firstMessage, 38), messages: [] });
  return id;
}

function getConvo(id) {
  return conversations.find(c => c.id === id);
}

function deleteConversation(id) {
  conversations = conversations.filter(c => c.id !== id);
  if (activeId === id) {
    activeId = conversations.length > 0 ? conversations[0].id : null;
    if (activeId) renderChat(activeId);
    else { chatArea.innerHTML = ""; showWelcome(); }
  }
  renderSidebar();
  saveState();
  showToast("Conversation deleted");
}

function startNewChat() {
  activeId = null;
  chatArea.innerHTML = "";
  showWelcome();
  renderSidebar();
  closeSidebar();
  messageInput.focus();
}

/* ══════════════════════════  WELCOME  ═════════════════════════════════ */

function showWelcome()  { welcomeScreen.classList.remove("hidden"); }
function hideWelcome()  { welcomeScreen.classList.add("hidden"); }

/* ══════════════════════════  SIDEBAR  ═════════════════════════════════ */

function openSidebar() {
  sidebar.classList.add("open");
  sidebarOverlay.classList.add("active");
  document.body.style.overflow = "hidden";
}

function closeSidebar() {
  sidebar.classList.remove("open");
  sidebarOverlay.classList.remove("active");
  document.body.style.overflow = "";
}

/* ══════════════════════════  THEME  ═══════════════════════════════════ */

function applyTheme() {
  const theme = localStorage.getItem("nexus_theme") || "dark";
  document.documentElement.setAttribute("data-theme", theme);
  updateThemeIcons(theme);
}

function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme");
  const next = current === "dark" ? "light" : "dark";
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem("nexus_theme", next);
  updateThemeIcons(next);
}

function updateThemeIcons(theme) {
  const iconName = theme === "dark" ? "sun" : "moon";
  // Update both icons by replacing SVG via lucide
  [themeIcon, themeIconMobile].forEach(el => {
    if (!el) return;
    el.setAttribute("data-lucide", iconName);
  });
  if (window.lucide) lucide.createIcons();
}

/* ══════════════════════════  UTILITIES  ═══════════════════════════════ */

/** Auto-resize textarea */
function adjustTextarea() {
  messageInput.style.height = "auto";
  messageInput.style.height = Math.min(messageInput.scrollHeight, 180) + "px";
}

/** Enable/disable send button */
function updateSendBtn() {
  sendBtn.disabled = !messageInput.value.trim() || isLoading;
}

/** Update character counter */
function updateCharCounter() {
  const len = messageInput.value.length;
  charCounter.textContent = `${len} / 4000`;
  charCounter.style.color = len > 3500 ? "var(--accent)" : "var(--text-tertiary)";
}

/** Scroll chat to the bottom */
function scrollToBottom() {
  requestAnimationFrame(() => {
    chatArea.scrollTop = chatArea.scrollHeight;
  });
}

/** Render markdown safely */
function renderMarkdown(text) {
  if (typeof marked === "undefined") return escapeHTML(text);
  marked.setOptions({ breaks: true, gfm: true });
  return marked.parse(text);
}

/** Escape HTML to prevent XSS in user messages */
function escapeHTML(str) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

/** Escape for HTML attributes */
function escapeAttr(str) {
  return str.replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}

/** Truncate string */
function truncate(str, len) {
  return str.length > len ? str.slice(0, len) + "…" : str;
}

/** Format time as HH:MM AM/PM */
function formatTime(date) {
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

/** Show a toast notification */
let toastTimer;
function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 3000);
}

/* ══════════════════════  PERSISTENCE (localStorage)  ═════════════════ */

function saveState() {
  try {
    localStorage.setItem("nexus_conversations", JSON.stringify(conversations));
    localStorage.setItem("nexus_activeId", activeId || "");
  } catch (_) { /* quota exceeded — silently ignore */ }
}

function loadState() {
  try {
    const raw = localStorage.getItem("nexus_conversations");
    if (raw) conversations = JSON.parse(raw);
    activeId = localStorage.getItem("nexus_activeId") || null;
    // Validate activeId still exists
    if (activeId && !getConvo(activeId)) activeId = null;
  } catch (_) {
    conversations = [];
    activeId = null;
  }
}
