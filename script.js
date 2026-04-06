/* -------------------- Simple local-storage "backend" -------------------- */
const DB_KEY = 'scp_db_v1';

function loadDB() {
  try {
    return JSON.parse(localStorage.getItem(DB_KEY) || '{}');
  } catch (e) {
    return {};
  }
}
function saveDB(db) {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
}

// initialize
let DB = loadDB();
DB.users = DB.users || [];
DB.tickets = DB.tickets || [];
saveDB(DB);

/* -------------------- Utility -------------------- */
function uid(len = 6) {
  return Math.random().toString(36).slice(2, 2 + len).toUpperCase();
}
function nowISO() {
  return new Date().toISOString();
}

/* -------------------- Sample Demo Users -------------------- */
if (!DB.users.some(u => u.email === 'alice@college.edu')) {
  DB.users.push({ id: uid(8), name: 'Alice Student', email: 'alice@college.edu', role: 'student' });
  DB.users.push({ id: uid(8), name: 'Warden Bob', email: 'warden@college.edu', role: 'warden' });
  DB.users.push({ id: uid(8), name: 'Tech Sam', email: 'tech@college.edu', role: 'maintenance' });
  DB.users.push({ id: uid(8), name: 'Admin', email: 'admin@college.edu', role: 'admin' });
  saveDB(DB);
}

/* -------------------- Auth (very simple) -------------------- */
let currentUser = null;
const authView = document.getElementById('authView');
const appView = document.getElementById('appView');
const welcome = document.getElementById('welcome');
const myRole = document.getElementById('myRole');
const myEmail = document.getElementById('myEmail');

document.getElementById('signupBtn').addEventListener('click', () => {
  const name = document.getElementById('su_name').value.trim();
  const email = document.getElementById('su_email').value.trim().toLowerCase();
  const role = document.getElementById('su_role').value;
  if (!name || !email) {
    alert('Name and email required');
    return;
  }
  if (DB.users.some(u => u.email === email)) {
    alert('Account already exists. Use login.');
    return;
  }
  const u = { id: uid(8), name, email, role, created: nowISO() };
  DB.users.push(u);
  saveDB(DB);
  alert('Account created. Logging in...');
  loginUser(u);
});

document.getElementById('loginBtn').addEventListener('click', () => {
  const email = document.getElementById('li_email').value.trim().toLowerCase();
  const role = document.getElementById('li_role').value;
  const u = DB.users.find(x => x.email === email && x.role === role);
  if (!u) {
    alert('No user found with that email and role. Try demo user or sign up.');
    return;
  }
  loginUser(u);
});

document.getElementById('demoLogin').addEventListener('click', () => {
  const u = DB.users[0];
  loginUser(u);
});

function loginUser(u) {
  currentUser = u;
  authView.style.display = 'none';
  appView.style.display = 'block';
  welcome.innerText = 'Hello, ' + u.name;
  myRole.innerText = u.role;
  myEmail.innerText = u.email;
  renderList('mine');
  refreshPanel();
}
document.getElementById('toLogin').addEventListener('click', () => {
  document.getElementById('li_email').focus();
});
document.getElementById('logoutBtn').addEventListener('click', () => {
  currentUser = null;
  authView.style.display = 'block';
  appView.style.display = 'none';
});

/* -------------------- Ticket CRUD -------------------- */
document.getElementById('submitTicket').addEventListener('click', async () => {
  const cat = document.getElementById('cat').value;
  const priority = document.getElementById('priority').value;
  const title = document.getElementById('title').value.trim();
  const desc = document.getElementById('desc').value.trim();
  const file = document.getElementById('attach').files[0];
  if (!title || !desc) {
    alert('Title and description required');
    return;
  }
  let attachment = null;
  if (file) {
    attachment = await readFileAsDataURL(file);
  }

  const ticket = {
    id: 'T-' + Date.now().toString().slice(-6).toUpperCase() + '-' + uid(3),
    title,
    desc,
    category: cat,
    priority,
    status: 'Pending',
    attachments: attachment ? [{ name: file.name, data: attachment }] : [],
    createdBy: currentUser.email,
    createdAt: nowISO(),
    assignedTo: null,
    history: [{ at: nowISO(), by: currentUser.email, action: 'Created' }],
    rating: null,
    resolvedAt: null
  };
  DB.tickets.push(ticket);
  saveDB(DB);
  alert('Submitted — Ticket ID: ' + ticket.id);
  clearForm();
  renderList('mine');
  refreshPanel();
});

