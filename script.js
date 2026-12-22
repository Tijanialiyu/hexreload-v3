
/* =========================================================
   HEXRELOAD V3.0
   HEXWHISPER SYSTEMS
   DASHBOARD + MINI BROWSER + SUPABASE
========================================================= */

(() => {
  "use strict";

  const HEX = {
    db: window.HEX_SUPABASE || null,
    user: null,
    sites: [],
    logs: [],
    browserUrl: "",
    browserHistory: [],
    browserIndex: -1,
    timer: null,
    initialized: false,
    busy: false
  };

  const MIN_INTERVAL = 30;

  const $ = id => document.getElementById(id);

  const elements = {
    sidebar: $("sidebar"),
    menuToggle: $("menuToggle"),

    pageTitle: $("pageTitle"),
    navItems: document.querySelectorAll(".nav-item"),

    browserPanel: $("browserPanel"),
    browserScreen: $("browserScreen"),
    browserFrame: $("miniBrowser"),
    browserUrl: $("browserUrl"),
    browserGo: $("browserGo"),
    browserRefresh: $("browserRefresh"),
    browserBack: $("browserBack"),
    browserForward: $("browserForward"),
    browserStatus: $("browserStatus"),
    browserPlaceholder: $("browserPlaceholder"),
    openExternal: $("openExternalBtn"),

    siteForm: $("siteForm"),
    websiteForm: $("websiteForm"),
    siteName: $("siteName"),
    siteUrl: $("siteUrl"),
    siteInterval: $("siteInterval"),
    editingSiteId: $("editingSiteId"),

    websiteList: $("websiteList"),
    websiteListSecondary: $("websiteListSecondary"),

    activityList: $("activityList"),

    totalSites: $("totalSites"),
    runningSites: $("runningSites"),
    pausedSites: $("pausedSites"),
    successfulChecks: $("successfulChecks"),

    databaseStatus: $("databaseStatus"),
    connectionStatus: $("connectionStatus"),

    authOverlay: $("authOverlay"),
    toastContainer: $("toastContainer")
  };


  /* =======================================================
     UTILITIES
  ======================================================= */

  function toast(message, type = "info") {
    if (!elements.toastContainer) return;

    const item = document.createElement("div");
    item.className = "toast";
    item.textContent = message;

    if (type === "error") {
      item.style.borderColor = "rgba(241,108,117,.5)";
    }

    if (type === "success") {
      item.style.borderColor = "rgba(57,214,164,.5)";
    }

    elements.toastContainer.appendChild(item);

    setTimeout(() => item.remove(), 3500);
  }


  function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;"
    })[char]);
  }


  function formatDate(value) {
    if (!value) return "Not checked yet";

    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
      return "Unknown";
    }

    return date.toLocaleString();
  }


  function formatInterval(seconds) {
    const value = Math.max(MIN_INTERVAL, Number(seconds) || MIN_INTERVAL);

    if (value < 60) return `${value} seconds`;
    if (value % 3600 === 0) return `${value / 3600} hour(s)`;
    if (value % 60 === 0) return `${value / 60} minute(s)`;

    return `${value} seconds`;
  }


  function normalizeUrl(value) {
    let input = String(value || "").trim();

    if (!input) {
      throw new Error("Enter a website address.");
    }

    if (!/^https?:\/\//i.test(input)) {
      input = "https://" + input;
    }

    let parsed;

    try {
      parsed = new URL(input);
    } catch {
      throw new Error("Enter a valid website URL.");
    }

    if (!["http:", "https:"].includes(parsed.protocol)) {
      throw new Error("Only HTTP and HTTPS websites are supported.");
    }

    if (!parsed.hostname || !parsed.hostname.includes(".")) {
      throw new Error("Enter a complete website address.");
    }

    if (parsed.username || parsed.password) {
      throw new Error("URLs containing embedded credentials are not supported.");
    }

    return parsed.href;
  }


  function setDatabaseStatus(status, color) {
    if (!elements.databaseStatus) return;

    elements.databaseStatus.textContent = status;

    if (color) {
      elements.databaseStatus.style.color = color;
    }
  }


  function requireDatabase() {
    if (!HEX.db) {
      throw new Error(
        "Supabase client not found. Check config.js."
      );
    }
  }


  /* =======================================================
     NAVIGATION
  ======================================================= */

  const pageNames = {
    dashboard: "Dashboard",
    browser: "Mini Browser",
    websites: "My Websites",
    activity: "Activity Logs",
    settings: "Settings"
  };

  const sectionElements = {
    dashboard: $("dashboardSection"),
    browser: $("browserSection"),
    websites: $("websitesSection"),
    activity: $("activitySection"),
    settings: $("settingsSection")
  };

  // Keep the browser panel in the DOM and move it
  // between the dashboard and browser workspace.

  const browserOriginalParent =
    elements.browserPanel?.parentNode || null;

  const browserPlaceholder = document.createComment(
    "HEXRELOAD browser position"
  );

  if (elements.browserPanel && browserOriginalParent) {
    browserOriginalParent.insertBefore(
      browserPlaceholder,
      elements.browserPanel
    );
  }


  function moveBrowserPanel(destination) {
    if (!elements.browserPanel || !destination) return;

    destination.appendChild(elements.browserPanel);
  }


  function showPage(page) {
    if (!sectionElements[page]) return;

    Object.entries(sectionElements).forEach(([name, section]) => {
      section.classList.toggle("active", name === page);
    });

    elements.navItems.forEach(button => {
      button.classList.toggle(
        "active",
        button.dataset.section === page
      );
    });

    if (elements.pageTitle) {
      elements.pageTitle.textContent = pageNames[page];
    }

    if (page === "browser") {
      moveBrowserPanel($("browserExpandedMount"));
    } else if (
      page === "dashboard" &&
      browserPlaceholder.parentNode
    ) {
      browserPlaceholder.parentNode.insertBefore(
        elements.browserPanel,
        browserPlaceholder.nextSibling
      );
    }

    elements.sidebar?.classList.remove("open");

    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  }


  elements.navItems.forEach(button => {
    button.addEventListener("click", () => {
      showPage(button.dataset.section);
    });
  });


  elements.menuToggle?.addEventListener("click", () => {
    elements.sidebar?.classList.toggle("open");
  });


  /* =======================================================
     MINI BROWSER
  ======================================================= */

  function updateBrowserStatus(message) {
    if (elements.browserStatus) {
      elements.browserStatus.textContent = message;
    }
  }


  function updateBrowserHistoryButtons() {
    if (elements.browserBack) {
      elements.browserBack.disabled =
        HEX.browserIndex <= 0;
    }

    if (elements.browserForward) {
      elements.browserForward.disabled =
        HEX.browserIndex >= HEX.browserHistory.length - 1;
    }
  }


  function displayBrowserUrl(url) {
    if (elements.browserUrl) {
      elements.browserUrl.value = url;
    }
  }


  function openBrowserUrl(rawUrl, addHistory = true) {
    let url;

    try {
      url = normalizeUrl(rawUrl);
    } catch (error) {
      toast(error.message, "error");
      return;
    }

    HEX.browserUrl = url;

    if (addHistory) {
      HEX.browserHistory =
        HEX.browserHistory.slice(0, HEX.browserIndex + 1);

      HEX.browserHistory.push(url);

      HEX.browserIndex =
        HEX.browserHistory.length - 1;
    }

    displayBrowserUrl(url);

    if (elements.browserPlaceholder) {
      elements.browserPlaceholder.hidden = true;
    }

    if (elements.browserFrame) {
      // Keep the frame sandboxed.
      // Some websites may refuse to load in an iframe.
      elements.browserFrame.setAttribute(
        "sandbox",
        "allow-scripts allow-forms allow-popups"
      );

      elements.browserFrame.hidden = false;

      updateBrowserStatus("Loading website...");

      elements.browserFrame.src = url;
    }

    updateBrowserHistoryButtons();
  }


  elements.browserGo?.addEventListener("click", () => {
    openBrowserUrl(elements.browserUrl.value);
  });


  elements.browserUrl?.addEventListener("keydown", event => {
    if (event.key === "Enter") {
      openBrowserUrl(elements.browserUrl.value);
    }
  });


  elements.browserRefresh?.addEventListener("click", () => {
    if (!HEX.browserUrl) {
      toast("Open a website first.");
      return;
    }

    updateBrowserStatus("Refreshing website...");

    // Reassigning the URL requests a new iframe load.
    elements.browserFrame.src = HEX.browserUrl;
  });


  elements.browserFrame?.addEventListener("load", () => {
    if (!HEX.browserUrl) return;

    updateBrowserStatus(
      "Page load event received. Some websites restrict embedded viewing."
    );
  });


  elements.browserBack?.addEventListener("click", () => {
    if (HEX.browserIndex <= 0) return;

    HEX.browserIndex--;

    const url = HEX.browserHistory[HEX.browserIndex];

    openBrowserUrl(url, false);
    updateBrowserHistoryButtons();
  });


  elements.browserForward?.addEventListener("click", () => {
    if (HEX.browserIndex >= HEX.browserHistory.length - 1) return;

    HEX.browserIndex++;

    const url = HEX.browserHistory[HEX.browserIndex];

    openBrowserUrl(url, false);
    updateBrowserHistoryButtons();
  });


  elements.openExternal?.addEventListener("click", () => {
    if (!HEX.browserUrl) {
      toast("Open a website first.");
      return;
    }

    window.open(
      HEX.browserUrl,
      "_blank",
      "noopener,noreferrer"
    );
  });


  // Open a website directly from its saved website card.
  function openSavedWebsiteInBrowser(url) {
    showPage("browser");
    openBrowserUrl(url);
  }


  /* =======================================================
     WEBSITE FORM
  ======================================================= */

  function showSiteForm(site = null) {
    if (!elements.siteForm) return;

    elements.siteForm.hidden = false;

    if (site) {
      $("siteFormTitle").textContent = "Edit Website";

      elements.editingSiteId.value = site.id;
      elements.siteName.value = site.name || "";
      elements.siteUrl.value = site.url || "";

      elements.siteInterval.value = String(
        Math.max(MIN_INTERVAL, site.interval_seconds || MIN_INTERVAL)
      );

      $("saveSiteBtn").textContent = "Update Website";

    } else {
      $("siteFormTitle").textContent = "Add New Website";

      elements.websiteForm.reset();

      elements.editingSiteId.value = "";
      elements.siteInterval.value = "30";

      $("saveSiteBtn").textContent = "Save Website";
    }

    elements.siteForm.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });
  }


  function hideSiteForm() {
    if (!elements.siteForm) return;

    elements.siteForm.hidden = true;
    elements.websiteForm.reset();
    elements.editingSiteId.value = "";
  }


  $("addSiteBtn")?.addEventListener("click", () => {
    showSiteForm();
  });


  $("addSiteBtnSecondary")?.addEventListener("click", () => {
    showSiteForm();
    showPage("dashboard");
  });


  $("closeSiteForm")?.addEventListener("click", hideSiteForm);
  $("cancelSiteBtn")?.addEventListener("click", hideSiteForm);


  /* =======================================================
     DATABASE: LOAD WEBSITES
  ======================================================= */

  async function loadSites() {
    requireDatabase();

    if (!HEX.user) return;

    const { data, error } = await HEX.db
      .from("hexreload_sites")
      .select("*")
      .eq("user_id", HEX.user.id)
      .order("created_at", { ascending: false });

    if (error) throw error;

    HEX.sites = data || [];

    renderSites();
    renderStats();
  }


  /* =======================================================
     DATABASE: ADD / UPDATE WEBSITE
  ======================================================= */

  elements.websiteForm?.addEventListener("submit", async event => {
    event.preventDefault();

    if (HEX.busy) return;

    try {
      requireDatabase();

      if (!HEX.user) {
        throw new Error("Please sign in again.");
      }

      const name = elements.siteName.value.trim();
      const url = normalizeUrl(elements.siteUrl.value);

      const interval = Math.max(
        MIN_INTERVAL,
        Number(elements.siteInterval.value) || MIN_INTERVAL
      );

      if (!name) {
        throw new Error("Enter a website name.");
      }

      HEX.busy = true;

      $("saveSiteBtn").disabled = true;
      $("saveSiteBtn").textContent = "Saving...";

      const editingId = elements.editingSiteId.value;

      let result;

      if (editingId) {
        result = await HEX.db
          .from("hexreload_sites")
          .update({
            name,
            url,
            interval_seconds: interval,
            updated_at: new Date().toISOString()
          })
          .eq("id", editingId)
          .eq("user_id", HEX.user.id);

      } else {
        result = await HEX.db
          .from("hexreload_sites")
          .insert({
            user_id: HEX.user.id,
            name,
            url,
            interval_seconds: interval,
            is_running: false,
            next_check_at: null
          });
      }

      if (result.error) throw result.error;

      hideSiteForm();

      await loadSites();

      toast(
        editingId ? "Website updated." : "Website saved.",
        "success"
      );

    } catch (error) {
      console.error("Website save error:", error);
      toast(error.message || "Unable to save website.", "error");

    } finally {
      HEX.busy = false;

      $("saveSiteBtn").disabled = false;
      $("saveSiteBtn").textContent =
        elements.editingSiteId.value
          ? "Update Website"
          : "Save Website";
    }
  });


  /* =======================================================
     DATABASE: DELETE WEBSITE
  ======================================================= */

  async function deleteSite(id) {
    const confirmed = window.confirm(
      "Delete this saved website?"
    );

    if (!confirmed) return;

    try {
      requireDatabase();

      const { error } = await HEX.db
        .from("hexreload_sites")
        .delete()
        .eq("id", id)
        .eq("user_id", HEX.user.id);

      if (error) throw error;

      await loadSites();

      toast("Website deleted.", "success");

    } catch (error) {
      console.error(error);
      toast(error.message || "Delete failed.", "error");
    }
  }


  /* =======================================================
     DATABASE: EDIT WEBSITE
  ======================================================= */

  function editSite(id) {
    const site = HEX.sites.find(item => item.id === id);

    if (!site) return;

    showSiteForm(site);
    showPage("dashboard");
  }


  /* =======================================================
     DATABASE: INDIVIDUAL MONITOR CONTROL
  ======================================================= */

  async function setSiteRunning(id, running) {
    try {
      requireDatabase();

      const site = HEX.sites.find(item => item.id === id);

      if (!site) return;

      const nextCheck = running
        ? new Date(
            Date.now() +
            Math.max(MIN_INTERVAL, site.interval_seconds || MIN_INTERVAL) * 1000
          ).toISOString()
        : null;

      const { error } = await HEX.db
        .from("hexreload_sites")
        .update({
          is_running: running,
          next_check_at: nextCheck,
          updated_at: new Date().toISOString()
        })
        .eq("id", id)
        .eq("user_id", HEX.user.id);

      if (error) throw error;

      await loadSites();

      toast(
        running
          ? "Monitor enabled. Cloud checks are not deployed yet."
          : "Monitor paused.",
        "success"
      );

    } catch (error) {
      console.error(error);
      toast(error.message || "Unable to update monitor.", "error");
    }
  }


  /* =======================================================
     DATABASE: GLOBAL MONITOR CONTROLS
  ======================================================= */

  async function setAllRunning(running) {
    if (!HEX.sites.length) {
      toast("Add a website first.");
      return;
    }

    try {
      requireDatabase();

      const now = Date.now();

      for (const site of HEX.sites) {
        const interval = Math.max(
          MIN_INTERVAL,
          site.interval_seconds || MIN_INTERVAL
        );

        const nextCheck = running
          ? new Date(now + interval * 1000).toISOString()
          : null;

        const { error } = await HEX.db
          .from("hexreload_sites")
          .update({
            is_running: running,
            next_check_at: nextCheck,
            updated_at: new Date().toISOString()
          })
          .eq("id", site.id)
          .eq("user_id", HEX.user.id);

        if (error) throw error;
      }

      await loadSites();

      toast(
        running
          ? "All monitors enabled. Cloud scheduler is still pending."
          : "All monitors paused.",
        "success"
      );

    } catch (error) {
      console.error(error);
      toast(error.message || "Global update failed.", "error");
    }
  }


  $("startAllBtn")?.addEventListener("click", () => {
    setAllRunning(true);
  });


  $("pauseAllBtn")?.addEventListener("click", () => {
    setAllRunning(false);
  });


  /* =======================================================
     WEBSITE RENDERING
  ======================================================= */

  function createSiteCard(site) {
    const running = Boolean(site.is_running);

    const statusClass = running ? "running" : "paused";
    const statusText = running ? "RUNNING" : "PAUSED";

    const interval = Math.max(
      MIN_INTERVAL,
      site.interval_seconds || MIN_INTERVAL
    );

    return `
      <article class="site-card" data-site-id="${escapeHTML(site.id)}">

        <div class="site-info">

          <strong>${escapeHTML(site.name)}</strong>

          <small>${escapeHTML(site.url)}</small>

          <span class="site-status ${statusClass}">
            ● ${statusText}
          </span>

          <small>
            Interval: ${formatInterval(interval)}
          </small>

          <small>
            Last check: ${escapeHTML(formatDate(site.last_checked_at))}
          </small>

          <small>
            Next scheduled check:
            ${escapeHTML(formatDate(site.next_check_at))}
          </small>

        </div>

        <div class="site-actions">

          <button
            type="button"
            data-action="open"
            data-id="${escapeHTML(site.id)}"
          >
            Open
          </button>

          <button
            type="button"
            data-action="toggle"
            data-id="${escapeHTML(site.id)}"
          >
            ${running ? "Pause" : "Start"}
          </button>

          <button
            type="button"
            data-action="edit"
            data-id="${escapeHTML(site.id)}"
          >
            Edit
          </button>

          <button
            type="button"
            data-action="delete"
            data-id="${escapeHTML(site.id)}"
          >
            Delete
          </button>

        </div>

      </article>
    `;
  }


  function renderSites() {
    const html = HEX.sites.length
      ? HEX.sites.map(createSiteCard).join("")
      : `
        <div class="empty-state">
          <div class="empty-icon">◫</div>
          <h3>No websites added yet</h3>
          <p>Add your first website to begin monitoring.</p>
        </div>
      `;

        if (elements.websiteList) {
      elements.websiteList.innerHTML = html;
    }

    if (elements.websiteListSecondary) {
      elements.websiteListSecondary.innerHTML = html;
    }
  }
