// ─── Mock Data ───
const STATUSES = [
  { id: 'saved', label: 'Sparad', color: '#6e6a86' },
  { id: 'interest', label: 'Intresse', color: '#7c6af7' },
  { id: 'applied', label: 'Ansökt', color: '#f6c177' },
  { id: 'phone', label: 'Telefonintervju', color: '#febc2e' },
  { id: 'interview', label: 'Intervju', color: '#28c840' },
  { id: 'followup', label: 'Uppföljning', color: '#7c6af7' },
  { id: 'offer', label: 'Erbjudande', color: '#28c840' },
  { id: 'rejected', label: 'Avslag', color: '#ff5f57' },
];

let jobs = [
  { id: '1', title: 'Senior Frontend Developer', company: 'Spotify', location: 'Stockholm', status: 'saved', tags: ['Sparad idag'], appliedDate: '2025-03-15' },
  { id: '2', title: 'UX Designer', company: 'Klarna', location: 'Stockholm', status: 'saved', tags: ['Sparad igår'], appliedDate: '2025-03-14' },
  { id: '3', title: 'Backend Engineer', company: 'Mojang', location: 'Stockholm', status: 'interest', tags: ['Visar intresse'], appliedDate: '2025-03-13' },
  { id: '4', title: 'Fullstack Developer', company: 'King', location: 'Stockholm', status: 'applied', tags: ['Väntar'], appliedDate: '2025-03-10' },
  { id: '5', title: 'Produktchef', company: 'IKEA', location: 'Älmhult', status: 'applied', tags: ['Ansökt 1 vecka sen'], appliedDate: '2025-03-08' },
  { id: '6', title: 'Data Scientist', company: 'Klarna', location: 'Stockholm', status: 'applied', tags: ['Ansökt 3 dagar sen'], appliedDate: '2025-03-12' },
  { id: '7', title: 'Fullstack Developer', company: 'Spotify', location: 'Stockholm', status: 'interview', tags: ['Imorgon 14:00', '🔔'], appliedDate: '2025-03-05' },
  { id: '8', title: 'Frontend Developer', company: 'King', location: 'Stockholm', status: 'interview', tags: ['Nästa vecka'], appliedDate: '2025-03-03' },
  { id: '9', title: 'Junior Developer', company: 'Klarna', location: 'Stockholm', status: 'offer', tags: ['🎉 Erbjudande mottaget!'], appliedDate: '2025-02-20' },
  { id: '10', title: 'Marknadsförare', company: 'King', location: 'Stockholm', status: 'rejected', tags: ['Avslag'], appliedDate: '2025-02-10' },
];

let currentView = 'board';
let dragItem = null;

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
  const parts = hash.split('/');
  const view = parts[1] || 'board';

  // Update sidebar active state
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
            ${col.label}
            <span class="kanban-column-count">${jobs.filter(j => j.status === col.id).length}</span>
          </div>
          <div class="kanban-cards" data-status="${col.id}">
            ${jobs.filter(j => j.status === col.id).map(job => renderCard(job)).join('')}
          </div>
        </div>
      `).join('')}
    </div>
  `;

  // Set up drag and drop
  setupDragDrop();
  
  // Set up card clicks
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
    if (t.includes('Intresse') || t.includes('🔔')) tagClass = 'tag-purple';
    if (t.includes('🎉') || t.includes('Erbjudande')) tagClass = 'tag-green';
    if (t.includes('Avslag')) tagClass = 'tag-red';
    if (t.includes('Imorgon')) tagClass = 'tag-green';
    return `<span class="kanban-card-tag ${tagClass}">${t}</span>`;
  }).join('');

  return `
    <div class="kanban-card" draggable="true" data-job-id="${job.id}">
      <div class="kanban-card-title">${job.title}</div>
      <div class="kanban-card-company">${job.company} — ${job.location}</div>
      <div class="kanban-card-meta">${tagsHtml}</div>
    </div>
  `;
}

