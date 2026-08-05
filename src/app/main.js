// ─── API ───
const API_BASE = '/api';
let authToken = localStorage.getItem('jobbtrackr_token') || null;
let currentUser = null;

let isApiAvailable = true;

async function apiRequest(method, path, body = null) {
  if (!isApiAvailable) throw new Error('API unavailable');
  const headers = { 'Content-Type': 'application/json' };
  if (authToken) headers['Authorization'] = `Bearer ${authToken}`;

  try {
    const res = await fetch(`${API_BASE}${path}`, {
      method,
      headers,
      body: body ? JSON.stringify(body) : null,
    });

    const text = await res.text();
    let data;
    try { data = JSON.parse(text); } catch { throw new Error('API svarade inte'); }
    if (!res.ok) throw new Error(data.error || 'Ett fel uppstod');
    return data;
  } catch (err) {
    if (err.message === 'Failed to fetch' || err.message === 'API svarade inte') {
      isApiAvailable = false;
    }
    throw err;
  }
}

function setToken(token) {
  authToken = token;
  if (token) localStorage.setItem('jobbtrackr_token', token);
  else localStorage.removeItem('jobbtrackr_token');
}

function isLoggedIn() {
  return authToken !== null;
}

function getCurrentUserEmail() {
  return currentUser ? currentUser.email : null;
}

async function registerUser(email, password) {
  if (password.length < 4) return { success: false, error: 'Lösenordet måste vara minst 4 tecken.' };
  // Check localStorage users for duplicates
  const localUsers = JSON.parse(localStorage.getItem('jobbtrackr_users') || '[]');
  if (localUsers.find(u => u.email === email)) return { success: false, error: 'E-postadressen finns redan.' };

  try {
    const data = await apiRequest('POST', '/register', { email, password });
    setToken(data.token);
    currentUser = data.user;
    return { success: true };
  } catch (err) {
    // Fallback: localStorage auth
    if (!isApiAvailable) {
      localUsers.push({ email, password: email + ':local' });
      localStorage.setItem('jobbtrackr_users', JSON.stringify(localUsers));
      setToken('local_' + email);
      currentUser = { email, id: 'local_' + Date.now() };
      return { success: true };
    }
    return { success: false, error: err.message };
  }
}

async function loginUser(email, password) {
  // Check localStorage users first as fallback
  const localUsers = JSON.parse(localStorage.getItem('jobbtrackr_users') || '[]');
  try {
    const data = await apiRequest('POST', '/login', { email, password });
    setToken(data.token);
    currentUser = data.user;
    return { success: true };
  } catch (err) {
    // Fallback: localStorage auth
    if (!isApiAvailable && localUsers.find(u => u.email === email)) {
      setToken('local_' + email);
      currentUser = { email, id: 'local_' + Date.now() };
      return { success: true };
    }
    return { success: false, error: err.message };
  }
}

async function logoutUser() {
  setToken(null);
  currentUser = null;
  jobs = [];
  window.location.hash = '#/login';
  renderAuthView();
}

async function verifySession() {
  if (!authToken) return false;
  try {
    const data = await apiRequest('GET', '/me');
    currentUser = data.user;
    return true;
  } catch {
    setToken(null);
    currentUser = null;
    return false;
  }
}

// ─── Jobs API ───
async function loadJobsFromAPI() {
  try {
    const data = await apiRequest('GET', '/jobs');
    jobs = data.map(j => ({
      id: String(j.id),
      title: j.title,
      company: j.company,
      location: j.location,
      status: j.status,
      dueDate: j.due_date || '',
      appliedDate: j.applied_date || '',
      notes: j.notes || '',
      tags: j.tags || [],
    }));
    return jobs;
  } catch {
    jobs = [];
    return jobs;
  }
}

async function saveJobsToAPI() {
  try {
    // Save all jobs by creating/updating each one
    for (const job of jobs) {
      const payload = {
        title: job.title,
        company: job.company,
        location: job.location,
        status: job.status,
        dueDate: job.dueDate,
        appliedDate: job.appliedDate,
        notes: job.notes || '',
        tags: job.tags,
      };
      if (job.id && !job.id.startsWith('new_')) {
        await apiRequest('PUT', `/jobs/${job.id}`, payload);
      } else {
        const data = await apiRequest('POST', '/jobs', payload);
        job.id = String(data.id);
      }
    }
    showSaveIndicator();
  } catch (e) {
    console.warn('Could not save to server:', e);
  }
}

async function deleteJobFromAPI(jobId) {
  try {
    await apiRequest('DELETE', `/jobs/${jobId}`);
  } catch (e) {
    console.warn('Could not delete job:', e);
  }
}