function readFileAsDataURL(file) {
  return new Promise((res, rej) => {
    const fr = new FileReader();
    fr.onload = e => res(fr.result);
    fr.onerror = rej;
    fr.readAsDataURL(file);
  });
}

document.getElementById('clearForm').addEventListener('click', clearForm);
function clearForm() {
  document.getElementById('title').value = '';
  document.getElementById('desc').value = '';
  document.getElementById('attach').value = '';
}

/* -------------------- Views & Rendering -------------------- */
const listArea = document.getElementById('listArea');
document.getElementById('viewMine').addEventListener('click', () => renderList('mine'));
document.getElementById('viewAll').addEventListener('click', () => renderList('all'));
document.getElementById('analyticsBtn').addEventListener('click', () => renderList('analytics'));

function renderList(which) {
  listArea.innerHTML = '';
  if (which === 'analytics') {
    renderAnalytics();
    return;
  }
  let tickets = DB.tickets.slice().sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  if (which === 'mine' || currentUser.role === 'student')
    tickets = tickets.filter(t => t.createdBy === currentUser.email);
  if (tickets.length === 0) {
    listArea.innerHTML = '<div class="card"><div class="muted">No tickets to show</div></div>';
    return;
  }
  tickets.forEach(t => {
    const div = document.createElement('div');
    div.className = 'ticket';
    div.innerHTML = `
      <div style="width:72px;text-align:center">
        <div class="tag ${t.priority === 'high' ? 'high' : t.priority === 'med' ? 'med' : 'low'}">${t.priority.toUpperCase()}</div>
        <div style="margin-top:8px;font-size:12px;color:var(--muted)">${t.category}</div>
      </div>
      <div class="meta">
        <div style="display:flex;justify-content:space-between;align-items:center">
          <div>
            <strong>${t.title}</strong> <span style="color:var(--muted);font-size:12px"> — ${t.id}</span>
            <div style="color:var(--muted);font-size:13px;margin-top:6px">${t.desc.slice(0,240)}</div>
            <div class="muted" style="font-size:12px;margin-top:6px">By: ${t.createdBy} · ${new Date(t.createdAt).toLocaleString()}</div>
          </div>
          <div style="text-align:right">
            <div class="status ${t.status === 'Pending' ? 'pending' : t.status === 'In Progress' ? 'progress' : 'resolved'}">${t.status}</div>
            <div style="margin-top:6px;color:var(--muted);font-size:12px">${t.assignedTo || '—'}</div>
          </div>
        </div>
    `;
    const actions = document.createElement('div');
    actions.style.marginTop = '8px';
    const viewBtn = document.createElement('button');
    viewBtn.className = 'btn small ghost';
    viewBtn.innerText = 'View Details';
    viewBtn.addEventListener('click', () => openDetails(t.id));
    actions.appendChild(viewBtn);

    if (['warden', 'maintenance', 'admin'].includes(currentUser.role)) {
      const assignBtn = document.createElement('button');
      assignBtn.className = 'btn small';
      assignBtn.innerText = 'Assign to me';
      assignBtn.addEventListener('click', () => {
        assignTicket(t.id, currentUser.email);
      });
      actions.appendChild(assignBtn);

      const progBtn = document.createElement('button');
      progBtn.className = 'btn small ghost';
      progBtn.innerText = 'Mark In Progress';
      progBtn.addEventListener('click', () => updateStatus(t.id, 'In Progress'));
      actions.appendChild(progBtn);

      const resBtn = document.createElement('button');
      resBtn.className = 'btn small';
      resBtn.innerText = 'Resolve';
      resBtn.addEventListener('click', () => resolveTicket(t.id));
      actions.appendChild(resBtn);
    }

    if (t.status === 'Resolved' && currentUser.email === t.createdBy) {
      const rateBtn = document.createElement('button');
      rateBtn.className = 'btn small ghost';
      rateBtn.innerText = 'Rate/Feedback';
      rateBtn.addEventListener('click', () => openRating(t.id));
      actions.appendChild(rateBtn);
    }

    div.appendChild(actions);
    listArea.appendChild(div);
  });
}

