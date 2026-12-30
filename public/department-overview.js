(()=> {
  const host = document.getElementById("departmentOverview");
  if (!host) return;
  const api = "https://jarvis-core-api.felipepassos018.workers.dev";
  const labels = {
    idle: "Em espera", running: "Executando", succeeded: "Último ciclo concluído",
    error: "Falha no último ciclo", "waiting-for-first-cycle": "Aguardando primeiro ciclo",
    queued: "Na fila", failed: "Falhou", needs_approval: "Aguardando sua aprovação"
  };
  const date = value => {
    if (!value) return "ainda não executado";
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? "data indisponível" : parsed.toLocaleString("pt-BR");
  };
  const make = (tag, className, value) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (value !== undefined) node.textContent = value;
    return node;
  };
  function showError(message) {
    const card = make("div", "stat");
    card.append(make("b", "", "STATUS NÃO DISPONÍVEL"));
    card.append(make("span", "", message + " • as equipes continuam independentes desta tela."));
    host.replaceChildren(card);
  }
  async function refresh() {
    try {
      let key = "";
      try { key = sessionStorage.getItem("jarvis_access_key_session") || ""; } catch {}
      const headers = key ? { Authorization: "Bearer " + key } : {};
      const [statusResponse, tasksResponse] = await Promise.all([
        fetch(api + "/departments/status", { headers, cache: "no-store" }),
        fetch(api + "/departments/tasks", { headers, cache: "no-store" })
      ]);
      if (!statusResponse.ok || !tasksResponse.ok) {
        const code = !statusResponse.ok ? statusResponse.status : tasksResponse.status;
        throw new Error(code === 401 ? "Autenticação necessária" : "Servidor respondeu HTTP " + code);
      }
      const status = await statusResponse.json();
      const taskData = await tasksResponse.json();
      const tasks = Array.isArray(taskData.tasks) ? taskData.tasks : [];
      const teams = Object.values(status.departments || {});
      if (!teams.length) throw new Error("Equipes ainda não registradas");
      host.replaceChildren();
      teams.forEach(team => {
        const own = tasks.filter(task => task.department_id === team.id);
        const latest = own.find(task => task.status === "succeeded" && task.result);
        const approvals = own.filter(task => task.status === "needs_approval").length;
        const queued = own.filter(task => task.status === "queued").length;
        const running = own.filter(task => task.status === "running").length;
        const failed = own.filter(task => task.status === "failed").length;
        const card = make("article", "stat");
        card.append(make("b", "", team.label || team.id));
        card.append(make("span", "", (labels[team.status] || team.status || "Sem registro") +
          " • último sinal: " + date(team.lastTickAt)));
        card.append(make("span", "", queued + " na fila • " + running + " executando • " +
          failed + " falhas • " + approvals + " aguardando aprovação"));
        if (latest) {
          card.append(make("span", "", "Último relatório: " + date(latest.completed_at || latest.updated_at)));
          const result = make("pre", "department-result", latest.result.slice(0, 1800));
          result.style.cssText = "white-space:pre-wrap;overflow-wrap:anywhere;max-height:220px;overflow:auto;margin:8px 0 0;padding:10px;border:1px solid #75f0c433;border-radius:9px;color:#c9e4f1;font:11px/1.5 -apple-system,BlinkMacSystemFont,sans-serif";
          card.append(result);
        } else {
          card.append(make("span", "", "Ainda não há relatório concluído registrado."));
        }
        host.append(card);
      });
      const approvals = tasks.filter(task => task.status === "needs_approval").length;
      const footer = make("div", "statusline", approvals
        ? approvals + " item(ns) aguardando sua aprovação na fila."
        : "Nenhuma aprovação pendente registrada neste momento.");
      host.append(footer);
    } catch (error) {
      showError(error && error.message ? error.message : "Falha ao consultar o servidor");
    }
  }
  refresh();
  setInterval(refresh, 60000);
})();