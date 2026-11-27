const $ = s => document.querySelector(s);
const peso = new Intl.NumberFormat("en-PH", {style: "currency", currency: "PHP"});
let user = null, data = {budgets: {}, expenses: []}, photoData = "";

function load(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { toast("Storage is full. Delete some photos and try again."); return false; } }
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c])); }
let tt; function toast(m) { const t = $("#toast"); t.textContent = m; t.classList.remove("hide"); clearTimeout(tt); tt = setTimeout(() => t.classList.add("hide"), 2600); }
function today() { const d = new Date(); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
async function hash(p) {
  try { const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(p)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, "0")).join(""); }
  catch (e) { return btoa(unescape(encodeURIComponent(p))); }
}

/* ---------- auth ---------- */
function setTab(login) {
  $("#loginForm").classList.toggle("hide", !login); $("#signupForm").classList.toggle("hide", login);
  $("#tabLogin").setAttribute("aria-selected", login); $("#tabSignup").setAttribute("aria-selected", !login);
  $("#authErr").textContent = "";
}
$("#tabLogin").onclick = () => setTab(true);
$("#tabSignup").onclick = () => setTab(false);

$("#suBtn").onclick = async () => {
  const name = $("#suName").value.trim(), email = $("#suEmail").value.trim().toLowerCase(), p = $("#suPass").value, p2 = $("#suPass2").value, err = $("#authErr");
  if (!name || !email) return err.textContent = "Enter your name and email.";
  if (!/^\S+@\S+\.\S+$/.test(email)) return err.textContent = "Enter a valid email address.";
  if (p.length < 6) return err.textContent = "Password must be at least 6 characters.";
  if (p !== p2) return err.textContent = "Passwords do not match.";
  const users = load("pl_users", {});
  if (users[email]) return err.textContent = "That email already has an account. Log in instead.";
  users[email] = {name, pass: await hash(p)};
  if (!save("pl_users", users)) return;
  save("pl_session", email); enter(email);
};
$("#liBtn").onclick = async () => {
  const email = $("#liEmail").value.trim().toLowerCase(), p = $("#liPass").value, users = load("pl_users", {});
  if (!users[email] || users[email].pass !== await hash(p)) return $("#authErr").textContent = "Email or password is incorrect.";
  save("pl_session", email); enter(email);
};
["liPass", "liEmail"].forEach(id => $("#" + id).addEventListener("keydown", e => { if (e.key === "Enter") $("#liBtn").click(); }));
$("#logout").onclick = () => { save("pl_session", ""); user = null; $("#app").classList.add("hide"); $("#auth").classList.remove("hide"); $("#liPass").value = ""; setTab(true); };

function enter(email) {
  const users = load("pl_users", {});
  if (!users[email]) return;
  user = email; data = load("pl_data_" + email, {budgets: {}, expenses: []});
  $("#whoName").textContent = users[email].name;
  $("#auth").classList.add("hide"); $("#app").classList.remove("hide");
  $("#month").value = today().slice(0, 7); $("#date").value = today();
  $("#authErr").textContent = ""; render();
}
const persist = () => save("pl_data_" + user, data);

/* ---------- photos ---------- */
function compress(file) {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => {
      const i = new Image();
      i.onload = () => {
        const s = Math.min(1, 900 / Math.max(i.width, i.height)), c = document.createElement("canvas");
        c.width = Math.round(i.width * s); c.height = Math.round(i.height * s);
        c.getContext("2d").drawImage(i, 0, 0, c.width, c.height);
        res(c.toDataURL("image/jpeg", 0.7));
      };
      i.onerror = rej; i.src = r.result;
    };
    r.onerror = rej; r.readAsDataURL(file);
  });
}
$("#photo").onchange = async e => {
  const f = e.target.files[0], pv = $("#preview");
  if (!f) { photoData = ""; pv.classList.add("hide"); return; }
  try { photoData = await compress(f); pv.src = photoData; pv.classList.remove("hide"); }
  catch (er) { photoData = ""; $("#addErr").textContent = "Could not read that image. Try a JPG or PNG."; }
};

