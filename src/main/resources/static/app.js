const $ = id => document.getElementById(id);
const val = id => $(id).value.trim();
const esc = t => String(t).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const show = t => { $('msg').textContent = t; $('msg').classList.toggle('d-none', !t); };
const theme = t => document.documentElement.dataset.bsTheme = t;
theme(localStorage.getItem('theme') || 'light');
let data = null, clock;

async function post(url, body) {
  const c = await (await fetch('/api/csrf')).json();
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json', [c.header]: c.token }, body: JSON.stringify(body || {}) });
  show(r.ok ? '' : 'Request failed (' + r.status + '). Check the details.');
  return r.ok;
}
async function load() {
  const r = await fetch('/api/me');
  data = r.ok ? await r.json() : null;
  render();
}
function render() {
  const hash = location.hash.slice(1) || 'dash';
  let page = hash.startsWith('goal-') ? 'dash' : hash;
  if (!data && page !== 'help') page = 'auth';
  else if (data && !data.account && page !== 'help') page = 'account';
  else if (page === 'auth' || !$(page)) page = 'dash';
  document.querySelectorAll('.page').forEach(s => s.classList.toggle('d-none', s.id !== page));
  $('menu').classList.toggle('d-none', !data);
  $('logout').classList.toggle('d-none', !data);
  if (!data) return;
  const open = data.goals.find(g => 'goal-' + g.id === hash);
  $('hello').textContent = data.name + ': ₹' + data.goals.reduce((a, g) => a + g.saved, 0) + ' saved';
  $('acc').textContent = data.account || 'No account details yet';
  $('goals').innerHTML = (open ? [open] : data.goals).map(g => {
    const p = Math.min(100, g.saved / g.target * 100);
    const b = (a, label) => `<button class="btn m-1" data-a="${a}" data-id="${g.id}">${label}</button>`;
    return `<div class="${open ? 'col-12' : 'col-md-6'}"><div class="card card-body"><h3>${esc(g.name)}</h3>${art(g.type, p)}
      <p>${p.toFixed(1)}%: ₹${g.saved} of ₹${g.target}</p><input class="form-control" type="number" placeholder="Amount ₹">
      <div>${b('save', 'Save amount')}${b('day', 'Daily ₹' + (g.days + 1))}${b('view', 'View')}${g.saved >= g.target ? b('withdraw', 'Withdraw') : ''}${b('pause', g.paused ? 'Resume' : 'Pause')}${b('autopay', g.autopay ? 'Cancel AutoPay' : 'Enable AutoPay')}</div></div></div>`;
  }).join('');
  const on = data.goals.filter(g => g.autopay);
  $('auto').innerHTML = on.map(g => `<div class="card card-body mb-2"><b>${esc(g.name)}</b>
    <p>Pending: ${[1, 2, 3].map(n => 'Day ' + (g.days + n) + ' ₹' + (g.days + n)).join(', ')}</p>
    <div><button class="btn" data-a="day" data-id="${g.id}">Pay next (simulated)</button> <button class="btn" data-a="autopay" data-id="${g.id}">Cancel AutoPay</button></div></div>`).join('')
    || '<p>No active AutoPay. Enable it on a goal in the Dashboard.</p>';
  $('history').innerHTML = data.history.map(t => `<li class="list-group-item">${new Date(t.at).toLocaleString()}: ${esc(t.text)}</li>`).join('');
}
document.querySelector('main').addEventListener('click', async e => {
  const btn = e.target.closest('button[data-a]');
  if (!btn) return;
  const { a, id } = btn.dataset;
  if (a === 'view') { location.hash = 'goal-' + id; return; }
    let body = a === 'save' ? { amount: +btn.closest('.card').querySelector('input').value } : {};
  if (a === 'withdraw') {
    if (!confirm('Request withdrawal? This is a demo: no money moves and approval is not guaranteed.')) return;
    const goal = data.goals.find(g => g.id === +id);
    body = { amount: goal.saved, reason: 'Goal completed', accepted: true };
  }
  if (await post(`/api/goals/${id}/${a}`, body)) load();
});
const form = ids => Object.fromEntries(ids.map(k => [k, val(k)]));
$('send').onclick = async () => {
  if (!await post('/api/otp', { mobile: val('mobile') })) return;
  let left = 60; clearInterval(clock);
  clock = setInterval(() => { $('timer').textContent = --left > 0 ? 'OTP expires in ' + left + 's' : 'OTP expired. Send again.'; if (left <= 0) clearInterval(clock); }, 1000);
};
$('login').onclick = async () => { if (await post('/api/login', form(['mobile', 'otp']))) load(); };
$('register').onclick = async () => {
  if (await post('/api/register', { ...form(['name', 'mobile', 'email', 'password', 'otp']), accepted: $('accepted').checked })) load();
};
$('saveAcc').onclick = async () => {
  const body = form(['source', 'holder', 'number', 'ifsc', 'bankName', 'branch', 'kind']);
  body.ifsc = body.ifsc.toUpperCase();
  if (await post('/api/account', body)) { $('number').value = ''; location.hash = 'dash'; load(); }
};
$('add').onclick = async () => { if (await post('/api/goals', { name: val('gname'), type: val('gtype'), target: +val('gtarget') })) load(); };
$('theme').onclick = () => { const t = document.documentElement.dataset.bsTheme === 'dark' ? 'light' : 'dark'; localStorage.setItem('theme', t); theme(t); };
$('back').onclick = () => history.back();
$('logout').onclick = async () => { await post('/logout'); location.hash = ''; location.reload(); };
window.onhashchange = () => { show(''); render(); };
load();
$('holder').autocomplete = 'off'; $('number').autocomplete = 'new-password';