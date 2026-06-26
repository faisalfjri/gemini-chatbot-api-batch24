document.addEventListener('DOMContentLoaded', () => {
  const chatForm = document.getElementById('chat-form');
  const userInput = document.getElementById('user-input');
  const chatBox = document.getElementById('chat-box');
  const themeToggle = document.getElementById('theme-toggle');
  const themeLabel = document.getElementById('theme-label');
  const newChatBtn = document.getElementById('new-chat');
  const chips = document.querySelectorAll('.chip');
  const hljsLight = document.getElementById('hljs-light');
  const hljsDark = document.getElementById('hljs-dark');

  const savedTheme = localStorage.getItem('theme');
  if (savedTheme === 'dark') {
    document.body.classList.add('dark-mode');
    themeLabel.textContent = 'Light Mode';
    hljsLight.disabled = true;
    hljsDark.disabled = false;
  }

  themeToggle.addEventListener('click', () => {
    document.body.classList.toggle('dark-mode');
    const isDark = document.body.classList.contains('dark-mode');
    themeLabel.textContent = isDark ? 'Light Mode' : 'Dark Mode';
    localStorage.setItem('theme', isDark ? 'dark' : 'light');
    hljsLight.disabled = isDark;
    hljsDark.disabled = !isDark;
  });

  let conversationHistory = [];

  const renderer = new marked.Renderer();

  renderer.link = ({ href, tokens }) => {
    const safeHref = DOMPurify.sanitize(href);
    return `<a href="${safeHref}" target="_blank" rel="noopener noreferrer">${marked.Parser.parseInline(tokens)}</a>`;
  };

  renderer.code = ({ text, lang }) => {
    const language = (lang || '').trim().split(/\s+/)[0]?.toLowerCase();
    let highlighted;
    try {
      highlighted = language && hljs.getLanguage(language)
        ? hljs.highlight(text, { language }).value
        : hljs.highlightAuto(text).value;
    } catch {
      highlighted = escapeHtml(text);
    }
    const label = language || 'code';
    return `<div class="code-block">
      <div class="code-block-header">
        <span class="code-block-lang">${label}</span>
        <button class="code-block-copy" type="button" aria-label="Copy code">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 01-2-2V4a2 2 0 012-2h9a2 2 0 012 2v1"/></svg>
          <span>Copy</span>
        </button>
      </div>
      <pre><code class="hljs language-${label}">${highlighted}</code></pre>
    </div>`;
  };

  renderer.checkbox = ({ checked }) => {
    return `<input type="checkbox" class="task-item" ${checked ? 'checked' : ''} disabled />`;
  };

  marked.setOptions({
    gfm: true,
    breaks: true,
    renderer
  });

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');
  }

  function mdToHtml(text) {
    const src = String(text == null ? '' : text).trim();
    const html = marked.parse(src);
    return DOMPurify.sanitize(html, {
      ADD_ATTR: ['target', 'rel']
    });
  }

  function activeCodeSettings(el) {
    el.querySelectorAll('.code-block-copy').forEach((btn) => {
      if (btn.dataset.bound) return;
      btn.dataset.bound = '1';
      btn.addEventListener('click', async () => {
        const code = btn.closest('.code-block').querySelector('code');
        try {
          await navigator.clipboard.writeText(code.textContent || '');
          btn.classList.add('copied');
          btn.querySelector('span').textContent = 'Copied!';
          setTimeout(() => {
            btn.classList.remove('copied');
            btn.querySelector('span').textContent = 'Copy';
          }, 2000);
        } catch {
          btn.querySelector('span').textContent = 'Failed';
        }
      });
    });
  }

  function appendMessage(role, text) {
    const wrapper = document.createElement('div');
    wrapper.className = `message ${role}`;

    const avatar = document.createElement('div');
    avatar.className = 'avatar';
    avatar.textContent = role === 'user' ? 'You' : 'C';

    const bubble = document.createElement('div');
    bubble.className = 'bubble';

    if (role === 'model' && text !== '__thinking__') {
      bubble.innerHTML = mdToHtml(text);
      activeCodeSettings(bubble);
    } else if (text === '__thinking__') {
      bubble.innerHTML = '<div class="typing"><span></span><span></span><span></span></div>';
    } else {
      bubble.textContent = text;
    }

    wrapper.appendChild(avatar);
    wrapper.appendChild(bubble);
    chatBox.appendChild(wrapper);
    requestAnimationFrame(() => {
      chatBox.scrollTop = chatBox.scrollHeight;
    });

    return bubble;
  }

  function clearChat() {
    chatBox.innerHTML = '';
    conversationHistory = [];
  }

  function setSending(loading) {
    userInput.disabled = loading;
    document.querySelector('.btn-send').disabled = loading;
  }

  newChatBtn.addEventListener('click', () => {
    clearChat();
    userInput.focus();
  });

  chips.forEach((chip) => {
    chip.addEventListener('click', () => {
      userInput.value = chip.dataset.prompt;
      chatForm.requestSubmit();
    });
  });

  chatForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const text = userInput.value.trim();
    if (!text) return;

    appendMessage('user', text);
    userInput.value = '';

    conversationHistory.push({ role: 'user', text });

    const thinkingBubble = appendMessage('model', '__thinking__');
    setSending(true);

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ conversation: conversationHistory })
      });

      if (!response.ok) throw new Error('Server responded with an error.');

      const data = await response.json();

      if (data?.result) {
        const clean = String(data.result).trim();
        thinkingBubble.innerHTML = mdToHtml(clean);
        activeCodeSettings(thinkingBubble);
        conversationHistory.push({ role: 'model', text: clean });
      } else {
        thinkingBubble.textContent = 'Maaf, tidak ada balasan.';
      }
    } catch (error) {
      console.error('Error during chat API call:', error);
      thinkingBubble.textContent = 'Gagal menghubungi server.';
    } finally {
      setSending(false);
      chatBox.scrollTop = chatBox.scrollHeight;
      userInput.focus();
    }
  });
});