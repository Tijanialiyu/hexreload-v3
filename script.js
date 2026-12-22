
/* ==========================================================
   HEXRELOAD V3.0
   HEXWHISPER SYSTEMS
   CORE DASHBOARD ENGINE
   ========================================================== */

"use strict";

/* 01. APPLICATION CONFIGURATION */

const HEXRELOAD = {
  version: "3.0.0",
  storageKey: "hexreload_v3_websites",
  activityKey: "hexreload_v3_activity",
  tickRate: 1000,
  maxActivity: 100,

  websites: [],
  activity: [],
  activePage: "dashboard",
  countdownTimer: null
};

/* 02. DOM HELPERS */

const $ = selector => document.querySelector(selector);

const createElement = (tag, className, text) => {
  const element = document.createElement(tag);

  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;

  return element;
};

const escapeHTML = value =>
  String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[char]);

/* 03. SAFE STORAGE */

function saveWebsites() {
  try {
    localStorage.setItem(
      HEXRELOAD.storageKey,
      JSON.stringify(HEXRELOAD.websites)
    );
  } catch (error) {
    console.error("Website storage error:", error);
    notify("Could not save website settings.");
  }
}

function saveActivity() {
  try {
    localStorage.setItem(
      HEXRELOAD.activityKey,
      JSON.stringify(HEXRELOAD.activity)
    );
  } catch (error) {
    console.error("Activity storage error:", error);
  }
}

function loadStorage() {
  try {
    const websites = JSON.parse(
      localStorage.getItem(HEXRELOAD.storageKey) || "[]"
    );

    const activity = JSON.parse(
      localStorage.getItem(HEXRELOAD.activityKey) || "[]"
    );

    HEXRELOAD.websites = Array.isArray(websites)
      ? websites.filter(isValidWebsite)
      : [];

    HEXRELOAD.activity = Array.isArray(activity)
      ? activity.slice(0, HEXRELOAD.maxActivity)
      : [];

  } catch (error) {
    console.error("Storage loading error:", error);
    HEXRELOAD.websites = [];
    HEXRELOAD.activity = [];
  }
}

function isValidWebsite(site) {
  return site &&
    typeof site.id === "string" &&
    typeof site.name === "string" &&
    typeof site.url === "string" &&
    Number.isFinite(site.interval) &&
    site.interval >= 60;
}

/* 04. NOTIFICATION SYSTEM */

function notify(message) {
  let toast = $("#hex-toast");

  if (!toast) {
    toast = createElement("div");
    toast.id = "hex-toast";

    Object.assign(toast.style, {
      position: "fixed",
      bottom: "22px",
      left: "50%",
      transform: "translateX(-50%)",
      padding: "13px 19px",
      background: "#101d2b",
      color: "#00ff88",
      border: "1px solid #00ff88",
      borderRadius: "10px",
      fontSize: "12px",
      zIndex: "9999",
      boxShadow: "0 0 20px rgba(0,255,136,.2)",
      maxWidth: "90%",
      textAlign: "center"
    });

    document.body.appendChild(toast);
  }

  toast.textContent = message;
  toast.style.display = "block";

  clearTimeout(notify.timer);

  notify.timer = setTimeout(() => {
    toast.style.display = "none";
  }, 3000);
}

/* 05. ACTIVITY LOGGING */

function logActivity(message, type = "info") {
  HEXRELOAD.activity.unshift({
    id: crypto.randomUUID(),
    message,
    type,
    timestamp: Date.now()
  });

  HEXRELOAD.activity =
    HEXRELOAD.activity.slice(0, HEXRELOAD.maxActivity);

  saveActivity();
  renderActivity();
}

/* 06. WEBSITE VALIDATION */

function validateURL(value) {
  try {
    const url = new URL(value);

    if (!["http:", "https:"].includes(url.protocol)) {
      return false;
    }

    if (url.username || url.password) {
      return false;
    }

    return true;

  } catch {
    return false;
  }
}

/* 07. ADD WEBSITE */