function openDetails(id) {
  const t = DB.tickets.find(x => x.id === id);
  if (!t) return;
  const modal = document.createElement('div');
  modal.className = 'card';
  modal.style.position = 'relative';
  modal.innerHTML = `
    <h3 style="margin-top:0">${t.title} · <small style='color:var(--muted)'>${t.id}</small></h3>
    <div class='muted'>Category: ${t.category} · Priority: ${t.priority}</div>
    <p style='margin-top:8px'>${t.desc}</p>
    <div class='muted' style='font-size:13px'>Created: ${new Date(t.createdAt).toLocaleString()} · By: ${t.createdBy}</div>
    <div style='margin-top:12px'>
      <strong>History</strong>
      <div style='margin-top:6px'>${t.history
        .map(
          h =>
            `<div class='muted' style='font-size:13px'>${new Date(h.at).toLocaleString()} — ${h.by} — ${h.action}</div>`
        )
        .join('')}</div>
    </div>
  `;
  if (t.attachments && t.attachments.length) {
    const img = document.createElement('img');
    img.src = t.attachments[0].data;
    img.style.maxWidth = '100%';
    img.style.marginTop = '12px';
    img.style.borderRadius = '10px';
    modal.appendChild(img);
  }
  const actions = document.createElement('div');
  actions.style.marginTop = '12px';
  const close = document.createElement('button');
  close.className = 'btn ghost small';
  close.innerText = 'Close';
  close.addEventListener('click', () => {
    renderList(currentUser.role === 'student' ? 'mine' : 'all');
  });
  actions.appendChild(close);

  if (['warden', 'maintenance', 'admin'].includes(currentUser.role)) {
    const assBtn = document.createElement('button');
    assBtn.className = 'btn small';
    assBtn.innerText = 'Assign to me';
    assBtn.addEventListener('click', () => assignTicket(t.id, currentUser.email));
    actions.appendChild(assBtn);
    const prog = document.createElement('button');
    prog.className = 'btn small ghost';
    prog.innerText = 'In Progress';
    prog.addEventListener('click', () => updateStatus(t.id, 'In Progress'));
    const res = document.createElement('button');
    res.className = 'btn small';
    res.innerText = 'Resolve';
    res.addEventListener('click', () => resolveTicket(t.id));
    actions.appendChild(prog);
    actions.appendChild(res);
  }

  modal.appendChild(actions);
  listArea.innerHTML = '';
  listArea.appendChild(modal);
}

function assignTicket(id, email) {
  const t = DB.tickets.find(x => x.id === id);
  if (!t) return;
  t.assignedTo = email;
  t.history.push({ at: nowISO(), by: currentUser.email, action: 'Assigned to ' + email });
  saveDB(DB);
  alert('Assigned');
  renderList(currentUser.role === 'student' ? 'mine' : 'all');
  refreshPanel();
}
function updateStatus(id, status) {
  const t = DB.tickets.find(x => x.id === id);
  if (!t) return;
  t.status = status;
  t.history.push({ at: nowISO(), by: currentUser.email, action: 'Status: ' + status });
  saveDB(DB);
  alert('Status updated');
  renderList(currentUser.role === 'student' ? 'mine' : 'all');
  refreshPanel();
}
function resolveTicket(id) {
  const t = DB.tickets.find(x => x.id === id);
  if (!t) return;
  t.status = 'Resolved';
  t.resolvedAt = nowISO();
  t.history.push({ at: nowISO(), by: currentUser.email, action: 'Resolved' });
  saveDB(DB);
  alert('Marked Resolved');
  renderList(currentUser.role === 'student' ? 'mine' : 'all');
  refreshPanel();
}

