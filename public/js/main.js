document.addEventListener('DOMContentLoaded', () => {
  const yearLabel = document.getElementById('year-label');
  if (yearLabel) {
    yearLabel.textContent = new Date().getFullYear();
  }

  initThemeEngine();
  initMobileMenu();
  initProjectsFilter();
  initContactForm();
  initScrollSpy();
  initGuidedAssistant();
});

/* ==========================================================================
   1. THEME ENGINE (DARK / LIGHT MODE)
   ========================================================================== */
function initThemeEngine() {
  const themeToggleBtn = document.getElementById('theme-toggle');
  const darkIcon = document.getElementById('theme-toggle-dark-icon');
  const lightIcon = document.getElementById('theme-toggle-light-icon');

  function updateIcons() {
    const isDark = document.documentElement.classList.contains('dark');
    if (lightIcon) lightIcon.classList.toggle('hidden', !isDark);
    if (darkIcon) darkIcon.classList.toggle('hidden', isDark);
  }

  updateIcons();

  if (themeToggleBtn) {
    themeToggleBtn.addEventListener('click', () => {
      const isDark = document.documentElement.classList.contains('dark');
      document.documentElement.classList.toggle('dark', !isDark);
      localStorage.setItem('theme', isDark ? 'light' : 'dark');
      updateIcons();
    });
  }
}

/* ==========================================================================
   2. MOBILE NAVIGATION TOGGLE
   ========================================================================== */
function initMobileMenu() {
  const menuToggle = document.getElementById('menu-toggle');
  const navbarMenu = document.getElementById('navbar-menu');
  if (!menuToggle || !navbarMenu) return;

  menuToggle.addEventListener('click', () => {
    const isHidden = navbarMenu.classList.toggle('hidden');
    menuToggle.setAttribute('aria-expanded', String(!isHidden));
  });

  navbarMenu.querySelectorAll('a').forEach(link => {
    link.addEventListener('click', () => {
      navbarMenu.classList.add('hidden');
      menuToggle.setAttribute('aria-expanded', 'false');
    });
  });
}

/* ==========================================================================
   3. PROJECTS STACK FILTER & ACCESSIBLE MODAL
   ========================================================================== */
function sanitizeSafeUrl(url) {
  if (!url || typeof url !== 'string') return '';
  try {
    const parsed = new URL(url.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.href;
    }
  } catch {
    return '';
  }
  return '';
}

function initProjectsFilter() {
  const cards = Array.from(document.querySelectorAll('.project-card'));
  const stackButtons = Array.from(document.querySelectorAll('.project-stack-btn'));
  const emptyState = document.getElementById('projects-empty-state');
  if (cards.length === 0 || stackButtons.length === 0) return;

  const activeClass = 'project-stack-btn px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer bg-slate-900 dark:bg-white text-white dark:text-slate-950 border-slate-900 dark:border-white';
  const inactiveClass = 'project-stack-btn px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800 hover:border-slate-400';

  stackButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      const selected = btn.getAttribute('data-project-stack') || 'All';

      stackButtons.forEach(b => {
        b.className = b === btn ? activeClass : inactiveClass;
      });

      let visibleCount = 0;
      cards.forEach(card => {
        const stack = card.getAttribute('data-stack') || '';
        const show = selected === 'All' || stack === selected;
        card.classList.toggle('hidden', !show);
        if (show) visibleCount += 1;
      });

      if (emptyState) {
        emptyState.classList.toggle('hidden', visibleCount > 0);
      }
    });
  });
}