function renderStats(container) {
  const total = jobs.length;
  const applied = jobs.filter(j => j.status === 'applied' || j.status === 'interview' || j.status === 'phone' || j.status === 'followup' || j.status === 'offer').length;
  const interviews = jobs.filter(j => j.status === 'interview' || j.status === 'phone').length;
  const offers = jobs.filter(j => j.status === 'offer').length;
  const active = jobs.filter(j => j.status !== 'rejected' && j.status !== 'offer').length;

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
          <div class="stat-card-value">${active}</div>
          <div class="stat-card-label">Aktiva processer</div>
        </div>
        <div class="stat-card">
          <div class="stat-card-value">${total > 0 ? Math.round((offers / total) * 100) : 0}%</div>
          <div class="stat-card-label">Erbjudandefrekvens</div>
        </div>
      </div>
      <div class="stats-chart">
        <h3 style="font-size:1rem;font-weight:600;margin-bottom:16px;color:var(--amber);">Statusfördelning</h3>
        ${STATUSES.map(col => {
          const count = jobs.filter(j => j.status === col.id).length;
          const pct = total > 0 ? (count / total) * 100 : 0;
          return `
            <div style="display:flex;align-items:center;gap:12px;margin-bottom:8px;">
              <span style="width:100px;font-size:0.82rem;color:var(--text-muted);">${col.label}</span>
              <div style="flex:1;height:24px;background:rgba(255,255,255,0.04);border-radius:6px;overflow:hidden;">
                <div style="height:100%;width:${pct}%;background:${col.color};border-radius:6px;transition:width 0.6s;"></div>
              </div>
              <span style="font-size:0.82rem;color:var(--text-dim);min-width:30px;text-align:right;">${count}</span>
            </div>
          `;
        }).join('')}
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
          Version 1.0.0 — 100% gratis för jobbsökare. Inget kreditkort krävs.
        </p>
      </div>
    </div>
  `;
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

  // Update job status
  const job = jobs.find(j => j.id === jobId);
  if (job) {
    job.status = newStatus;
    // Re-render the board
    renderView('board');
    // Update stat counts in the URL hash without reloading
  }
}

// ─── Job Modal ───
function openJobModal(jobId) {
  const job = jobs.find(j => j.id === jobId);
  if (!job) return;

  const modal = document.getElementById('jobModal');
  const title = document.getElementById('modalTitle');
  const body = document.getElementById('modalBody');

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
    <div style="margin-bottom:20px;">
      <label style="font-size:0.8rem;color:var(--text-dim);display:block;margin-bottom:4px;">Ansökningsdatum</label>
      <p style="font-size:1rem;font-weight:500;">${job.appliedDate}</p>
    </div>
    <div style="margin-bottom:20px;">
      <label style="font-size:0.8rem;color:var(--text-dim);display:block;margin-bottom:8px;">Noteringar</label>
      <textarea style="width:100%;min-height:100px;background:var(--bg);border:1px solid var(--border);border-radius:var(--radius);color:var(--text);padding:12px;font-family:'Outfit',sans-serif;font-size:0.9rem;resize:vertical;" placeholder="Lägg till noteringar..."></textarea>
    </div>
    <div style="display:flex;gap:8px;margin-bottom:16px;">
      ${STATUSES.map(s => `
        <button class="status-btn" data-status="${s.id}" style="padding:6px 12px;border-radius:6px;border:1px solid var(--border);background:${s.id === job.status ? 'rgba(246,193,119,0.12)' : 'transparent'};color:${s.id === job.status ? 'var(--amber)' : 'var(--text-muted)'};cursor:pointer;font-size:0.75rem;font-family:'Outfit',sans-serif;">${s.label}</button>
      `).join('')}
    </div>
  `;

  // Status change buttons
  body.querySelectorAll('.status-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      job.status = btn.dataset.status;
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
      <label style="font-size:0.8rem;color:var(--text-dim);display:block;margin-bottom:4px;">Jobbannons-URL (valfritt)</label>
      <input type="url" id="newJobUrl" style="width:100%;padding:10px 14px;background:var(--bg);border:1px solid var(--border);border-radius:var(--radius);color:var(--text);font-family:'Outfit',sans-serif;font-size:0.9rem;" placeholder="Klistra in länk för auto-hämtning" />
    </div>
    <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:24px;">
      <button class="btn-secondary-modal" style="padding:10px 24px;border-radius:8px;border:1px solid var(--border);background:transparent;color:var(--text-muted);cursor:pointer;font-family:'Outfit',sans-serif;font-size:0.9rem;" onclick="document.getElementById('jobModal').classList.remove('open')">Avbryt</button>
      <button id="saveNewJob" class="btn-add-job" style="font-size:0.9rem;padding:10px 24px;">Spara jobb</button>
    </div>
  `;

  document.getElementById('saveNewJob').addEventListener('click', () => {
    const title = document.getElementById('newJobTitle').value.trim();
    const company = document.getElementById('newJobCompany').value.trim();
    const location = document.getElementById('newJobLocation').value.trim() || 'Anges ej';
    if (!title || !company) return;

    const newJob = {
      id: String(Date.now()),
      title,
      company,
      location,
      status: 'saved',
      tags: ['Sparad idag'],
      appliedDate: new Date().toISOString().split('T')[0],
    };
    jobs.push(newJob);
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
      // Close sidebar on mobile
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

  // Modal close
  document.getElementById('modalClose').addEventListener('click', () => {
    document.getElementById('jobModal').classList.remove('open');
  });
  document.getElementById('jobModal').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) {
      document.getElementById('jobModal').classList.remove('open');
    }
  });

  // Handle hash routing
  window.addEventListener('hashchange', handleRoute);
  handleRoute();
});