function addWebsite() {
  const name = prompt("Enter website name:");

  if (name === null) return;

  if (!name.trim()) {
    notify("Website name is required.");
    return;
  }

  const url = prompt("Enter complete website URL:");

  if (url === null) return;

  if (!validateURL(url.trim())) {
    notify("Enter a valid HTTP or HTTPS URL.");
    return;
  }

  const intervalInput = prompt(
    "Checking interval in seconds (minimum 60):",
    "300"
  );

  if (intervalInput === null) return;

  const interval = Number(intervalInput);

  if (
    !Number.isSafeInteger(interval) ||
    interval < 60
  ) {
    notify("Interval must be at least 60 seconds.");
    return;
  }

  const site = {
    id: crypto.randomUUID(),
    name: name.trim(),
    url: url.trim(),
    interval,
    enabled: false,
    createdAt: Date.now(),
    nextCheckAt: null,
    lastCheckAt: null,
    status: "paused"
  };

  HEXRELOAD.websites.push(site);

  saveWebsites();
  renderAll();

  logActivity(`Website added: ${site.name}`);

  notify("Website saved on this device.");
}

/* 08. EDIT WEBSITE */

function editWebsite(id) {
  const site = HEXRELOAD.websites.find(item => item.id === id);

  if (!site) return;

  const name = prompt("Website name:", site.name);

  if (name === null) return;

  if (!name.trim()) {
    notify("Website name cannot be empty.");
    return;
  }

  const url = prompt("Website URL:", site.url);

  if (url === null) return;

  if (!validateURL(url.trim())) {
    notify("Invalid website URL.");
    return;
  }

  const intervalInput = prompt(
    "Interval in seconds:",
    String(site.interval)
  );

  if (intervalInput === null) return;

  const interval = Number(intervalInput);

  if (!Number.isSafeInteger(interval) || interval < 60) {
    notify("Minimum interval is 60 seconds.");
    return;
  }

  site.name = name.trim();
  site.url = url.trim();
  site.interval = interval;

  if (site.enabled) {
    site.nextCheckAt = Date.now() + interval * 1000;
  }

  saveWebsites();
  renderAll();

  logActivity(`Website updated: ${site.name}`);
  notify("Website settings updated.");
}

/* 09. START WEBSITE */

function startWebsite(id) {
  const site = HEXRELOAD.websites.find(item => item.id === id);

  if (!site) return;

  site.enabled = true;
  site.status = "scheduled";
  site.nextCheckAt = Date.now() + site.interval * 1000;

  saveWebsites();
  renderAll();

  logActivity(`Monitoring scheduled locally: ${site.name}`);

  notify("Local schedule activated. Cloud execution is not connected yet.");
}

/* 10. PAUSE WEBSITE */

function pauseWebsite(id) {
  const site = HEXRELOAD.websites.find(item => item.id === id);

  if (!site) return;

  site.enabled = false;
  site.status = "paused";
  site.nextCheckAt = null;

  saveWebsites();
  renderAll();

  logActivity(`Local schedule paused: ${site.name}`);

  notify("Local schedule paused.");
}

/* 11. REMOVE WEBSITE */

function deleteWebsite(id) {
  const site = HEXRELOAD.websites.find(item => item.id === id);

  if (!site) return;

  if (!confirm(`Delete "${site.name}"?`)) return;

  HEXRELOAD.websites =
    HEXRELOAD.websites.filter(item => item.id !== id);

  saveWebsites();
  renderAll();

  logActivity(`Website deleted: ${site.name}`);

  notify("Website removed from this device.");
}

/* 12. REFRESH NOW */

function refreshWebsite(id) {
  const site = HEXRELOAD.websites.find(item => item.id === id);

  if (!site) return;

  notify(
    "Cloud checking is not deployed yet. No request was sent."
  );

  logActivity(
    `Manual cloud check requested: ${site.name}. Backend not connected.`,
    "info"
  );
}

/* 13. COUNTDOWN FORMAT */