/* ---------- expenses & budget ---------- */
$("#addBtn").onclick = () => {
  const title = $("#title").value.trim(), amount = parseFloat($("#amount").value), date = $("#date").value, err = $("#addErr");
  err.textContent = "";
  if (!title) return err.textContent = "Enter what you bought.";
  if (!(amount > 0)) return err.textContent = "Enter an amount greater than 0.";
  if (!date) return err.textContent = "Pick a date.";
  data.expenses.push({id: Date.now(), title, amount, date, cat: $("#cat").value, photo: photoData});
  if (!persist()) { data.expenses.pop(); return; }
  $("#title").value = ""; $("#amount").value = ""; $("#photo").value = ""; photoData = ""; $("#preview").classList.add("hide");
  $("#month").value = date.slice(0, 7);
  toast("Expense added"); render();
};
$("#saveBudget").onclick = () => {
  const v = parseFloat($("#budget").value), m = $("#month").value;
  if (!m) return toast("Pick a month first.");
  if (isNaN(v) || v < 0) return toast("Enter a budget of 0 or more.");
  data.budgets[m] = v; if (persist()) { toast("Budget saved"); render(); }
};
$("#month").onchange = render;
$("#list").onclick = e => {
  const id = +e.target.dataset.del, ph = e.target.dataset.photo;
  if (id) { if (!confirm("Delete this expense?")) return; data.expenses = data.expenses.filter(x => x.id !== id); persist(); toast("Expense deleted"); render(); }
  if (ph) { const x = data.expenses.find(x => x.id === +ph); if (x && x.photo) { $("#viewerImg").src = x.photo; $("#viewer").classList.remove("hide"); } }
};
$("#viewer").onclick = () => $("#viewer").classList.add("hide");
document.addEventListener("keydown", e => { if (e.key === "Escape") $("#viewer").classList.add("hide"); });

function render() {
  const m = $("#month").value || today().slice(0, 7);
  const items = data.expenses.filter(x => x.date.startsWith(m)).sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  const spent = items.reduce((s, x) => s + x.amount, 0), has = m in data.budgets, bud = data.budgets[m] || 0;
  $("#budget").value = has ? bud : "";
  $("#spentTxt").textContent = "Spent " + peso.format(spent);
  $("#budgetTxt").textContent = has ? "Budget " + peso.format(bud) : "No budget set";
  const fill = $("#barFill"), st = $("#status");
  if (!has) { $("#heroLabel").textContent = "Spent this month"; $("#heroAmt").textContent = peso.format(spent); fill.style.width = "0"; fill.className = ""; st.textContent = "Set a monthly budget to see how much you have left."; st.style.color = "var(--mute)"; }
  else {
    const left = bud - spent, pct = bud > 0 ? Math.min(100, spent / bud * 100) : 100;
    $("#heroLabel").textContent = left >= 0 ? "Left to spend" : "Over budget by";
    $("#heroAmt").textContent = peso.format(Math.abs(left));
    fill.style.width = pct + "%"; fill.className = pct >= 100 ? "bad" : pct >= 80 ? "warn" : "";
    if (spent > bud) { st.textContent = "You went over your budget. Slow down on spending this month."; st.style.color = "var(--bad)"; }
    else if (pct >= 80) { st.textContent = "Careful: you have used " + Math.round(pct) + "% of your budget."; st.style.color = "var(--warn)"; }
    else { st.textContent = "You are on track. " + Math.round(pct) + "% of your budget used."; st.style.color = "var(--ok)"; }
  }
  const totals = {}; items.forEach(x => totals[x.cat] = (totals[x.cat] || 0) + x.amount);
  const rows = Object.entries(totals).sort((a, b) => b[1] - a[1]);
  $("#cats").innerHTML = rows.length ? rows.map(([c, v]) => `<div class="cat"><span>${esc(c)}</span><div class="bar"><i style="width:${v / spent * 100}%;background:var(--acc)"></i></div><b>${peso.format(v)}</b></div>`).join("") : '<div class="empty">No expenses this month yet.</div>';
  $("#count").textContent = items.length + (items.length === 1 ? " expense" : " expenses");
  $("#list").innerHTML = items.length ? items.map(x => `<div class="item">
    ${x.photo ? `<img class="thumb" src="${x.photo}" alt="Photo for ${esc(x.title)}" data-photo="${x.id}">` : '<div class="thumb none">No photo</div>'}
    <div class="info"><strong>${esc(x.title)}</strong><small>${esc(x.cat)} · ${new Date(x.date + "T00:00").toLocaleDateString("en-PH", {month: "short", day: "numeric", year: "numeric"})}</small></div>
    <div class="amt">${peso.format(x.amount)}</div>
    <button class="btn ghost sm" data-del="${x.id}" aria-label="Delete ${esc(x.title)}">Delete</button></div>`).join("") : '<div class="empty">Nothing recorded for this month. Add your first expense.</div>';
}

const s = load("pl_session", "");
if (s) enter(s);
