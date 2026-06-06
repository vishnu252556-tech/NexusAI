/* ═══════════════════════════════════════════════════════════════════════
   NexusAI — Premium Frontend Logic
   Typing indicators, typewriter effect, markdown, and polished UX
   ═══════════════════════════════════════════════════════════════════════ */

// DOM Elements
const chatArea = document.getElementById('chatArea');
const messageInput = document.getElementById('messageInput');
const sendBtn = document.getElementById('sendBtn');
const charCounter = document.getElementById('charCounter');
const welcomeScreen = document.getElementById('welcomeScreen');
const themeToggle = document.getElementById('themeToggle');
const themeToggleMobile = document.getElementById('themeToggleMobile');
const hamburgerBtn = document.getElementById('hamburgerBtn');
const sidebar = document.getElementById('sidebar');
const sidebarOverlay = document.getElementById('sidebarOverlay');
const newChatBtn = document.getElementById('newChatBtn');
const toast = document.getElementById('toast');

// State
let conversationHistory = [];
let isLoading = false;

// Initialize
document.addEventListener('DOMContentLoaded', () => {
  initializeTheme();
  setupEventListeners();
  messageInput?.focus();
});

// ══════════════════════════  THEME  ════════════════════════════════════

function initializeTheme() {
  const savedTheme = localStorage.getItem('nexusai-theme') || 'dark';
  document.documentElement.setAttribute('data-theme', savedTheme);
  updateThemeIcons(savedTheme);
}

function updateThemeIcons(theme) {
  const icon = theme === 'dark' ? '☀️' : '🌙';
  if (themeToggle) themeToggle.textContent = icon;
  if (themeToggleMobile) themeToggleMobile.textContent = icon;
}

function toggleTheme() {
  const current = document.documentElement.getAttribute('data-theme') || 'dark';
  const next = current === 'light' ? 'dark' : 'light';
  document.documentElement.setAttribute('data-theme', next);
  localStorage.setItem('nexusai-theme', next);
  updateThemeIcons(next);
}

themeToggle?.addEventListener('click', toggleTheme);
themeToggleMobile?.addEventListener('click', toggleTheme);

// ══════════════════════════  MOBILE MENU  ══════════════════════════════

hamburgerBtn?.addEventListener('click', () => {
  sidebar?.classList.toggle('open');
  sidebarOverlay?.classList.toggle('open');
});

sidebarOverlay?.addEventListener('click', () => {
  sidebar?.classList.remove('open');
  sidebarOverlay?.classList.remove('open');
});

// ══════════════════════════  INPUT HANDLING  ═══════════════════════════

function setupEventListeners() {
  messageInput?.addEventListener('input', handleInput);
  messageInput?.addEventListener('keydown', handleKeyDown);
  sendBtn?.addEventListener('click', sendMessage);
  newChatBtn?.addEventListener('click', startNewChat);

  document.querySelectorAll('.suggestion-chip')?.forEach((chip) => {
    chip.addEventListener('click', () => {
      const prompt = chip.dataset.prompt;
      if (prompt && !isLoading) {
        messageInput.value = prompt;
        handleInput();
        messageInput.focus();
        // Auto-send after a brief moment
        setTimeout(() => sendMessage(), 200);
      }
    });
  });
}

function handleInput() {
  const length = messageInput.value.length;
  if (charCounter) charCounter.textContent = `${length} / 4000`;
  sendBtn.disabled = length === 0 || isLoading;

  // Auto-resize textarea
  messageInput.style.height = 'auto';
  messageInput.style.height = Math.min(messageInput.scrollHeight, 140) + 'px';
}

function handleKeyDown(e) {
  if (e.key === 'Enter' && !e.shiftKey && !isLoading && messageInput.value.trim()) {
    e.preventDefault();
    sendMessage();
  }
}

// ══════════════════════════  CHAT FUNCTIONS  ═══════════════════════════

async function sendMessage() {
  const message = messageInput.value.trim();
  if (!message || isLoading) return;

  isLoading = true;
  sendBtn.disabled = true;
  sendBtn.classList.add('loading');
  sendBtn.textContent = '';

  // Add user message to UI
  addMessage(message, 'user');

  // Clear input
  messageInput.value = '';
  messageInput.style.height = 'auto';
  charCounter.textContent = '0 / 4000';

  // Hide welcome screen
  if (welcomeScreen) welcomeScreen.classList.add('hidden');

  // Add to history
  conversationHistory.push({ role: 'user', content: message });

  // Show typing indicator
  showTypingIndicator();

  try {
    const response = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: message,
        history: conversationHistory.slice(0, -1)  // exclude current message
      })
    });

    // Remove typing indicator
    removeTypingIndicator();

    if (!response.ok) {
      const errData = await response.json().catch(() => ({}));
      throw new Error(errData.error || `Server error (${response.status})`);
    }

    const data = await response.json();
    const reply = data.reply || 'I couldn\'t generate a response. Please try again.';

    // Add AI message with typewriter effect
    await addMessageWithTypewriter(reply, 'ai');

    // Add to history
    conversationHistory.push({ role: 'assistant', content: reply });

  } catch (error) {
    removeTypingIndicator();
    console.error('Error:', error);
    addMessage('⚠️ ' + error.message, 'ai', true);
    showToast('Error: ' + error.message);
  } finally {
    isLoading = false;
    sendBtn.classList.remove('loading');
    sendBtn.textContent = '➤';
    sendBtn.disabled = false;
    messageInput.focus();
  }
}