window.openProjectModal = function(projectId) {
  const projects = window.PROJECTS_DATA || [];
  const project = projects.find(p => p.id === projectId);
  if (!project) return;

  const modal = document.getElementById('project-modal');
  const statusBadge = document.getElementById('modal-project-status');
  const cat = document.getElementById('modal-project-category');
  const title = document.getElementById('modal-project-title');
  const meta = document.getElementById('modal-project-meta');
  const desc = document.getElementById('modal-project-desc');
  const highlightsWrap = document.getElementById('modal-project-highlights-wrap');
  const highlightsList = document.getElementById('modal-project-highlights');
  const techContainer = document.getElementById('modal-project-tech');
  const githubLink = document.getElementById('modal-project-github');
  const liveLink = document.getElementById('modal-project-live');

  if (cat) cat.textContent = project.category || '';
  if (title) title.textContent = project.title || '';
  if (desc) desc.textContent = project.description || '';
  if (meta) meta.textContent = project.subtitle || '';

  if (statusBadge) {
    if (project.deploymentStatus === 'live' && project.live) {
      statusBadge.textContent = 'Live';
      statusBadge.classList.remove('hidden');
    } else {
      statusBadge.classList.add('hidden');
    }
  }

  if (highlightsWrap && highlightsList) {
    highlightsList.innerHTML = '';
    if (Array.isArray(project.highlights) && project.highlights.length > 0) {
      project.highlights.forEach(item => {
        const li = document.createElement('li');
        li.textContent = item;
        highlightsList.appendChild(li);
      });
      highlightsWrap.classList.remove('hidden');
    } else {
      highlightsWrap.classList.add('hidden');
    }
  }

  if (techContainer) {
    techContainer.innerHTML = '';
    if (Array.isArray(project.tech)) {
      project.tech.forEach(t => {
        const span = document.createElement('span');
        span.className = 'px-2.5 py-1 text-xs font-mono bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700 rounded-md';
        span.textContent = t;
        techContainer.appendChild(span);
      });
    }
  }

  const safeGithub = sanitizeSafeUrl(project.github);
  if (githubLink) {
    githubLink.href = safeGithub || '#';
    githubLink.classList.toggle('hidden', !safeGithub);
  }

  const safeLive = sanitizeSafeUrl(project.live);
  if (liveLink) {
    const showLive = project.deploymentStatus === 'live' && Boolean(safeLive);
    liveLink.href = showLive ? safeLive : '#';
    liveLink.classList.toggle('hidden', !showLive);
  }

  if (modal) {
    modal.classList.remove('hidden');
    document.body.style.overflow = 'hidden';
  }
};

window.closeProjectModal = function() {
  const modal = document.getElementById('project-modal');
  if (modal) {
    modal.classList.add('hidden');
    document.body.style.overflow = '';
  }
};

window.addEventListener('click', (e) => {
  const modal = document.getElementById('project-modal');
  if (modal && e.target === modal) {
    closeProjectModal();
  }
});

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') {
    closeProjectModal();
  }
});

/* ==========================================================================
   4. CONTACT FORM (/api/contact)
   ========================================================================== */
function initContactForm() {
  const form = document.getElementById('contact-form');
  const submitBtn = document.getElementById('submit-btn');
  const btnText = document.getElementById('btn-text');
  const btnIcon = document.getElementById('btn-icon');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const name = form.name.value.trim();
    const email = form.email.value.trim();
    const message = form.message.value.trim();

    if (!name || !email || !message) {
      showToast('Validation Error', 'Please fill out all fields.', 'error');
      return;
    }

    if (submitBtn) {
      submitBtn.disabled = true;
      submitBtn.classList.add('opacity-70', 'cursor-not-allowed');
    }
    if (btnText) btnText.textContent = 'Sending...';
    if (btnIcon) btnIcon.className = 'fas fa-spinner fa-spin text-xs';

    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, message })
      });
      const result = await response.json();

      if (response.ok && result.success) {
        showToast('Message Sent', result.message || 'Thanks for reaching out.', 'success');
        form.reset();
      } else {
        showToast('Error', result.error || 'Could not send message.', 'error');
      }
    } catch {
      showToast('Network Error', 'Unable to reach server right now. Please try email directly.', 'error');
    } finally {
      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.classList.remove('opacity-70', 'cursor-not-allowed');
      }
      if (btnText) btnText.textContent = 'Send Message';
      if (btnIcon) btnIcon.className = 'fas fa-paper-plane text-xs';
    }
  });
}

