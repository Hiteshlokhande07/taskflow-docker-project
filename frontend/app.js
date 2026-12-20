const $ = (id) => document.getElementById(id);
let tasks = [];
$("today").textContent = new Intl.DateTimeFormat("en", { weekday:"short", month:"short", day:"numeric" }).format(new Date());

function toast(message) {
  $("toast").textContent = message;
  $("toast").classList.add("show");
  setTimeout(() => $("toast").classList.remove("show"), 2400);
}
async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: {"Content-Type":"application/json"},
    ...options
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
  return data;
}
async function loadTasks() {
  try {
    tasks = await api("/api/tasks");
    render();
  } catch (error) {
    $("tasks").innerHTML = `<div class="empty"><div class="empty-symbol">!</div><strong>Could not load tasks</strong><p>${escapeHtml(error.message)}. Check that the API and database containers are running.</p></div>`;
  }
}
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function render() {
  $("total-count").textContent = tasks.length;
  $("progress-count").textContent = tasks.filter(t => t.status === "In Progress").length;
  $("completed-count").textContent = tasks.filter(t => t.status === "Completed").length;
  $("pending-count").textContent = tasks.filter(t => t.status === "Pending").length;
  const query = $("search").value.toLowerCase();
  const filter = $("filter").value;
  const visible = tasks.filter(t =>
    (filter === "All" || t.status === filter) &&
    (t.title.toLowerCase().includes(query) || (t.description || "").toLowerCase().includes(query))
  );
  $("task-total").textContent = `${visible.length} of ${tasks.length} tasks`;
  if (!visible.length) {
    $("tasks").innerHTML = `<div class="empty"><div class="empty-symbol">✦</div><strong>${tasks.length ? "No matching tasks" : "Your canvas is clear"}</strong><p>${tasks.length ? "Try another search or filter." : "Create your first task and build some momentum."}</p></div>`;
    return;
  }
  $("tasks").innerHTML = visible.map(t => `
    <div class="task-row">
      <div><div class="task-name">${escapeHtml(t.title)}</div><div class="task-desc">${escapeHtml(t.description || "No description added")}</div></div>
      <div><span class="pill priority-${t.priority}">${t.priority}</span></div>
      <div><span class="pill status-${t.status.replaceAll(" ","-")}">${t.status}</span></div>
      <div class="row-actions">
        <button class="icon-btn" title="Change status" aria-label="Change status" data-cycle="${t.id}">↻</button>
        <button class="icon-btn" title="Delete task" aria-label="Delete task" data-delete="${t.id}">×</button>
      </div>
    </div>`).join("");
}
$("tasks").addEventListener("click", async event => {
  const cycle = event.target.closest("[data-cycle]");
  const del = event.target.closest("[data-delete]");
  try {
    if (cycle) {
      const task = tasks.find(t => t.id === Number(cycle.dataset.cycle));
      const order = ["Pending","In Progress","Completed"];
      const status = order[(order.indexOf(task.status) + 1) % order.length];
      await api(`/api/tasks/${task.id}`, {method:"PATCH", body:JSON.stringify({status})});
      await loadTasks(); toast(`Moved to ${status}`);
    }
    if (del) {
      await api(`/api/tasks/${del.dataset.delete}`, {method:"DELETE"});
      await loadTasks(); toast("Task deleted");
    }
  } catch (error) { toast(error.message); }
});
function closeModal() { $("modal").classList.remove("show"); $("task-form").reset(); $("form-error").textContent = ""; }
$("open-modal").onclick = () => $("modal").classList.add("show");
$("close-modal").onclick = closeModal;
$("cancel-modal").onclick = closeModal;
$("modal").addEventListener("click", e => { if (e.target === $("modal")) closeModal(); });
$("task-form").addEventListener("submit", async e => {
  e.preventDefault();
  $("form-error").textContent = "";
  try {
    await api("/api/tasks", {method:"POST", body:JSON.stringify({
      title:$("task-title").value, description:$("task-description").value, priority:$("task-priority").value
    })});
    closeModal(); await loadTasks(); toast("Your task has been created");
  } catch (error) { $("form-error").textContent = error.message; }
});
$("search").addEventListener("input", render);
$("filter").addEventListener("change", render);
$("refresh-btn").onclick = loadTasks;
loadTasks();