function openRating(id) {
  const t = DB.tickets.find(x => x.id === id);
  if (!t) return;
  const score = prompt('Rate resolution 1-5 (5 best) — optional');
  if (!score) return;
  t.rating = parseInt(score.slice(0, 1)) || null;
  t.history.push({ at: nowISO(), by: currentUser.email, action: 'Rated ' + t.rating });
  saveDB(DB);
  alert('Thanks for feedback');
  renderList('mine');
  refreshPanel();
}

/* -------------------- Analytics / Panel -------------------- */
function refreshPanel() {
  const total = DB.tickets.length;
  const open = DB.tickets.filter(t => t.status === 'Pending').length;
  const prog = DB.tickets.filter(t => t.status === 'In Progress').length;
  const res = DB.tickets.filter(t => t.status === 'Resolved').length;
  document.getElementById('totalTickets').innerText = total;
  document.getElementById('countOpen').innerText = open;
  document.getElementById('countProg').innerText = prog;
  document.getElementById('countRes').innerText = res;
  renderCategoryChart();
}

function renderAnalytics() {
  listArea.innerHTML = '';
  const c = document.createElement('div');
  c.className = 'card';
  c.innerHTML = `<h3 style='margin-top:0'>Analytics & Reports</h3><div class='muted'>Breakdown by category, priority, average resolution time</div>`;
  const resolved = DB.tickets.filter(t => t.resolvedAt);
  let avgHours = 0;
  if (resolved.length) {
    const secs = resolved.reduce((acc, t) => acc + (new Date(t.resolvedAt) - new Date(t.createdAt)) / 1000, 0);
    avgHours = Math.round((secs / resolved.length) / 3600);
  }
  c.innerHTML += `<div style='margin-top:12px' class='muted'>Average resolution: <strong>${avgHours} hours</strong></div>`;
  const byCat = {};
  DB.tickets.forEach(t => {
    byCat[t.category] = (byCat[t.category] || 0) + 1;
  });
  const rows = Object.entries(byCat)
    .sort((a, b) => b[1] - a[1])
    .map(r => `<div style='display:flex;justify-content:space-between;margin-top:8px'><div>${r[0]}</div><div class='muted'>${r[1]}</div></div>`)
    .join('');
  c.innerHTML += `<div style='margin-top:12px'><strong>Top categories</strong>${rows || '<div class="muted">—</div>'}</div>`;
  listArea.appendChild(c);
}

function renderCategoryChart() {
  const canvas = document.getElementById('catChart');
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const cats = {};
  DB.tickets.forEach(t => (cats[t.category] = (cats[t.category] || 0) + 1));
  const labels = Object.keys(cats);
  const vals = Object.values(cats);
  const total = vals.reduce((a, b) => a + b, 0) || 1;
  let start = -Math.PI / 2;
  labels.forEach((lab, i) => {
    const slice = (vals[i] / total) * (Math.PI * 2);
    ctx.beginPath();
    ctx.moveTo(150, 75);
    ctx.arc(150, 75, 60, start, start + slice);
    ctx.closePath();
    const palette = ['#7c5cff', '#34d399', '#f59e0b', '#10b981', '#fb7185', '#60a5fa'];
    ctx.fillStyle = palette[i % palette.length];
    ctx.fill();
    start += slice;
  });
  ctx.font = '12px Inter';
  labels.forEach((lab, i) => {
    ctx.fillStyle = '#e6eef8';
    ctx.fillText(lab + ' (' + vals[i] + ')', 10, 180 + i * 18);
  });
}

// boot
refreshPanel();