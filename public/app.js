// Campus Club Directory - frontend logic.
// All club data comes from the Express API, which reads and writes
// Amazon DynamoDB. Clubs added here are saved permanently, so they
// survive a page refresh (the main limitation fixed since Task 2).

const state = {
  clubs: [],
  categories: [],
  activeCategory: 'All',
  search: ''
};

const $ = (id) => document.getElementById(id);

// Escape user-entered text before putting it into HTML (prevents XSS).
function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (ch) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[ch]);
}

async function api(path, options = {}) {
  const res = await fetch(path, {
    headers: { 'Content-Type': 'application/json' },
    ...options
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.details = data.errors || {};
    throw err;
  }
  return data;
}

function showToast(message) {
  const toast = $('toast');
  toast.textContent = message;
  toast.hidden = false;
  clearTimeout(showToast.timer);
  showToast.timer = setTimeout(() => { toast.hidden = true; }, 3000);
}

// ---------- Rendering ----------

function renderFilters() {
  const names = ['All', ...state.categories];
  $('categoryFilters').innerHTML = names
    .map((c) => `<button type="button" class="chip" data-cat="${esc(c)}"
      aria-pressed="${c === state.activeCategory}">${esc(c)}</button>`)
    .join('');

  $('category').innerHTML =
    '<option value="">Choose a category...</option>' +
    state.categories.map((c) => `<option>${esc(c)}</option>`).join('');
}

function filteredClubs() {
  const q = state.search.toLowerCase();
  return state.clubs.filter((club) => {
    const inCategory = state.activeCategory === 'All' || club.category === state.activeCategory;
    const text = `${club.name} ${club.description} ${club.category}`.toLowerCase();
    return inCategory && (!q || text.includes(q));
  });
}

function renderClubs() {
  const list = filteredClubs();
  const grid = $('clubGrid');
  const status = $('statusMsg');

  $('resultCount').textContent =
    `Showing ${list.length} of ${state.clubs.length} club${state.clubs.length === 1 ? '' : 's'}`;

  if (list.length === 0) {
    grid.innerHTML = '';
    status.hidden = false;
    status.textContent = state.clubs.length
      ? 'No clubs match your search. Try another keyword or category.'
      : 'No clubs yet. Be the first to add one!';
    return;
  }

  status.hidden = true;
  grid.innerHTML = list.map((club) => `
    <article class="card" tabindex="0" data-id="${esc(club.clubId)}">
      <span class="badge">${esc(club.category)}</span>
      <h3>${esc(club.name)}</h3>
      <p>${esc(club.description)}</p>
      ${club.meetingInfo ? `<span class="meta">&#128197; ${esc(club.meetingInfo)}</span>` : ''}
    </article>`).join('');
}

function openDetails(id) {
  const club = state.clubs.find((c) => c.clubId === id);
  if (!club) return;
  const added = club.createdAt ? new Date(club.createdAt).toLocaleDateString() : '-';
  $('detailBody').innerHTML = `
    <span class="badge">${esc(club.category)}</span>
    <h2>${esc(club.name)}</h2>
    <p>${esc(club.description)}</p>
    <p class="detail-row"><strong>Meets:</strong> ${esc(club.meetingInfo || 'Not listed')}</p>
    <p class="detail-row"><strong>Contact:</strong> ${
      club.contactEmail
        ? `<a href="mailto:${esc(club.contactEmail)}">${esc(club.contactEmail)}</a>`
        : 'Not listed'}</p>
    <p class="detail-row"><strong>Added:</strong> ${esc(added)}</p>`;
  $('detailDialog').showModal();
}

// ---------- Add-a-club form ----------

function clearFormErrors() {
  document.querySelectorAll('#addForm .error').forEach((el) => { el.textContent = ''; });
  document.querySelectorAll('#addForm .invalid').forEach((el) => el.classList.remove('invalid'));
}

function showFormErrors(errors) {
  Object.entries(errors).forEach(([field, msg]) => {
    const slot = document.querySelector(`#addForm .error[data-for="${field}"]`);
    if (slot) slot.textContent = msg;
    const input = $(field);
    if (input) input.classList.add('invalid');
  });
}

// Quick checks in the browser; the server repeats them (see src/validate.js).
function validateForm(data) {
  const errors = {};
  if (data.name.length < 2) errors.name = 'Club name must be at least 2 characters.';
  if (!data.category) errors.category = 'Please choose a category.';
  if (data.description.length < 10) errors.description = 'Description must be at least 10 characters.';
  if (data.contactEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.contactEmail)) {
    errors.contactEmail = 'Please enter a valid email address.';
  }
  return errors;
}

async function handleAdd(event) {
  event.preventDefault();
  clearFormErrors();
  $('formError').textContent = '';

  const form = new FormData($('addForm'));
  const data = Object.fromEntries([...form.entries()].map(([k, v]) => [k, v.trim()]));

  const errors = validateForm(data);
  if (Object.keys(errors).length) return showFormErrors(errors);

  const saveBtn = $('saveBtn');
  saveBtn.disabled = true;
  saveBtn.textContent = 'Saving...';
  try {
    const saved = await api('/api/clubs', { method: 'POST', body: JSON.stringify(data) });
    state.clubs.push(saved);
    state.clubs.sort((a, b) => a.name.localeCompare(b.name));
    renderClubs();
    $('addForm').reset();
    $('addDialog').close();
    showToast(`"${saved.name}" was saved to DynamoDB.`);
  } catch (err) {
    showFormErrors(err.details);
    $('formError').textContent = err.message;
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = 'Save Club';
  }
}

// ---------- AWS status in the footer ----------

async function checkHealth() {
  const el = $('awsStatus');
  try {
    const h = await api('/api/health');
    el.textContent = `Connected to DynamoDB table "${h.table.name}" (${h.region})`;
    el.className = 'aws-status ok';
  } catch {
    el.textContent = 'Database connection problem';
    el.className = 'aws-status bad';
  }
}

// ---------- Events + startup ----------

function bindEvents() {
  $('searchInput').addEventListener('input', (e) => {
    state.search = e.target.value.trim();
    renderClubs();
  });

  $('categoryFilters').addEventListener('click', (e) => {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    state.activeCategory = chip.dataset.cat;
    renderFilters();
    renderClubs();
  });

  $('clubGrid').addEventListener('click', (e) => {
    const card = e.target.closest('.card');
    if (card) openDetails(card.dataset.id);
  });
  $('clubGrid').addEventListener('keydown', (e) => {
    const card = e.target.closest('.card');
    if (card && (e.key === 'Enter' || e.key === ' ')) {
      e.preventDefault();
      openDetails(card.dataset.id);
    }
  });

  $('openAddBtn').addEventListener('click', () => {
    clearFormErrors();
    $('formError').textContent = '';
    $('addDialog').showModal();
    $('name').focus();
  });
  $('cancelAddBtn').addEventListener('click', () => $('addDialog').close());
  $('closeDetailBtn').addEventListener('click', () => $('detailDialog').close());
  $('addForm').addEventListener('submit', handleAdd);
}

async function init() {
  bindEvents();
  $('statusMsg').hidden = false;
  $('statusMsg').textContent = 'Loading clubs...';
  checkHealth();
  try {
    const [categories, data] = await Promise.all([
      api('/api/categories'),
      api('/api/clubs')
    ]);
    state.categories = categories;
    state.clubs = data.clubs;
    renderFilters();
    renderClubs();
  } catch (err) {
    $('statusMsg').textContent = `Could not load clubs: ${err.message}`;
  }
}

init();