// ══════════════════════════  TYPING INDICATOR  ════════════════════════

function showTypingIndicator() {
  const indicator = document.createElement('div');
  indicator.className = 'typing-indicator';
  indicator.id = 'typingIndicator';

  const avatar = document.createElement('div');
  avatar.className = 'msg-avatar ai-avatar';
  avatar.textContent = 'N';

  const bubble = document.createElement('div');
  bubble.className = 'typing-bubble';
  bubble.innerHTML = `
    <span class="typing-dot"></span>
    <span class="typing-dot"></span>
    <span class="typing-dot"></span>
  `;

  indicator.appendChild(avatar);
  indicator.appendChild(bubble);

  if (chatArea) {
    chatArea.appendChild(indicator);
    chatArea.scrollTop = chatArea.scrollHeight;
  }
}

function removeTypingIndicator() {
  const indicator = document.getElementById('typingIndicator');
  if (indicator) {
    indicator.style.opacity = '0';
    indicator.style.transform = 'translateY(4px)';
    indicator.style.transition = 'all 0.2s ease';
    setTimeout(() => indicator.remove(), 200);
  }
}

// ══════════════════════════  MESSAGE RENDERING  ═══════════════════════

function addMessage(text, role, isError = false) {
  const messageGroup = document.createElement('div');
  messageGroup.className = `message-group ${role}-group`;

  const avatar = document.createElement('div');
  avatar.className = `msg-avatar ${role === 'ai' ? 'ai-avatar' : 'user-avatar-icon'}`;
  avatar.textContent = role === 'ai' ? 'N' : 'U';

  const bubble = document.createElement('div');
  bubble.className = `msg-bubble ${role}-bubble${isError ? ' error-bubble' : ''}`;

  if (role === 'ai') {
    bubble.innerHTML = renderMarkdown(text);
  } else {
    bubble.innerHTML = escapeHtml(text).replace(/\n/g, '<br>');
  }

  // Add timestamp
  const timestamp = document.createElement('span');
  timestamp.className = 'msg-timestamp';
  timestamp.textContent = formatTime(new Date());
  bubble.appendChild(timestamp);

  messageGroup.appendChild(avatar);
  messageGroup.appendChild(bubble);

  if (chatArea) {
    chatArea.appendChild(messageGroup);
    chatArea.scrollTop = chatArea.scrollHeight;
  }

  // Setup copy buttons if AI message
  if (role === 'ai') {
    setupCopyButtons(bubble);
  }

  return messageGroup;
}

async function addMessageWithTypewriter(text, role) {
  const messageGroup = document.createElement('div');
  messageGroup.className = `message-group ${role}-group`;

  const avatar = document.createElement('div');
  avatar.className = 'msg-avatar ai-avatar';
  avatar.textContent = 'N';

  const bubble = document.createElement('div');
  bubble.className = 'msg-bubble ai-bubble';

  messageGroup.appendChild(avatar);
  messageGroup.appendChild(bubble);

  if (chatArea) {
    chatArea.appendChild(messageGroup);
  }

  // Typewriter effect
  const finalHTML = renderMarkdown(text);
  const chars = text.split('');
  let current = '';
  const cursor = '<span class="typewriter-cursor"></span>';

  const chunkSize = Math.max(1, Math.floor(chars.length / 80));  // Adaptive speed
  const delay = chars.length > 500 ? 8 : chars.length > 200 ? 15 : 20;

  for (let i = 0; i < chars.length; i += chunkSize) {
    current += chars.slice(i, i + chunkSize).join('');
    bubble.innerHTML = renderMarkdown(current) + cursor;
    chatArea.scrollTop = chatArea.scrollHeight;
    await sleep(delay);
  }

  // Final render without cursor, with timestamp
  bubble.innerHTML = finalHTML;

  const timestamp = document.createElement('span');
  timestamp.className = 'msg-timestamp';
  timestamp.textContent = formatTime(new Date());
  bubble.appendChild(timestamp);

  setupCopyButtons(bubble);
  chatArea.scrollTop = chatArea.scrollHeight;
}