/* ==========================================================================
   5. TOAST NOTIFICATION CONTROLLER
   ========================================================================== */
let toastTimeout = null;

window.showToast = function(title, message, type = 'success') {
  const toast = document.getElementById('toast-notif');
  const tTitle = document.getElementById('toast-title');
  const tMsg = document.getElementById('toast-message');
  const tIcon = document.getElementById('toast-icon');
  const tIconBg = document.getElementById('toast-icon-bg');
  if (!toast) return;

  if (tTitle) tTitle.textContent = title;
  if (tMsg) tMsg.textContent = message;

  if (type === 'success') {
    if (tIconBg) tIconBg.className = 'w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center flex-shrink-0';
    if (tIcon) tIcon.className = 'fas fa-check-circle';
  } else {
    if (tIconBg) tIconBg.className = 'w-8 h-8 rounded-lg bg-red-500/15 text-red-600 dark:text-red-400 flex items-center justify-center flex-shrink-0';
    if (tIcon) tIcon.className = 'fas fa-exclamation-triangle';
  }

  toast.classList.remove('translate-y-24', 'opacity-0', 'pointer-events-none');
  if (toastTimeout) clearTimeout(toastTimeout);
  toastTimeout = setTimeout(hideToast, 5000);
};

window.hideToast = function() {
  const toast = document.getElementById('toast-notif');
  if (toast) {
    toast.classList.add('translate-y-24', 'opacity-0', 'pointer-events-none');
  }
};

/* ==========================================================================
   6. ACTIVE SECTION SCROLL SPY
   ========================================================================== */
function initScrollSpy() {
  const sections = document.querySelectorAll('section[id]');
  const navLinks = document.querySelectorAll('.nav-link');

  window.addEventListener('scroll', () => {
    let currentId = '';
    const scrollY = window.pageYOffset;

    sections.forEach(sec => {
      const secTop = sec.offsetTop - 120;
      const secHeight = sec.offsetHeight;
      if (scrollY >= secTop && scrollY < secTop + secHeight) {
        currentId = sec.getAttribute('id');
      }
    });

    navLinks.forEach(link => {
      const isMatch = link.getAttribute('href') === `#${currentId}`;
      link.classList.toggle('active', isMatch);
    });
  });
}

/* ==========================================================================
   7. GUIDED QUICK ASSISTANT (ZERO-API, LIMITED QUESTIONS)
   ========================================================================== */
function sanitizeAssistantLink(url) {
  if (!url || typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (trimmed.startsWith('#') || (trimmed.startsWith('/IMG/') && !trimmed.includes('..'))) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'mailto:') {
      return parsed.href;
    }
  } catch {
    return '';
  }
  return '';
}

