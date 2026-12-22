
/* ==============================================
   HEXRELOAD V3.0
   HEXWHISPER SYSTEMS
   DATABASE APPLICATION ENGINE
============================================== */

(() => {
  "use strict";

  const db = window.HEX_SUPABASE;

  if (!db) {
    console.error("[HEXRELOAD] Supabase unavailable.");
    return;
  }

  const state = {
    user: null,
    websites: [],
    logs: [],
    timer: null,
    loading: false
  };

  const $ = id => document.getElementById(id);

  /* ==============================================
     UTILITIES
  ============================================== */

  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[char]);
  }

  function notify(message) {
    alert(message);
  }

  function validURL(value) {
    try {
      const url = new URL(value);

      return (
        ["http:", "https:"].includes(url.protocol) &&
        !url.username &&
        !url.password
      );
    } catch {
      return false;
    }
  }

  function formatCountdown(seconds) {
    if (!Number.isFinite(seconds) || seconds <= 0) {
      return "00:00:00";
    }

    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remaining = seconds % 60;

    return [
      hours,
      minutes,
      remaining
    ].map(value => String(value).padStart(2, "0")).join(":");
  }

  function logActivity(message) {
    console.log("[HEXRELOAD]", message);
  }

  function setDatabaseStatus(status) {
    if ($("database-status")) {
      $("database-status").textContent = status;
    }
  }

  /* ==============================================
     DATABASE: LOAD WEBSITES
  ============================================== */

  async function loadWebsites() {
    if (!state.user) return;

    state.loading = true;

    try {
      const { data, error } = await db
        .from("hexreload_sites")
        .select("*")
        .eq("user_id", state.user.id)
        .order("created_at", { ascending: false });

      if (error) throw error;

      state.websites = data || [];

      renderWebsites();
      updateDashboard();

      setDatabaseStatus("CONNECTED");

      logActivity("Website records loaded.");

    } catch (error) {
      console.error("[HEXRELOAD] Website loading error:", error);

      setDatabaseStatus("CONNECTION ERROR");

      notify("Could not load your websites: " + error.message);

    } finally {
      state.loading = false;
    }
  }

  /* ==============================================
     DATABASE: ADD WEBSITE
  ============================================== */

  async function addWebsite() {
    if (!state.user) return;

    const name = prompt("Enter website name:");

    if (name === null) return;

    const cleanName = name.trim();

    if (!cleanName) {
      notify("Website name is required.");
      return;
    }

    const rawURL = prompt("Enter website URL:");

    if (rawURL === null) return;

    let url = rawURL.trim();

    if (!/^https?:\/\//i.test(url)) {
      url = "https://" + url;
    }

    if (!validURL(url)) {
      notify("Please enter a valid HTTP or HTTPS website URL.");
      return;
    }

    const intervalInput = prompt(
      "Monitoring interval in seconds (minimum 60):",
      "300"
    );

    if (intervalInput === null) return;

    const interval = Number(intervalInput);

    if (!Number.isInteger(interval) || interval < 60) {
      notify("Enter a whole number of at least 60 seconds.");
      return;
    }

    try {
      const { error } = await db
        .from("hexreload_sites")
        .insert({
          user_id: state.user.id,
          name: cleanName,
          url,
          interval_seconds: interval,
          is_running: false,
          next_check_at: null
        });

      if (error) throw error;

      notify("Website saved to your HEXRELOAD account.");

      await loadWebsites();

    } catch (error) {
      console.error(error);

      if (error.code === "23505") {
        notify("This website URL is already in your account.");
      } else {
        notify("Could not save website: " + error.message);
      }
    }
  }

  /* ==============================================
     DATABASE: EDIT WEBSITE
  ============================================== */

  async function editWebsite(id) {
    const site = state.websites.find(item => item.id === id);

    if (!site) return;

    const name = prompt("Website name:", site.name);

    if (name === null) return;

    const urlInput = prompt("Website URL:", site.url);

    if (urlInput === null) return;

    let url = urlInput.trim();

    if (!/^https?:\/\//i.test(url)) {
      url = "https://" + url;
    }

    if (!validURL(url)) {
      notify("Please enter a valid HTTP or HTTPS URL.");
      return;
    }

    const intervalInput = prompt(
      "Interval in seconds:",
      String(site.interval_seconds)
    );

    if (intervalInput === null) return;

    const interval = Number(intervalInput);

    if (!name.trim() || !Number.isInteger(interval) || interval < 60) {
      notify("Check the website name and interval.");
      return;
    }

    try {
      const { error } = await db
        .from("hexreload_sites")
        .update({
          name: name.trim(),
          url,
          interval_seconds: interval,
          updated_at: new Date().toISOString()
        })
        .eq("id", id)
        .eq("user_id", state.user.id);

      if (error) throw error;

      await loadWebsites();

      notify("Website updated.");

    } catch (error) {
      notify("Update failed: " + error.message);
    }
  }

  /* ==============================================
     DATABASE: DELETE WEBSITE
  ============================================== */

  async function deleteWebsite(id) {
    const confirmed = confirm(
      "Delete this website and its monitoring history?"
    );

    if (!confirmed) return;

    try {
      const { error } = await db
        .from("hexreload_sites")
        .delete()
        .eq("id", id)
        .eq("user_id", state.user.id);

      if (error) throw error;

      await loadWebsites();

      notify("Website deleted.");

    } catch (error) {
      notify("Delete failed: " + error.message);
    }
  }

  /* ==============================================
     DATABASE: START / PAUSE
  ============================================== */

  async function setWebsiteRunning(id, running) {
    const site = state.websites.find(item => item.id === id);

    if (!site) return;

    const nextCheck = running
      ? new Date(
          Date.now() + site.interval_seconds * 1000
        ).toISOString()
      : null;

    try {
      const { error } = await db
        .from("hexreload_sites")
        .update({
          is_running: running,
          next_check_at: nextCheck,
          updated_at: new Date().toISOString()
        })
        .eq("id", id)
        .eq("user_id", state.user.id);

      if (error) throw error;

      await loadWebsites();

    } catch (error) {
      notify("Could not update monitoring state: " + error.message);
    }
  }

  async function setAllRunning(running) {
    if (!state.user) return;

    const updates = state.websites.map(site => ({
      id: site.id,
      user_id: state.user.id,
      is_running: running,
      next_check_at: running
        ? new Date(
            Date.now() + site.interval_seconds * 1000
          ).toISOString()
        : null,
      updated_at: new Date().toISOString()
    }));

    if (!updates.length) return;

    try {
      for (const item of updates) {
        const { error } = await db
          .from("hexreload_sites")
          .update({
            is_running: item.is_running,
            next_check_at: item.next_check_at,
            updated_at: item.updated_at
          })
          .eq("id", item.id)
          .eq("user_id", state.user.id);

        if (error) throw error;
      }

      await loadWebsites();

    } catch (error) {
      notify("Could not update all websites: " + error.message);
    }
  }

  /* ==============================================
     WEBSITE DISPLAY
  ============================================== */

  function renderWebsites() {
    const container = $("website-list");

    if (!container) return;

    container.innerHTML = "";

    if (!state.websites.length) {
      container.innerHTML = `
        <div class="empty-state">
          No websites added yet.<br>
          Add your first website to get started.
        </div>
      `;

      return;
    }

    state.websites.forEach(site => {
      const card = document.createElement("article");

      card.className = "website-card";
      card.dataset.id = site.id;

      const status = site.is_running ? "RUNNING" : "PAUSED";

      card.innerHTML = `
        <h3>${escapeHTML(site.name)}</h3>

        <a
          href="${escapeHTML(site.url)}"
          target="_blank"
          rel="noopener noreferrer"
        >${escapeHTML(site.url)}</a>

        <p style="margin-top:12px;color:#8da6b6;font-size:11px">
          Interval: ${site.interval_seconds} seconds
        </p>

        <p style="margin-top:7px;font-size:11px;color:${
          site.is_running ? "#00ff9c" : "#aab5c0"
        }">
          ${status}
        </p>

        <div class="website-countdown"
             data-countdown="${site.id}">
          ${site.is_running ? "00:00:00" : "PAUSED"}
        </div>

        <button data-action="toggle" data-id="${site.id}">
          ${site.is_running ? "PAUSE" : "START"}
        </button>

        <button data-action="edit" data-id="${site.id}">
          EDIT
        </button>

        <button data-action="delete" data-id="${site.id}">
          DELETE
        </button>
      `;

      container.appendChild(card);
    });

    updateCountdowns();
  }

  /* ==============================================
     COUNTDOWN DISPLAY
  ============================================== */

  function getRemaining(site) {
    if (!site.is_running || !site.next_check_at) {
      return null;
    }

    return Math.max(
      0,
      Math.ceil(
        (new Date(site.next_check_at).getTime() - Date.now()) / 1000
      )
    );
  }

  function updateCountdowns() {
    let earliest = null;

    state.websites.forEach(site => {
      const element = document.querySelector(
        `[data-countdown="${site.id}"]`
      );

      const remaining = getRemaining(site);

      if (element) {
        if (!site.is_running) {
          element.textContent = "PAUSED";
        } else if (remaining === 0) {
          element.textContent = "CLOUD PENDING";
        } else {
          element.textContent = formatCountdown(remaining);
        }
      }

      if (
        remaining !== null &&
        (earliest === null || remaining < earliest)
      ) {
        earliest = remaining;
      }
    });

    if ($("global-countdown")) {
      $("global-countdown").textContent =
        earliest === null
          ? "00:00:00"
          : earliest === 0
            ? "PENDING"
            : formatCountdown(earliest);
    }

    if ($("next-check-label")) {
      $("next-check-label").textContent =
        earliest === null
          ? "No active schedules"
          : earliest === 0
            ? "Waiting for cloud checker deployment"
            : "Next scheduled website check";
    }
  }

  /* ==============================================
     DASHBOARD STATISTICS
  ============================================== */

  function updateDashboard() {
    const total = state.websites.length;

    const running = state.websites.filter(
      site => site.is_running
    ).length;

    if ($("total-websites")) {
      $("total-websites").textContent = total;
    }

    if ($("running-websites")) {
      $("running-websites").textContent = running;
    }

    if ($("successful-checks")) {
      $("successful-checks").textContent = state.logs.filter(
        log => log.check_status === "success"
      ).length;
    }

    if ($("failed-checks")) {
      $("failed-checks").textContent = state.logs.filter(
        log => log.check_status !== "success"
      ).length;
    }

    if ($("cloud-status")) {
      $("cloud-status").textContent = "NOT DEPLOYED";
    }

    if ($("scheduler-status")) {
      $("scheduler-status").textContent = "NOT DEPLOYED";
    }
  }

  /* ==============================================
     DATABASE: LOAD ACTIVITY LOGS
  ============================================== */

  async function loadLogs() {
    if (!state.user) return;

    try {
      const { data, error } = await db
        .from("hexreload_logs")
        .select("*")
        .eq("user_id", state.user.id)
        .order("checked_at", { ascending: false })
        .limit(50);

      if (error) throw error;

      state.logs = data || [];

      renderLogs();
      updateDashboard();

    } catch (error) {
      console.error("[HEXRELOAD] Log loading error:", error);
    }
  }

  function renderLogs() {
    const container = $("activity-list");

    if (!container) return;

    if (!state.logs.length) {
      container.innerHTML = `
        <div class="empty-state">
          No cloud monitoring history yet.
        </div>
      `;

      return;
    }

    container.innerHTML = "";

    state.logs.forEach(log => {
      const item = document.createElement("div");

      item.className = "activity-item";

      const date = new Date(log.checked_at).toLocaleString();

      item.textContent =
        `${log.check_status.toUpperCase()} | ` +
        `${log.message || "Monitoring result"} | ${date}`;

      container.appendChild(item);
    });
  }

  /* ==============================================
     WEBSITE ACTION HANDLERS
  ============================================== */

  $("add-website")?.addEventListener("click", addWebsite);

  $("website-list")?.addEventListener("click", event => {
    const button = event.target.closest("button[data-action]");

    if (!button) return;

    const id = button.dataset.id;
    const action = button.dataset.action;

    if (action === "toggle") {
      const site = state.websites.find(item => item.id === id);

      if (site) {
        setWebsiteRunning(id, !site.is_running);
      }
    }

    if (action === "edit") editWebsite(id);

    if (action === "delete") deleteWebsite(id);
  });

  /* ==============================================
     GLOBAL CONTROLS
  ============================================== */

  function createGlobalControls() {
    if ($("global-controls")) return;

    const controls = document.createElement("div");

    controls.id = "global-controls";

    controls.innerHTML = `
      <button type="button" id="start-all">
        START ALL
      </button>

      <button type="button" id="pause-all">
        PAUSE ALL
      </button>

      <button type="button" id="reload-websites">
        REFRESH LIST
      </button>
    `;

    const list = $("website-list");

    if (list) {
      list.parentNode.insertBefore(controls, list);
    }

    $("start-all").addEventListener(
      "click",
      () => setAllRunning(true)
    );

    $("pause-all").addEventListener(
      "click",
      () => setAllRunning(false)
    );

    $("reload-websites").addEventListener(
      "click",
      loadWebsites
    );
  }

  $("view-all-activity")?.addEventListener(
    "click",
    loadLogs
  );

  /* ==============================================
     MOBILE MENU
  ============================================== */

  $("menu-toggle")?.addEventListener("click", () => {
    $("sidebar")?.classList.toggle("open");
  });

  document.querySelectorAll(".nav-link").forEach(link => {
    link.addEventListener("click", () => {
      document.querySelectorAll(".nav-link").forEach(item => {
        item.classList.remove("active");
      });

      link.classList.add("active");

      $("sidebar")?.classList.remove("open");
    });
  });

  /* ==============================================
     AUTHENTICATED SESSION
  ============================================== */

  async function initializeUser(user) {
    if (!user || !user.id) return;

    if (state.user?.id === user.id) return;

    state.user = user;

    createGlobalControls();

    await loadWebsites();
    await loadLogs();

    if (state.timer) {
      clearInterval(state.timer);
    }

    state.timer = setInterval(updateCountdowns, 1000);

    logActivity("User workspace initialized.");
  }

  document.addEventListener(
    "hexreload:authenticated",
    event => initializeUser(event.detail.user)
  );

  /* ==============================================
     SESSION RECOVERY
  ============================================== */

  async function boot() {
    try {
      const { data, error } = await db.auth.getUser();

      if (error) throw error;

      if (data.user) {
        await initializeUser(data.user);
      }

    } catch (error) {
      console.error(
        "[HEXRELOAD] Application initialization error:",
        error
      );
    }
  }

  boot();

  console.log(
    "[HEXRELOAD] Database application engine loaded."
  );

})();