// ══════════════════════════  MARKDOWN PARSER  ═════════════════════════

function renderMarkdown(text) {
  let html = escapeHtml(text);

  // Code blocks with language (```lang ... ```)
  html = html.replace(/```(\w*)\n([\s\S]*?)```/g, (match, lang, code) => {
    const language = lang || 'code';
    return `<div class="code-block-wrapper">
      <div class="code-block-header">
        <span class="code-lang">${language}</span>
        <button class="copy-btn" onclick="copyCode(this)">📋 Copy</button>
      </div>
      <pre><code>${code.trim()}</code></pre>
    </div>`;
  });

  // Code blocks without language
  html = html.replace(/```([\s\S]*?)```/g, (match, code) => {
    return `<div class="code-block-wrapper">
      <div class="code-block-header">
        <span class="code-lang">code</span>
        <button class="copy-btn" onclick="copyCode(this)">📋 Copy</button>
      </div>
      <pre><code>${code.trim()}</code></pre>
    </div>`;
  });

  // Inline code
  html = html.replace(/`([^`]+)`/g, '<code>$1</code>');

  // Bold
  html = html.replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>');

  // Italic
  html = html.replace(/\*(.*?)\*/g, '<em>$1</em>');

  // Headings
  html = html.replace(/^### (.*$)/gm, '<strong style="font-size:1.05em">$1</strong>');
  html = html.replace(/^## (.*$)/gm, '<strong style="font-size:1.1em">$1</strong>');
  html = html.replace(/^# (.*$)/gm, '<strong style="font-size:1.15em">$1</strong>');

  // Unordered lists
  html = html.replace(/^[\-\*] (.*$)/gm, '<li>$1</li>');
  html = html.replace(/(<li>.*<\/li>)/gs, '<ul>$1</ul>');
  // Fix nested <ul> tags
  html = html.replace(/<\/ul>\s*<ul>/g, '');

  // Ordered lists
  html = html.replace(/^\d+\. (.*$)/gm, '<li>$1</li>');

  // Links
  html = html.replace(/\[(.*?)\]\((.*?)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');

  // Horizontal rule
  html = html.replace(/^---$/gm, '<hr style="border:0;border-top:1px solid var(--border-color);margin:12px 0">');

  // Line breaks (but not inside code blocks)
  html = html.replace(/\n/g, '<br>');

  // Clean up extra <br> after block elements
  html = html.replace(/<\/div><br>/g, '</div>');
  html = html.replace(/<\/ul><br>/g, '</ul>');
  html = html.replace(/<\/li><br>/g, '</li>');

  return html;
}

function escapeHtml(text) {
  const map = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  };
  return text.replace(/[&<>"']/g, (m) => map[m]);
}

// ══════════════════════════  COPY CODE  ═══════════════════════════════

function copyCode(button) {
  const wrapper = button.closest('.code-block-wrapper');
  const code = wrapper?.querySelector('code');
  if (!code) return;

  navigator.clipboard.writeText(code.textContent).then(() => {
    button.classList.add('copied');
    button.textContent = '✅ Copied!';
    setTimeout(() => {
      button.classList.remove('copied');
      button.textContent = '📋 Copy';
    }, 2000);
  }).catch(() => {
    // Fallback for older browsers
    const range = document.createRange();
    range.selectNodeContents(code);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    document.execCommand('copy');
    sel.removeAllRanges();
    button.textContent = '✅ Copied!';
    setTimeout(() => { button.textContent = '📋 Copy'; }, 2000);
  });
}

// Make copyCode globally accessible
window.copyCode = copyCode;

function setupCopyButtons(container) {
  // Copy buttons are handled via inline onclick
}

// ══════════════════════════  NEW CHAT  ═════════════════════════════════

function startNewChat() {
  conversationHistory = [];
  if (chatArea) chatArea.innerHTML = '';
  if (welcomeScreen) welcomeScreen.classList.remove('hidden');
  messageInput.value = '';
  messageInput.style.height = 'auto';
  charCounter.textContent = '0 / 4000';
  sendBtn.disabled = true;
  messageInput.focus();
  showToast('✨ New chat started');

  // Close mobile sidebar
  sidebar?.classList.remove('open');
  sidebarOverlay?.classList.remove('open');
}

// ══════════════════════════  UTILITIES  ═══════════════════════════════

function formatTime(date) {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function showToast(message, duration = 3500) {
  if (toast) {
    toast.textContent = message;
    toast.classList.add('show');
    setTimeout(() => {
      toast.classList.remove('show');
    }, duration);
  }
}

// Prevent form submissions
document.addEventListener('submit', (e) => {
  if (e.target.closest('.input-bar')) {
    e.preventDefault();
  }
});