function initGuidedAssistant() {
  const data = window.ASSISTANT_DATA;
  const panel = document.getElementById('assistant-panel');
  const toggleBtn = document.getElementById('assistant-toggle');
  const closeBtn = document.getElementById('assistant-close');
  const resetBtn = document.getElementById('assistant-reset');
  const showAllBtn = document.getElementById('assistant-show-all');
  const messagesEl = document.getElementById('assistant-messages');
  const optionsEl = document.getElementById('assistant-options');

  if (!data || !Array.isArray(data.questions) || !panel || !toggleBtn || !messagesEl || !optionsEl) {
    return;
  }

  const questionMap = new Map(data.questions.map(q => [q.id, q]));

  function scrollMessagesToBottom() {
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function appendUserBubble(text) {
    const row = document.createElement('div');
    row.className = 'flex justify-end';
    const bubble = document.createElement('div');
    bubble.className = 'max-w-[85%] rounded-2xl rounded-tr-sm px-3.5 py-2 bg-sky-600 text-white font-medium leading-relaxed';
    bubble.textContent = text;
    row.appendChild(bubble);
    messagesEl.appendChild(row);
    scrollMessagesToBottom();
  }

  function appendBotBubble({ answer, bullets = [], links = [] }) {
    const row = document.createElement('div');
    row.className = 'flex justify-start';
    const bubble = document.createElement('div');
    bubble.className = 'max-w-[92%] rounded-2xl rounded-tl-sm px-3.5 py-2.5 bg-slate-100 dark:bg-slate-800/90 text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-slate-700 space-y-2 leading-relaxed';

    const p = document.createElement('p');
    p.textContent = answer;
    bubble.appendChild(p);

    if (Array.isArray(bullets) && bullets.length > 0) {
      const ul = document.createElement('ul');
      ul.className = 'space-y-1 text-[11px] text-slate-600 dark:text-slate-300 list-disc list-inside';
      bullets.forEach(item => {
        const li = document.createElement('li');
        li.textContent = item;
        ul.appendChild(li);
      });
      bubble.appendChild(ul);
    }

    if (Array.isArray(links) && links.length > 0) {
      const linksRow = document.createElement('div');
      linksRow.className = 'flex flex-wrap gap-1.5 pt-1';
      links.forEach(lnk => {
        const safeUrl = sanitizeAssistantLink(lnk.url);
        if (!safeUrl) return;
        const a = document.createElement('a');
        a.href = safeUrl;
        a.className = 'inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] font-semibold bg-white dark:bg-slate-900 text-sky-700 dark:text-sky-400 border border-slate-200 dark:border-slate-700 hover:border-sky-500 transition-colors';
        a.textContent = lnk.label;
        if (lnk.external) {
          a.target = '_blank';
          a.rel = 'noopener noreferrer';
        } else if (safeUrl.startsWith('#')) {
          a.addEventListener('click', () => setOpen(false));
        }
        linksRow.appendChild(a);
      });
      if (linksRow.childElementCount > 0) {
        bubble.appendChild(linksRow);
      }
    }

    row.appendChild(bubble);
    messagesEl.appendChild(row);
    scrollMessagesToBottom();
  }

  function renderOptions(questionIds = null) {
    optionsEl.innerHTML = '';
    const list = Array.isArray(questionIds) && questionIds.length > 0
      ? questionIds.map(id => questionMap.get(id)).filter(Boolean)
      : data.questions;

    if (showAllBtn) {
      showAllBtn.classList.toggle('hidden', !questionIds);
    }

    list.forEach(q => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'w-full text-left px-3 py-2 rounded-lg text-[11px] font-medium bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-800 hover:border-sky-500 hover:text-sky-600 dark:hover:text-sky-400 transition-colors cursor-pointer';
      btn.textContent = q.label;
      btn.addEventListener('click', () => handleQuestionClick(q));
      optionsEl.appendChild(btn);
    });
  }

  function handleQuestionClick(q) {
    appendUserBubble(q.label);
    appendBotBubble({
      answer: q.answer,
      bullets: q.bullets,
      links: q.links
    });
    renderOptions(q.followUps);
  }

  function resetAssistant() {
    messagesEl.innerHTML = '';
    appendBotBubble({ answer: data.welcome });
    renderOptions(null);
  }

  function setOpen(isOpen) {
    panel.classList.toggle('hidden', !isOpen);
    toggleBtn.setAttribute('aria-expanded', String(isOpen));
  }

  toggleBtn.addEventListener('click', () => {
    const willOpen = panel.classList.contains('hidden');
    setOpen(willOpen);
  });

  if (closeBtn) {
    closeBtn.addEventListener('click', () => setOpen(false));
  }
  if (resetBtn) {
    resetBtn.addEventListener('click', resetAssistant);
  }
  if (showAllBtn) {
    showAllBtn.addEventListener('click', () => renderOptions(null));
  }

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !panel.classList.contains('hidden')) {
      setOpen(false);
    }
  });

  resetAssistant();
}