function formatCountdown(milliseconds) {
  const totalSeconds = Math.max(
    0,
    Math.ceil(milliseconds / 1000)
  );

  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const pad = number => String(number).padStart(2, "0");

  if (days > 0) {
    return `${days}d ${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }

  return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
}

/* 14. INDIVIDUAL COUNTDOWNS */

function updateCountdowns() {
  const now = Date.now();

  HEXRELOAD.websites.forEach(site => {
    const element = document.querySelector(
      `[data-countdown="${site.id}"]`
    );

    if (!element) return;

    if (!site.enabled || !site.nextCheckAt) {
      element.textContent = "PAUSED";
      return;
    }

    const remaining = site.nextCheckAt - now;

    element.textContent = formatCountdown(remaining);
  });

  updateGlobalCountdown();
}

/* 15. GLOBAL COUNTDOWN */

function updateGlobalCountdown() {
  const display = $("#global-countdown");
  const label = $("#next-check-label");

  if (!display) return;

  const activeSites = HEXRELOAD.websites.filter(
    site => site.enabled && site.nextCheckAt
  );

  if (!activeSites.length) {
    display.textContent = "--:--:--";

    if (label) {
      label.textContent = "No locally scheduled websites.";
    }

    return;
  }

  const nextSite = activeSites.reduce((earliest, site) =>
    site.nextCheckAt < earliest.nextCheckAt
      ? site
      : earliest
  );

  display.textContent = formatCountdown(
    nextSite.nextCheckAt - Date.now()
  );

  if (label) {
    label.textContent = `Next scheduled: ${nextSite.name}`;
  }
}

/* 16. WEBSITE CARD RENDERING */

function renderWebsites() {
  const container = $("#website-list");

  if (!container) return;

  container.replaceChildren();

  if (!HEXRELOAD.websites.length) {
    const empty = createElement("div", "empty-state");

    empty.innerHTML = `
      <span>◎</span>
      <h3>No websites added yet</h3>
      <p>Add a website to begin managing your monitoring settings.</p>
    `;

    container.appendChild(empty);
    return;
  }

  HEXRELOAD.websites.forEach(site => {
    const card = createElement("article", "website-card");

    const title = createElement("h3", "", site.name);

    const url = createElement("p", "", site.url);

    const interval = createElement(
      "p",
      "",
      `Interval: ${site.interval} seconds`
    );

    const countdown = createElement(
      "strong",
      "website-countdown",
      site.enabled ? "00:00:00" : "PAUSED"
    );

    countdown.dataset.countdown = site.id;

    const status = createElement(
      "p",
      "",
      site.enabled ? "LOCAL SCHEDULE ACTIVE" : "PAUSED"
    );

    status.style.color = site.enabled
      ? "var(--green)"
      : "var(--muted)";

    const actions = createElement("div", "website-actions");

    const createAction = (label, callback, className = "") => {
      const button = createElement("button", className, label);

      button.type = "button";
      button.addEventListener("click", callback);

      actions.appendChild(button);
    };

    if (site.enabled) {
      createAction("PAUSE", () => pauseWebsite(site.id));
    } else {
      createAction("START", () => startWebsite(site.id));
    }

    createAction("EDIT", () => editWebsite(site.id));

    createAction(
      "CHECK NOW",
      () => refreshWebsite(site.id)
    );

    createAction(
      "DELETE",
      () => deleteWebsite(site.id),
      "danger"
    );

    card.append(
      title,
      url,
      interval,
      countdown,
      status,
      actions
    );

    container.appendChild(card);
  });

  updateCountdowns();
}

/* 17. STATISTICS */

function renderStatistics() {
  const total = HEXRELOAD.websites.length;

  const running = HEXRELOAD.websites.filter(
    site => site.enabled
  ).length;

  const totalElement = $("#total-websites");
  const runningElement = $("#running-websites");
  const successElement = $("#successful-checks");
  const failedElement = $("#failed-checks");

  if (totalElement) totalElement.textContent = total;

  if (runningElement) runningElement.textContent = running;

  // Real check totals will be supplied by the cloud backend.
  if (successElement) successElement.textContent = "—";

  if (failedElement) failedElement.textContent = "—";
}

/* 18. ACTIVITY RENDERING */

function renderActivity() {
  const container = $("#activity-list");

  if (!container) return;

  container.replaceChildren();

  if (!HEXRELOAD.activity.length) {
    container.appendChild(
      createElement("p", "empty-state", "No activity recorded yet.")
    );

    return;
  }

  HEXRELOAD.activity.slice(0, 10).forEach(item => {
    const row = createElement(
      "div",
      `activity-item ${item.type}`
    );

    const date = new Date(item.timestamp);

    row.textContent =
      `${date.toLocaleString()} — ${item.message}`;

    container.appendChild(row);
  });
}

/* 19. NAVIGATION */

function navigate(page) {
  HEXRELOAD.activePage = page;

  document.querySelectorAll(".nav-link").forEach(button => {
    button.classList.toggle(
      "active",
      button.dataset.page === page
    );
  });

  // Navigation sections will be connected as their
  // individual modules are implemented.
  const titles = {
    dashboard: "Dashboard",
    websites: "Website Manager",
    countdown: "Countdown Center",
    cloud: "Cloud Engine",
    activity: "Activity Logs",
    settings: "Settings"
  };

  notify(`${titles[page] || "Dashboard"} selected.`);
  
  $("#sidebar")?.classList.remove("open");
}

/* 20. START ALL */

function startAll() {
  HEXRELOAD.websites.forEach(site => {
    site.enabled = true;
    site.status = "scheduled";
    site.nextCheckAt = Date.now() + site.interval * 1000;
  });

  saveWebsites();
  renderAll();

  logActivity("All local schedules activated.");

  notify("All local schedules started.");
}

/* 21. PAUSE ALL */

function pauseAll() {
  HEXRELOAD.websites.forEach(site => {
    site.enabled = false;
    site.status = "paused";
    site.nextCheckAt = null;
  });

  saveWebsites();
  renderAll();

  logActivity("All local schedules paused.");

  notify("All local schedules paused.");
}

/* 22. GLOBAL CONTROL BUTTONS */

function createGlobalControls() {
  const section = $(".websites-section");

  if (!section || $("#global-controls")) return;

  const controls = createElement("div");

  controls.id = "global-controls";

  Object.assign(controls.style, {
    display: "flex",
    flexWrap: "wrap",
    gap: "10px",
    marginBottom: "18px"
  });

  const makeButton = (label, callback) => {
    const button = createElement(
      "button",
      "primary-button",
      label
    );

    button.addEventListener("click", callback);

    return button;
  };

  controls.append(
    makeButton("▶ START ALL", startAll),
    makeButton("Ⅱ PAUSE ALL", pauseAll)
  );

  section.insertBefore(
    controls,
    section.querySelector("#website-list")
  );
}

/* 23. MENU */

function initializeMenu() {
  $("#menu-toggle")?.addEventListener("click", () => {
    $("#sidebar")?.classList.toggle("open");
  });
}

/* 24. NAVIGATION EVENTS */

function initializeNavigation() {
  document.querySelectorAll(".nav-link").forEach(button => {
    button.addEventListener("click", () => {
      navigate(button.dataset.page);
    });
  });

  $("#view-all-activity")?.addEventListener(
    "click",
    () => navigate("activity")
  );
}

/* 25. CLOUD STATUS */

function setCloudStatus() {
  const cloud = $("#cloud-status");
  const scheduler = $("#scheduler-status");
  const database = $("#database-status");

  if (cloud) cloud.textContent = "NOT CONNECTED";

  if (scheduler) scheduler.textContent = "NOT DEPLOYED";

  if (database) database.textContent = "LOCAL MODE";
}

/* 26. RENDER ALL */

function renderAll() {
  renderWebsites();
  renderStatistics();
  renderActivity();
  updateCountdowns();
}

/* 27. INITIALIZE APPLICATION */

function initializeHEXRELOAD() {
  loadStorage();

  setCloudStatus();

  initializeMenu();

  initializeNavigation();

  createGlobalControls();

  $("#add-website")?.addEventListener(
    "click",
    addWebsite
  );

  renderAll();

  HEXRELOAD.countdownTimer = setInterval(
    updateCountdowns,
    HEXRELOAD.tickRate
  );

  logActivity("HEXRELOAD V3.0 dashboard initialized.");

  console.log(
    "%c HEXRELOAD V3.0 INITIALIZED ",
    "background:#00ff88;color:#00150b;font-weight:bold;padding:8px;"
  );

  console.log("HEXWHISPER SYSTEMS");
  console.log("Local dashboard engine ready.");
  console.log("Cloud execution: NOT CONNECTED.");
}

/* 28. APPLICATION START */

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    initializeHEXRELOAD,
    { once: true }
  );
} else {
  initializeHEXRELOAD();
}
