(() => {
  "use strict";

  const toast = document.getElementById("toast");
  let timer = 0;

  function showToast(message) {
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("show");
    window.clearTimeout(timer);
    timer = window.setTimeout(() => toast.classList.remove("show"), 1600);
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch (error) {
      const area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      let ok = false;
      try {
        ok = document.execCommand("copy");
      } catch (copyError) {
        ok = false;
      }
      area.remove();
      return ok;
    }
  }

  document.addEventListener("click", async (event) => {
    const target = event.target.closest("[data-copy]");
    if (!target) return;
    const value = target.getAttribute("data-copy") || "acovia.net";
    const ok = await copyText(value);
    showToast(ok ? `已复制 ${value}` : "复制失败，请手动选择地址");
  });

  /* server status ------------------------------------------------------- */

  const STATUS_URL = "http://calc.acovia.net:3080/api/status";
  const statusCard = document.querySelector("[data-server-status]");

  function setStatus(state, online, max, players) {
    if (!statusCard) return;

    const onlineEl = statusCard.querySelector("[data-status-online]");
    const maxEl = statusCard.querySelector("[data-status-max]");
    const meterEl = statusCard.querySelector("[data-status-meter]");
    const meter = meterEl.closest(".status-meter");
    const showMeter = state === "online" && max > 0;

    statusCard.dataset.state = state;
    statusCard.querySelector("[data-status-state]").textContent = state === "online" ? "在线" : "状态不可用";
    onlineEl.textContent = online;
    maxEl.textContent = max > 0 ? `/ ${max}` : "";
    maxEl.hidden = max <= 0;
    if (meter) meter.hidden = !showMeter;
    meterEl.style.width = showMeter ? `${Math.min(100, (Number(online) / max) * 100)}%` : "0";
    statusCard.querySelector("[data-status-players]").textContent = players;
  }

  async function refreshStatus() {
    if (!statusCard) return;

    try {
      const response = await fetch(STATUS_URL, { cache: "no-store" });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);

      const data = await response.json();
      const online = Number(data.online);
      if (!Number.isFinite(online)) throw new Error("invalid online count");

      const max = Number(data.max);
      const players = Array.isArray(data.players)
        ? data.players.map((player) => player && player.name).filter(Boolean)
        : [];
      const description = players.length > 0
        ? players.join("、")
        : online > 0 ? "部分玩家未公开" : "暂无玩家在线";

      setStatus("online", String(online), Number.isFinite(max) && max > 0 ? max : 0, description);
    } catch (error) {
      setStatus("offline", "#", 0, "暂时无法获取服务器状态");
    }
  }

  refreshStatus();
  window.setInterval(refreshStatus, 30000);
})();