// ─── localStorage Key ───
const STORAGE_KEY = 'jobbtrackr_data';
const DEFAULT_JOBS = [
  { id: '1', title: 'Senior Frontend Developer', company: 'Spotify', location: 'Stockholm', status: 'saved', tags: ['⭐ Hög prioritet'], dueDate: '2025-04-15', appliedDate: '2025-03-15', notes: '' },
  { id: '2', title: 'UX Designer', company: 'Klarna', location: 'Stockholm', status: 'saved', tags: ['Internationell'], dueDate: '2025-04-20', appliedDate: '2025-03-14', notes: '' },
  { id: '3', title: 'Backend Engineer', company: 'Mojang', location: 'Stockholm', status: 'interest', tags: ['Visar intresse'], dueDate: '2025-04-10', appliedDate: '2025-03-13', notes: '' },
  { id: '4', title: 'Fullstack Developer', company: 'King', location: 'Stockholm', status: 'applied', tags: ['Väntar'], dueDate: '2025-04-08', appliedDate: '2025-03-10', notes: '' },
  { id: '5', title: 'Produktchef', company: 'IKEA', location: 'Älmhult', status: 'applied', tags: ['Drömjobb'], dueDate: '2025-04-12', appliedDate: '2025-03-08', notes: '' },
  { id: '6', title: 'Data Scientist', company: 'Klarna', location: 'Stockholm', status: 'interview-booked', tags: ['Förbered'], dueDate: '2025-03-25', appliedDate: '2025-03-12', notes: '' },
  { id: '7', title: 'Fullstack Developer', company: 'Spotify', location: 'Stockholm', status: 'interview-booked', tags: ['🔔 Imorgon 14:00'], dueDate: '2025-03-20', appliedDate: '2025-03-05', notes: '' },
  { id: '8', title: 'Frontend Developer', company: 'King', location: 'Stockholm', status: 'interview-done', tags: ['✅ Gick bra'], dueDate: '2025-03-15', appliedDate: '2025-03-03', notes: 'Kontakt med rekryterare via LinkedIn' },
  { id: '9', title: 'DevOps Engineer', company: 'Mojang', location: 'Stockholm', status: 'waiting', tags: ['🕐 Väntar på besked'], dueDate: '2025-03-28', appliedDate: '2025-03-01', notes: '' },
  { id: '10', title: 'Junior Developer', company: 'Klarna', location: 'Stockholm', status: 'offer', tags: ['🎉 Erbjudande!'], dueDate: '2025-03-30', appliedDate: '2025-02-20', notes: 'Löneförhandling pågår' },
  { id: '11', title: 'Marknadschef', company: 'IKEA', location: 'Älmhult', status: 'hired', tags: ['✨ Anställd!'], dueDate: '2025-03-01', appliedDate: '2025-01-15', notes: '' },
  { id: '12', title: 'Systemadministratör', company: 'Spotify', location: 'Stockholm', status: 'waiting', tags: ['🕐 Andra intervjun klar'], dueDate: '2025-04-05', appliedDate: '2025-03-18', notes: '' },
];

// ─── Persistence ───
let saveTimeout = null;

function loadJobs() {
  // Initial load from localStorage for backward compat
  try {
    const stored = localStorage.getItem('jobbtrackr_data_backup');
    if (stored) {
      const parsed = JSON.parse(stored);
      return parsed.map(j => ({ ...j, notes: j.notes || '' }));
    }
  } catch {}
  return JSON.parse(JSON.stringify(DEFAULT_JOBS));
}

function saveJobs() {
  // Always save to localStorage as primary storage
  try {
    localStorage.setItem('jobbtrackr_data_backup', JSON.stringify(jobs));
  } catch {}
  // Also try API if available
  if (isApiAvailable) saveJobsToAPI();
}

function saveJobsDebounced() {
  if (saveTimeout) clearTimeout(saveTimeout);
  saveTimeout = setTimeout(saveJobs, 200);
}

function showSaveIndicator() {
  const existing = document.getElementById('saveIndicator');
  if (existing) existing.remove();

  const indicator = document.createElement('div');
  indicator.id = 'saveIndicator';
  indicator.className = 'save-indicator';
  indicator.textContent = '✅ Sparad';
  document.body.appendChild(indicator);

  requestAnimationFrame(() => indicator.classList.add('visible'));

  setTimeout(() => {
    indicator.classList.remove('visible');
    setTimeout(() => indicator.remove(), 400);
  }, 1500);
}

function exportData() {
  const dataStr = JSON.stringify(jobs, null, 2);
  const blob = new Blob([dataStr], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `jobbtrackr_data_${new Date().toISOString().split('T')[0]}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function importData(file) {
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const data = JSON.parse(e.target.result);
      if (Array.isArray(data) && data.length > 0 && data[0].title) {
        jobs = data.map(j => ({ ...j, notes: j.notes || '' }));
        saveJobs();
        renderView(currentView);
        showSaveIndicator();
      } else {
        alert('Ogiltigt JSON-format. Välj en giltig Jobbtrackr-exportfil.');
      }
    } catch (err) {
      alert('Kunde inte läsa filen. Kontrollera att det är en giltig JSON-fil.');
    }
  };
  reader.readAsText(file);
}

// ─── Statuses ───
const STATUSES = [
  { id: 'saved', label: 'Sparad', color: '#6e6a86' },
  { id: 'interest', label: 'Intresse', color: '#7c6af7' },
  { id: 'applied', label: 'Ansökt', color: '#f6c177' },
  { id: 'interview-booked', label: 'Intervju bokad', color: '#febc2e' },
  { id: 'interview-done', label: 'Intervju klar', color: '#28c840' },
  { id: 'waiting', label: 'Väntar på svar', color: '#7c6af7' },
  { id: 'offer', label: 'Erbjudande', color: '#28c840' },
  { id: 'hired', label: 'Anställd', color: '#28c840' },
];

let jobs = loadJobs();
let currentView = 'board';
let dragItem = null;

// ─── Helpers ───
function getDaysUntil(dateStr) {
  if (!dateStr) return null;
  const today = new Date();
  today.setHours(0,0,0,0);
  const due = new Date(dateStr);
  due.setHours(0,0,0,0);
  return Math.ceil((due - today) / (1000 * 60 * 60 * 24));
}

function getDueDateLabel(dateStr) {
  const days = getDaysUntil(dateStr);
  if (days === null) return '';
  if (days < 0) return `⏰ Förfallen för ${Math.abs(days)} dag sedan`;
  if (days === 0) return '🔴 Förfaller idag!';
  if (days === 1) return '🟡 Förfaller imorgon';
  if (days <= 3) return `🟡 ${days} dagar kvar`;
  if (days <= 7) return `${days} dagar kvar`;
  return dateStr;
}

function getDueDateClass(dateStr) {
  const days = getDaysUntil(dateStr);
  if (days === null) return '';
  if (days < 0) return 'due-overdue';
  if (days === 0) return 'due-today';
  if (days <= 3) return 'due-soon';
  return '';
}

function updateTagsForStatus(job, newStatus) {
  const statusObj = STATUSES.find(s => s.id === newStatus);
  if (!statusObj) return;
  job.status = newStatus;
  if (newStatus === 'hired') job.tags = ['✨ Anställd!'];
  else if (newStatus === 'offer') job.tags = ['🎉 Erbjudande!'];
  else if (newStatus === 'interview-booked') job.tags = ['📅 Bokad'];
  else if (newStatus === 'interview-done') job.tags = ['✅ Intervju klar'];
  else if (newStatus === 'waiting') job.tags = ['🕐 Väntar på besked'];
  else if (newStatus === 'saved') job.tags = ['💾 Sparad'];
  else job.tags = [statusObj.label];
}

// ─── Notification System ───
const NOTIF_KEY = 'jobbtrackr_notifications';
const NOTIF_CHECKED_KEY = 'jobbtrackr_notif_checked';

let notifications = [];
let notificationPanelOpen = false;

function loadNotifications() {
  try {
    const data = localStorage.getItem(NOTIF_KEY);
    return data ? JSON.parse(data) : [];
  } catch { return []; }
}

function saveNotifications() {
  try {
    localStorage.setItem(NOTIF_KEY, JSON.stringify(notifications));
  } catch (e) { console.warn('Could not save notifications'); }
}

function getLastCheckedDate() {
  try {
    return localStorage.getItem(NOTIF_CHECKED_KEY) || null;
  } catch { return null; }
}

function setLastCheckedDate(date) {
  try {
    localStorage.setItem(NOTIF_CHECKED_KEY, date || new Date().toISOString());
  } catch {}
}

function addNotification(type, title, message, jobId) {
  // Avoid duplicate notifications of the same type for the same job
  const exists = notifications.find(n => n.type === type && n.jobId === jobId);
  if (exists) return;

  const notif = {
    id: 'n' + Date.now() + Math.random().toString(36).slice(2, 6),
    type,
    title,
    message,
    jobId: jobId || null,
    createdAt: new Date().toISOString(),
    read: false,
  };
  notifications.unshift(notif);
  saveNotifications();
  updateNotificationBadge();
  return notif;
}

function generateNotifications() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayStr = today.toISOString().split('T')[0];
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowStr = tomorrow.toISOString().split('T')[0];

  notifications = loadNotifications();

  jobs.forEach(job => {
    // 1. Interview booked: reminder day before and same day
    if (job.status === 'interview-booked' && job.dueDate) {
      if (job.dueDate === todayStr) {
        addNotification('interview_today', '🔔 Intervju idag!', `${job.title} på ${job.company} — ${job.location}`, job.id);
      } else if (job.dueDate === tomorrowStr) {
        addNotification('interview_tomorrow', '⏰ Intervju imorgon', `${job.title} på ${job.company} — ${job.location}`, job.id);
      }
    }

    // 2. Waiting for response for 7+ days
    if (job.status === 'waiting' && job.appliedDate) {
      const applied = new Date(job.appliedDate);
      const daysSince = Math.floor((today - applied) / (1000 * 60 * 60 * 24));
      if (daysSince >= 7) {
        addNotification('followup', '🕐 Dags för uppföljning', `${job.title} på ${job.company} — har varit i "${STATUSES.find(s => s.id === 'waiting')?.label}" i ${daysSince} dagar`, job.id);
      }
    }

    // 3. Overdue due date
    if (job.dueDate) {
      const due = new Date(job.dueDate);
      const daysOverdue = Math.floor((today - due) / (1000 * 60 * 60 * 24));
      if (daysOverdue > 0 && job.status !== 'hired' && job.status !== 'offer') {
        addNotification('overdue', '⏰ Förfallodatum passerat', `${job.title} på ${job.company} — förfallen för ${daysOverdue} dag sedan`, job.id);
      }
    }

    // 4. Offer received - congratulations
    if (job.status === 'offer') {
      addNotification('offer', '🎉 Erbjudande mottaget!', `${job.title} på ${job.company} — grattis!`, job.id);
    }
  });

  updateNotificationBadge();
}

function requestBrowserNotificationPermission() {
  if ('Notification' in window && Notification.permission === 'default') {
    Notification.requestPermission();
  }
}

function sendBrowserNotification(title, body) {
  if ('Notification' in window && Notification.permission === 'granted') {
    try {
      new Notification(title, { body, icon: '/favicon.ico' });
    } catch {}
  }
}

function getUnreadCount() {
  return notifications.filter(n => !n.read).length;
}

function updateNotificationBadge() {
  const badge = document.getElementById('notificationBadge');
  if (!badge) return;
  const count = getUnreadCount();
  badge.textContent = count > 99 ? '99+' : count;
  badge.classList.toggle('has-count', count > 0);
}

function markAllNotificationsRead() {
  notifications.forEach(n => { n.read = true; });
  saveNotifications();
  updateNotificationBadge();
  renderNotificationPanel();
}

function markNotificationRead(id) {
  const notif = notifications.find(n => n.id === id);
  if (notif) {
    notif.read = true;
    saveNotifications();
    updateNotificationBadge();
    renderNotificationPanel();
  }
}

function renderNotificationPanel() {
  const list = document.getElementById('notifList');
  if (!list) return;

  if (notifications.length === 0) {
    list.innerHTML = `
      <div class="notif-empty">
        <div class="notif-empty-icon">🔔</div>
        <div>Inga notiser</div>
        <div style="font-size:0.78rem;color:var(--text-dim);">Du får notiser om intervjuer, uppföljningar och förfallodatum</div>
      </div>
    `;
    return;
  }

  list.innerHTML = notifications.map(n => {
    const created = new Date(n.createdAt);
    const dateStr = created.toLocaleDateString('sv-SE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
    return `
      <div class="notif-item ${n.read ? '' : 'unread'}" data-notif-id="${n.id}">
        <div class="notif-item-icon">${n.title.split(' ')[0]}</div>
        <div class="notif-item-content">
          <div class="notif-item-title">${n.title}</div>
          <div class="notif-item-message">${n.message}</div>
          <div class="notif-item-date">${dateStr}</div>
        </div>
      </div>
    `;
  }).join('');

  // Click to mark as read
  list.querySelectorAll('.notif-item').forEach(item => {
    item.addEventListener('click', () => {
      const id = item.dataset.notifId;
      if (id) {
        markNotificationRead(id);
        // Navigate to the job if it has a jobId
        const notif = notifications.find(n => n.id === id);
        if (notif && notif.jobId) {
          const job = jobs.find(j => j.id === notif.jobId);
          if (job) {
            closeNotificationPanel();
            // Open the job modal
            setTimeout(() => openJobModal(job.id), 300);
          }
        }
      }
    });
  });
}

function openNotificationPanel() {
  const panel = document.getElementById('notifPanel');
  const overlay = document.getElementById('notifOverlay');
  if (panel) {
    panel.classList.add('open');
    overlay.classList.add('open');
    notificationPanelOpen = true;
    renderNotificationPanel();
  }
}

function closeNotificationPanel() {
  const panel = document.getElementById('notifPanel');
  const overlay = document.getElementById('notifOverlay');
  if (panel) {
    panel.classList.remove('open');
    overlay.classList.remove('open');
    notificationPanelOpen = false;
  }
}

function toggleNotificationPanel() {
  if (notificationPanelOpen) {
    closeNotificationPanel();
  } else {
    openNotificationPanel();
  }
}

// ─── Auth View ───
function renderAuthView() {
  const appRoot = document.getElementById('app-root');
  const sidebar = document.getElementById('sidebar');
  const main = document.querySelector('.app-main');

  // Hide sidebar and main content
  sidebar.style.display = 'none';
  main.style.display = 'none';

  // Check if auth container already exists
  let authContainer = document.getElementById('authContainer');
  if (!authContainer) {
    authContainer = document.createElement('div');
    authContainer.id = 'authContainer';
    appRoot.appendChild(authContainer);
  }

  const hash = window.location.hash.slice(1);
  const isLogin = hash === '/login' || hash === '';

  authContainer.style.display = 'flex';
  authContainer.innerHTML = `
    <div class="auth-card">
      <div class="auth-logo">
        <svg viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg" width="32" height="32">
          <rect x="3" y="7" width="22" height="16" rx="3" stroke="#f6c177" stroke-width="2" fill="none"/>
          <path d="M10 7V5a2 2 0 012-2h4a2 2 0 012 2v2" stroke="#7c6af7" stroke-width="2" stroke-linecap="round"/>
          <path d="M14 13v4" stroke="#f6c177" stroke-width="2" stroke-linecap="round"/>
          <circle cx="14" cy="19" r="1" fill="#f6c177"/>
        </svg>
        Jobb<span class="logo-trackr">trackr</span>
      </div>
      <h1 class="auth-title">${isLogin ? 'Välkommen tillbaka' : 'Skapa konto'}</h1>
      <p class="auth-subtitle">${isLogin ? 'Logga in för att fortsätta' : 'Registrera dig för att börja'}</p>

      <form class="auth-form" id="authForm">
        <div class="auth-field">
          <label for="authEmail">E-post</label>
          <input type="email" id="authEmail" placeholder="din@epost.se" required autocomplete="email" />
        </div>
        <div class="auth-field">
          <label for="authPassword">Lösenord</label>
          <input type="password" id="authPassword" placeholder="Minst 4 tecken" required minlength="4" autocomplete="${isLogin ? 'current-password' : 'new-password'}" />
        </div>
        ${!isLogin ? `
        <div class="auth-field">
          <label for="authConfirm">Bekräfta lösenord</label>
          <input type="password" id="authConfirm" placeholder="Skriv lösenordet igen" required minlength="4" />
        </div>` : ''}
        <div class="auth-error" id="authError"></div>
        <button type="submit" class="auth-submit">${isLogin ? 'Logga in' : 'Skapa konto'}</button>
      </form>

      <p class="auth-switch">
        ${isLogin ? 'Har du inget konto?' : 'Har du redan ett konto?'}
        <a href="#/${isLogin ? 'register' : 'login'}" class="auth-switch-link">${isLogin ? 'Registrera dig' : 'Logga in'}</a>
      </p>

      <p class="auth-note">Data sparas lokalt i din webbläsare</p>
    </div>
  `;

  // Form submission
  document.getElementById('authForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = document.getElementById('authEmail').value.trim();
    const password = document.getElementById('authPassword').value;
    const errorEl = document.getElementById('authError');
    errorEl.textContent = '';

    if (isLogin) {
      const result = await loginUser(email, password);
      if (result.success) {
        enterApp();
      } else {
        errorEl.textContent = result.error;
      }
    } else {
      const confirm = document.getElementById('authConfirm').value;
      if (password !== confirm) {
        errorEl.textContent = 'Lösenorden matchar inte.';
        return;
      }
      const result = await registerUser(email, password);
      if (result.success) {
        enterApp();
      } else {
        errorEl.textContent = result.error;
      }
    }
  });

  // Switch links
  authContainer.querySelectorAll('.auth-switch-link').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      window.location.hash = link.getAttribute('href');
      renderAuthView();
    });
  });
}

async function enterApp() {
  const sidebar = document.getElementById('sidebar');
  const main = document.querySelector('.app-main');
  const authContainer = document.getElementById('authContainer');

  // Verify session (skip if local token)
  if (!authToken.startsWith('local_')) {
    const sessionValid = await verifySession();
    if (!sessionValid) {
      renderAuthView();
      return;
    }
  }

  sidebar.style.display = 'flex';
  main.style.display = 'flex';
  if (authContainer) authContainer.style.display = 'none';

  // Update user info in sidebar
  const email = getCurrentUserEmail() || (authToken.startsWith('local_') ? authToken.replace('local_', '') : 'Användare');
  if (!currentUser) currentUser = { email };
  document.getElementById('userName').textContent = email ? email.split('@')[0] : 'Användare';
  document.getElementById('userAvatar').textContent = '👤';

  // Load jobs from API or localStorage
  if (!isApiAvailable) {
    jobs = loadJobs();
  } else {
    try {
      await loadJobsFromAPI();
    } catch {
      jobs = loadJobs();
    }
  }

  // Generate notifications and request permission
  generateNotifications();
  requestBrowserNotificationPermission();

  window.location.hash = '#/board';
  handleRoute();
}

// ─── Router ───
function getHash() {
  return window.location.hash.slice(1) || '/board';
}

function navigate(hash) {
  window.location.hash = hash;
  handleRoute();
}

function handleRoute() {
  const hash = getHash();

  // Auth routes
  if (hash === '/login' || hash === '/register' || hash === '') {
    if (isLoggedIn()) {
      window.location.hash = '#/board';
      return;
    }
    renderAuthView();
    return;
  }

  // Protected routes - check auth
  if (!isLoggedIn()) {
    window.location.hash = '#/login';
    renderAuthView();
    return;
  }

  const parts = hash.split('/');
  const view = parts[1] || 'board';

  document.querySelectorAll('.sidebar-link').forEach(link => {
    link.classList.toggle('active', link.dataset.view === view);
  });

  currentView = view;
  renderView(view);
}

// ─── Renderers ───
function renderView(view) {
  const content = document.getElementById('appContent');
  switch (view) {
    case 'board':
      renderKanban(content);
      break;
    case 'stats':
      renderStats(content);
      break;
    case 'settings':
      renderSettings(content);
      break;
    default:
      renderKanban(content);
  }
}

function renderKanban(container) {
  container.innerHTML = `
    <div class="kanban-board" id="kanbanBoard">
      ${STATUSES.map(col => `
        <div class="kanban-column" data-status="${col.id}">
          <div class="kanban-column-header">
            <span class="kanban-column-label">
              <span class="status-dot" style="background:${col.color}"></span>
              ${col.label}
            </span>
            <span class="kanban-column-count">${jobs.filter(j => j.status === col.id).length}</span>
          </div>
          <div class="kanban-cards" data-status="${col.id}">
            ${jobs.filter(j => j.status === col.id).map(job => renderCard(job)).join('')}
          </div>
        </div>
      `).join('')}
    </div>
  `;

  setupDragDrop();

  container.querySelectorAll('.kanban-card').forEach(card => {
    card.addEventListener('click', (e) => {
      if (e.target.closest('.kanban-card')) {
        const jobId = card.dataset.jobId;
        openJobModal(jobId);
      }
    });
  });
}

function renderCard(job) {
  const tagsHtml = job.tags.map(t => {
    let tagClass = 'tag-amber';
    if (t.includes('Intresse') || t.includes('🔔') || t.includes('Förbered')) tagClass = 'tag-purple';
    if (t.includes('🎉') || t.includes('Erbjudande') || t.includes('✅') || t.includes('✨') || t.includes('Anställd')) tagClass = 'tag-green';
    if (t.includes('🕐') || t.includes('Väntar')) tagClass = 'tag-warning';
    if (t.includes('⭐') || t.includes('Hög')) tagClass = 'tag-red';
    if (t.includes('Imorgon') || t.includes('Förfallen')) tagClass = 'tag-red';
    if (t.includes('Dröm')) tagClass = 'tag-purple';
    if (t.includes('💾')) tagClass = 'tag-amber';
    return `<span class="kanban-card-tag ${tagClass}">${t}</span>`;
  }).join('');

  const dueLabel = getDueDateLabel(job.dueDate);
  const dueClass = getDueDateClass(job.dueDate);

  return `
    <div class="kanban-card ${dueClass}" draggable="true" data-job-id="${job.id}">
      <div class="kanban-card-title">${job.title}</div>
      <div class="kanban-card-company">${job.company} — ${job.location}</div>
      <div class="kanban-card-meta">
        ${tagsHtml}
        ${job.dueDate ? `<span class="kanban-card-due ${dueClass}">${dueLabel}</span>` : ''}
      </div>
    </div>
  `;
}

function renderStats(container) {
  const total = jobs.length;
  const applied = jobs.filter(j => j.status === 'applied' || j.status === 'interview-booked' || j.status === 'interview-done' || j.status === 'waiting' || j.status === 'offer').length;
  const interviews = jobs.filter(j => j.status === 'interview-booked' || j.status === 'interview-done').length;
  const offers = jobs.filter(j => j.status === 'offer').length;
  const hired = jobs.filter(j => j.status === 'hired').length;
  const active = jobs.filter(j => j.status !== 'hired').length;
  const overdue = jobs.filter(j => j.dueDate && getDaysUntil(j.dueDate) !== null && getDaysUntil(j.dueDate) < 0).length;

  container.innerHTML = `
    <div class="stats-view">
      <div class="stats-grid">
        <div class="stat-card">
          <div class="stat-card-value">${total}</div>
          <div class="stat-card-label">Totalt jobb</div>
        </div>
        <div class="stat-card">
          <div class="stat-card-value">${applied}</div>
          <div class="stat-card-label">Ansökningar</div>
        </div>
        <div class="stat-card">
          <div class="stat-card-value">${interviews}</div>
          <div class="stat-card-label">Intervjuer</div>
        </div>
        <div class="stat-card">
          <div class="stat-card-value">${offers}</div>
          <div class="stat-card-label">Erbjudanden</div>
        </div>
        <div class="stat-card">
          <div class="stat-card-value">${hired}</div>
          <div class="stat-card-label">Anställd</div>
        </div>
        <div class="stat-card">
          <div class="stat-card-value">${total > 0 ? Math.round(((offers + hired) / total) * 100) : 0}%</div>
          <div class="stat-card-label">Framgångsfrekvens</div>
        </div>
      </div>
      <div class="stats-chart">
        <h3 style="font-size:1rem;font-weight:600;margin-bottom:16px;color:var(--amber);">Statusfördelning</h3>
        ${STATUSES.map(col => {
          const count = jobs.filter(j => j.status === col.id).length;
          const pct = total > 0 ? (count / total) * 100 : 0;
          return `
            <div style="display:flex;align-items:center;gap:12px;margin-bottom:8px;">
              <span style="width:120px;font-size:0.82rem;color:var(--text-muted);">${col.label}</span>
              <div style="flex:1;height:24px;background:rgba(255,255,255,0.04);border-radius:6px;overflow:hidden;">
                <div style="height:100%;width:${pct}%;background:${col.color};border-radius:6px;transition:width 0.6s;"></div>
              </div>
              <span style="font-size:0.82rem;color:var(--text-dim);min-width:30px;text-align:right;">${count}</span>
            </div>
          `;
        }).join('')}
        ${overdue > 0 ? `
        <div style="margin-top:16px;padding:12px 16px;background:rgba(255,95,87,0.08);border:1px solid rgba(255,95,87,0.15);border-radius:8px;">
          <span style="color:var(--danger);font-weight:600;">⚠️ ${overdue} jobb har passerat förfallodatum</span>
        </div>` : ''}
      </div>
    </div>
  `;
}

function renderSettings(container) {
  container.innerHTML = `
    <div class="settings-view">
      <div class="settings-section">
        <h3>Allmänt</h3>
        <p style="font-size:0.9rem;color:var(--text-muted);line-height:1.6;">
          Jobbtrackr är en svensk jobbansökning-tracker som förenklar ansökningsprocessen — från sparad annons till anställd.
        </p>
        <p style="font-size:0.82rem;color:var(--text-dim);margin-top:8px;">
          💾 Data sparas automatiskt i din webbläsare. ${jobs.length} jobb sparade.
        </p>
      </div>
      <div class="settings-section">
        <h3>Datahantering</h3>
        <p style="font-size:0.85rem;color:var(--text-muted);margin-bottom:16px;">
          Exportera eller importera din jobbdata som JSON. Användbart för säkerhetskopiering eller flytt mellan enheter.
        </p>
        <div style="display:flex;gap:12px;flex-wrap:wrap;">
          <button id="exportDataBtn" class="btn-add-job" style="font-size:0.85rem;">📥 Exportera data</button>
          <label for="importFileInput" class="btn-add-job" style="font-size:0.85rem;cursor:pointer;background:var(--surface);color:var(--text);border:1px solid var(--border);">
            📤 Importera data
          </label>
          <input type="file" id="importFileInput" accept=".json" style="display:none;" />
        </div>
      </div>
      <div class="settings-section">
        <h3>Konto</h3>
        <p style="font-size:0.85rem;color:var(--text-muted);margin-bottom:8px;">
          Inloggad som: <strong style="color:var(--text);">${getCurrentUserEmail()}</strong>
        </p>
        <button id="logoutSettingsBtn" class="btn-add-job" style="font-size:0.85rem;background:transparent;color:var(--danger);border:1px solid rgba(255,95,87,0.3);">🚪 Logga ut</button>
      </div>
      <div class="settings-section">
        <h3>Tema</h3>
        <p style="font-size:0.9rem;color:var(--text-muted);margin-bottom:12px;">Mörkt tema (standard)</p>
        <div style="display:flex;gap:8px;">
          <button class="btn-add-job" style="opacity:0.6;">🌙 Mörkt</button>
          <button class="btn-add-job" style="background:var(--surface);color:var(--text-muted);border:1px solid var(--border);">☀️ Ljust (kommer snart)</button>
        </div>
      </div>
      <div class="settings-section">
        <h3>Om Jobbtrackr</h3>
        <p style="font-size:0.9rem;color:var(--text-muted);line-height:1.6;">
          Version 1.0.0 — 100% gratis för jobbsökare. Inget kreditkort krävs.<br/>
          <span style="font-size:0.82rem;color:var(--text-dim);">Data lagras lokalt i webbläsarens localStorage.</span>
        </p>
      </div>
    </div>
  `;

  document.getElementById('exportDataBtn').addEventListener('click', exportData);
  document.getElementById('importFileInput').addEventListener('change', (e) => {
    if (e.target.files.length > 0) {
      importData(e.target.files[0]);
      e.target.value = '';
    }
  });
  const logoutBtn = document.getElementById('logoutSettingsBtn');
  if (logoutBtn) logoutBtn.addEventListener('click', logoutUser);
}

// ─── Drag & Drop ───
function setupDragDrop() {
  const cards = document.querySelectorAll('.kanban-card[draggable]');
  const columns = document.querySelectorAll('.kanban-cards');

  cards.forEach(card => {
    card.addEventListener('dragstart', handleDragStart);
    card.addEventListener('dragend', handleDragEnd);
  });

  columns.forEach(col => {
    col.addEventListener('dragover', handleDragOver);
    col.addEventListener('dragenter', handleDragEnter);
    col.addEventListener('dragleave', handleDragLeave);
    col.addEventListener('drop', handleDrop);
  });
}

function handleDragStart(e) {
  dragItem = this;
  this.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', this.dataset.jobId);
}

function handleDragEnd(e) {
  this.classList.remove('dragging');
  document.querySelectorAll('.kanban-cards').forEach(c => c.classList.remove('drag-over'));
  dragItem = null;
}

function handleDragOver(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
}

function handleDragEnter(e) {
  e.preventDefault();
  this.classList.add('drag-over');
}

function handleDragLeave(e) {
  this.classList.remove('drag-over');
}

function handleDrop(e) {
  e.preventDefault();
  this.classList.remove('drag-over');

  const jobId = e.dataTransfer.getData('text/plain');
  const newStatus = this.dataset.status;

  if (!jobId || !newStatus) return;

  const job = jobs.find(j => j.id === jobId);
  if (job) {
    updateTagsForStatus(job, newStatus);
    saveJobsDebounced();
    renderView('board');
  }
}

// ─── Job Modal ───
function openJobModal(jobId) {
  const job = jobs.find(j => j.id === jobId);
  if (!job) return;

  const modal = document.getElementById('jobModal');
  const title = document.getElementById('modalTitle');
  const body = document.getElementById('modalBody');

  const dueLabel = getDueDateLabel(job.dueDate);
  const dueClass = getDueDateClass(job.dueDate);

  title.textContent = job.title;
  body.innerHTML = `
    <div style="margin-bottom:20px;">
      <label style="font-size:0.8rem;color:var(--text-dim);display:block;margin-bottom:4px;">Företag</label>
      <p style="font-size:1rem;font-weight:500;">${job.company}</p>
    </div>
    <div style="margin-bottom:20px;">
      <label style="font-size:0.8rem;color:var(--text-dim);display:block;margin-bottom:4px;">Plats</label>
      <p style="font-size:1rem;font-weight:500;">${job.location}</p>
    </div>
    <div style="margin-bottom:20px;">
      <label style="font-size:0.8rem;color:var(--text-dim);display:block;margin-bottom:4px;">Status</label>
      <p style="font-size:1rem;font-weight:500;">
        <span style="color:${STATUSES.find(s => s.id === job.status)?.color || 'var(--text)'}">
          ${STATUSES.find(s => s.id === job.status)?.label || job.status}
        </span>
      </p>
    </div>
    ${job.dueDate ? `
    <div style="margin-bottom:20px;">
      <label style="font-size:0.8rem;color:var(--text-dim);display:block;margin-bottom:4px;">Förfallodatum</label>
      <p style="font-size:1rem;font-weight:500;"><span class="kanban-card-due ${dueClass}">${dueLabel}</span></p>
    </div>` : ''}
    <div style="margin-bottom:20px;">
      <label style="font-size:0.8rem;color:var(--text-dim);display:block;margin-bottom:4px;">Ansökningsdatum</label>
      <p style="font-size:1rem;font-weight:500;">${job.appliedDate}</p>
    </div>
    <div style="margin-bottom:20px;">
      <label style="font-size:0.8rem;color:var(--text-dim);display:block;margin-bottom:8px;">Noteringar</label>
      <textarea id="jobNotesTextarea" style="width:100%;min-height:100px;background:var(--bg);border:1px solid var(--border);border-radius:var(--radius);color:var(--text);padding:12px;font-family:'Outfit',sans-serif;font-size:0.9rem;resize:vertical;" placeholder="Lägg till noteringar...">${job.notes || ''}</textarea>
    </div>
    <div style="display:flex;gap:8px;margin-bottom:16px;flex-wrap:wrap;">
      ${STATUSES.map(s => `
        <button class="status-btn" data-status="${s.id}" style="padding:6px 12px;border-radius:6px;border:1px solid var(--border);background:${s.id === job.status ? 'rgba(246,193,119,0.12)' : 'transparent'};color:${s.id === job.status ? 'var(--amber)' : 'var(--text-muted)'};cursor:pointer;font-size:0.75rem;font-family:'Outfit',sans-serif;">${s.label}</button>
      `).join('')}
    </div>
    <div style="font-size:0.78rem;color:var(--text-dim);text-align:right;padding-top:8px;border-top:1px solid var(--border);">
      Ändringar sparas automatiskt
    </div>
  `;

  const notesTextarea = document.getElementById('jobNotesTextarea');
  if (notesTextarea) {
    notesTextarea.addEventListener('input', () => {
      job.notes = notesTextarea.value;
      saveJobsDebounced();
    });
  }

  body.querySelectorAll('.status-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      updateTagsForStatus(job, btn.dataset.status);
      if (notesTextarea) job.notes = notesTextarea.value;
      saveJobs();
      modal.classList.remove('open');
      renderView('board');
    });
  });

  modal.classList.add('open');
}

// ─── New Job Modal ───
function openNewJobModal() {
  const modal = document.getElementById('jobModal');
  const title = document.getElementById('modalTitle');
  const body = document.getElementById('modalBody');

  title.textContent = 'Nytt jobb';
  body.innerHTML = `
    <div style="margin-bottom:16px;">
      <label style="font-size:0.8rem;color:var(--text-dim);display:block;margin-bottom:4px;">Titel *</label>
      <input type="text" id="newJobTitle" style="width:100%;padding:10px 14px;background:var(--bg);border:1px solid var(--border);border-radius:var(--radius);color:var(--text);font-family:'Outfit',sans-serif;font-size:0.9rem;" placeholder="t.ex. Frontend Developer" />
    </div>
    <div style="margin-bottom:16px;">
      <label style="font-size:0.8rem;color:var(--text-dim);display:block;margin-bottom:4px;">Företag *</label>
      <input type="text" id="newJobCompany" style="width:100%;padding:10px 14px;background:var(--bg);border:1px solid var(--border);border-radius:var(--radius);color:var(--text);font-family:'Outfit',sans-serif;font-size:0.9rem;" placeholder="t.ex. Spotify" />
    </div>
    <div style="margin-bottom:16px;">
      <label style="font-size:0.8rem;color:var(--text-dim);display:block;margin-bottom:4px;">Plats</label>
      <input type="text" id="newJobLocation" style="width:100%;padding:10px 14px;background:var(--bg);border:1px solid var(--border);border-radius:var(--radius);color:var(--text);font-family:'Outfit',sans-serif;font-size:0.9rem;" placeholder="t.ex. Stockholm" />
    </div>
    <div style="margin-bottom:16px;">
      <label style="font-size:0.8rem;color:var(--text-dim);display:block;margin-bottom:4px;">Förfallodatum</label>
      <input type="date" id="newJobDueDate" style="width:100%;padding:10px 14px;background:var(--bg);border:1px solid var(--border);border-radius:var(--radius);color:var(--text);font-family:'Outfit',sans-serif;font-size:0.9rem;color-scheme:dark;" value="${new Date().toISOString().split('T')[0]}" />
    </div>
    <div style="margin-bottom:16px;">
      <label style="font-size:0.8rem;color:var(--text-dim);display:block;margin-bottom:4px;">Jobbannons-URL (valfritt)</label>
      <input type="url" id="newJobUrl" style="width:100%;padding:10px 14px;background:var(--bg);border:1px solid var(--border);border-radius:var(--radius);color:var(--text);font-family:'Outfit',sans-serif;font-size:0.9rem;" placeholder="Klistra in länk för auto-hämtning" />
    </div>
    <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:24px;">
      <button class="btn-secondary-modal" style="padding:10px 24px;border-radius:8px;border:1px solid var(--border);background:transparent;color:var(--text-muted);cursor:pointer;font-family:'Outfit',sans-serif;font-size:0.9rem;" onclick="document.getElementById('jobModal').classList.remove('open')">Avbryt</button>
      <button id="saveNewJob" class="btn-add-job" style="font-size:0.9rem;padding:10px 24px;">Spara jobb</button>
    </div>
  `;

  document.getElementById('saveNewJob').addEventListener('click', () => {
    const titleVal = document.getElementById('newJobTitle').value.trim();
    const company = document.getElementById('newJobCompany').value.trim();
    const location = document.getElementById('newJobLocation').value.trim() || 'Anges ej';
    const dueDate = document.getElementById('newJobDueDate').value;
    if (!titleVal || !company) return;

    const today = new Date().toISOString().split('T')[0];
    const newJob = {
      id: String(Date.now()),
      title: titleVal,
      company,
      location,
      status: 'saved',
      tags: ['💾 Sparad'],
      dueDate: dueDate || '',
      appliedDate: today,
      notes: '',
    };
    jobs.push(newJob);
    saveJobs();
    modal.classList.remove('open');
    renderView('board');
  });

  modal.classList.add('open');
}

// ─── Init ───
document.addEventListener('DOMContentLoaded', () => {
  // Sidebar navigation
  document.querySelectorAll('.sidebar-link[data-view]').forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      navigate(link.getAttribute('href'));
      document.getElementById('sidebar').classList.remove('open');
    });
  });

  // Sidebar toggle (mobile)
  document.getElementById('sidebarToggle').addEventListener('click', () => {
    document.getElementById('sidebar').classList.toggle('open');
  });

  // Close sidebar when clicking outside on mobile
  document.addEventListener('click', (e) => {
    const sidebar = document.getElementById('sidebar');
    const toggle = document.getElementById('sidebarToggle');
    if (window.innerWidth <= 900 && sidebar.classList.contains('open') &&
        !sidebar.contains(e.target) && !toggle.contains(e.target)) {
      sidebar.classList.remove('open');
    }
  });

  // Add job button
  document.getElementById('addJobBtn').addEventListener('click', openNewJobModal);

  // Logout button in sidebar
  document.getElementById('logoutBtn').addEventListener('click', logoutUser);

  // Notification button
  document.getElementById('notificationBtn').addEventListener('click', toggleNotificationPanel);

  // Notification overlay close
  document.getElementById('notifOverlay').addEventListener('click', closeNotificationPanel);

  // Notification panel close
  document.getElementById('notifClose').addEventListener('click', closeNotificationPanel);

  // Clear all notifications
  document.getElementById('notifClearAll').addEventListener('click', markAllNotificationsRead);

  // Modal close
  document.getElementById('modalClose').addEventListener('click', () => {
    document.getElementById('jobModal').classList.remove('open');
  });
  document.getElementById('jobModal').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) {
      document.getElementById('jobModal').classList.remove('open');
    }
  });

  // If logged in, show app directly; otherwise show auth
  if (isLoggedIn()) {
    enterApp();
  } else {
    handleRoute();
  }

  // Handle hash routing
  window.addEventListener('hashchange', handleRoute);
});