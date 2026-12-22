
/* ==========================================
   HEXRELOAD V3.0
   HEXWHISPER SYSTEMS
   AUTHENTICATION ENGINE
========================================== */

(() => {
  "use strict";

  const client = window.HEX_SUPABASE;

  const authScreen = document.getElementById("auth-screen");
  const appShell = document.getElementById("app-shell");

  if (!client) {
    console.error("[HEXRELOAD] Supabase client unavailable.");
    return;
  }

  let currentUser = null;
  let recoveryMode = false;

  const panels = {
    login: document.getElementById("login-panel"),
    register: document.getElementById("register-panel"),
    forgot: document.getElementById("forgot-panel")
  };

  function showMessage(id, message, type = "error") {
    const element = document.getElementById(id);

    if (!element) return;

    element.textContent = message;
    element.className = "auth-message " + type;
  }

  function clearMessage(id) {
    const element = document.getElementById(id);

    if (!element) return;

    element.textContent = "";
    element.className = "auth-message";
  }

  function showPanel(name) {
    Object.entries(panels).forEach(([key, panel]) => {
      panel.classList.toggle("auth-screen-hidden", key !== name);
    });

    Object.keys(panels).forEach(key => {
      clearMessage(key + "-message");
    });
  }

  function setLoading(buttonId, loading, normalText) {
    const button = document.getElementById(buttonId);

    if (!button) return;

    button.disabled = loading;
    button.textContent = loading ? "PLEASE WAIT..." : normalText;
  }

  function openDashboard(user) {
    currentUser = user;

    authScreen.classList.add("auth-screen-hidden");
    appShell.classList.add("authenticated");

    const accountEmail = document.getElementById("account-email");

    if (accountEmail) {
      accountEmail.textContent = user.email || "Authenticated user";
    }

    document.dispatchEvent(
      new CustomEvent("hexreload:authenticated", {
        detail: { user }
      })
    );

    console.log("[HEXRELOAD] Authenticated session active.");
  }

  function openLogin() {
    currentUser = null;

    appShell.classList.remove("authenticated");
    authScreen.classList.remove("auth-screen-hidden");

    showPanel("login");
  }

  function friendlyError(error) {
    const message = error?.message || "Something went wrong.";

    if (/invalid login credentials/i.test(message)) {
      return "Email or password is incorrect.";
    }

    if (/email not confirmed/i.test(message)) {
      return "Please verify your email before signing in.";
    }

    if (/user already registered/i.test(message)) {
      return "This email already has an account. Please sign in.";
    }

    if (/password should be at least/i.test(message)) {
      return "Your password does not meet the required length.";
    }

    return message;
  }

  /* ======================================
     LOGIN
  ====================================== */

  document.getElementById("login-form")
    .addEventListener("submit", async event => {

      event.preventDefault();

      const email = document.getElementById("login-email")
        .value.trim();

      const password = document.getElementById("login-password")
        .value;

      setLoading(
        "login-submit",
        true,
        "ACCESS DASHBOARD"
      );

      clearMessage("login-message");

      try {
        const { data, error } =
          await client.auth.signInWithPassword({
            email,
            password
          });

        if (error) throw error;

        if (data.user && data.session) {
          openDashboard(data.user);
        }

      } catch (error) {
        showMessage(
          "login-message",
          friendlyError(error)
        );
      } finally {
        setLoading(
          "login-submit",
          false,
          "ACCESS DASHBOARD"
        );
      }
    });

  /* ======================================
     REGISTRATION
  ====================================== */

  document.getElementById("register-form")
    .addEventListener("submit", async event => {

      event.preventDefault();

      const email = document.getElementById("register-email")
        .value.trim();

      const password = document.getElementById("register-password")
        .value;

      const confirmPassword =
        document.getElementById("confirm-password").value;

      if (password.length < 8) {
        showMessage(
          "register-message",
          "Password must contain at least 8 characters."
        );
        return;
      }

      if (password !== confirmPassword) {
        showMessage(
          "register-message",
          "Your passwords do not match."
        );
        return;
      }

      setLoading(
        "register-submit",
        true,
        "CREATE MY ACCOUNT"
      );

      clearMessage("register-message");

      try {
        const { data, error } =
          await client.auth.signUp({
            email,
            password,
            options: {
              emailRedirectTo: window.location.origin +
                window.location.pathname
            }
          });

        if (error) throw error;

        if (data.session && data.user) {
          openDashboard(data.user);
        } else {
          showMessage(
            "register-message",
            "Account created. Check your email and verify your address before signing in.",
            "success"
          );
        }

      } catch (error) {
        showMessage(
          "register-message",
          friendlyError(error)
        );
      } finally {
        setLoading(
          "register-submit",
          false,
          "CREATE MY ACCOUNT"
        );
      }
    });

  /* ======================================
     PASSWORD RECOVERY
  ====================================== */

  document.getElementById("forgot-form")
    .addEventListener("submit", async event => {

      event.preventDefault();

      const email = document.getElementById("forgot-email")
        .value.trim();

      setLoading(
        "forgot-submit",
        true,
        "SEND RESET LINK"
      );

      clearMessage("forgot-message");

      try {
        const { error } =
          await client.auth.resetPasswordForEmail(email, {
            redirectTo: window.location.origin +
              window.location.pathname
          });

        if (error) throw error;

        showMessage(
          "forgot-message",
          "If an account exists for this address, a password recovery email will be sent.",
          "success"
        );

      } catch (error) {
        showMessage(
          "forgot-message",
          friendlyError(error)
        );
      } finally {
        setLoading(
          "forgot-submit",
          false,
          "SEND RESET LINK"
        );
      }
    });

  /* ======================================
     PASSWORD VISIBILITY
  ====================================== */

  document.querySelectorAll("[data-password]")
    .forEach(button => {

      button.addEventListener("click", () => {

        const input = document.getElementById(
          button.dataset.password
        );

        if (!input) return;

        const visible = input.type === "password";

        input.type = visible ? "text" : "password";

        button.textContent = visible ? "HIDE" : "SHOW";
      });
    });

  /* ======================================
     PANEL NAVIGATION
  ====================================== */

  document.getElementById("show-register")
    .addEventListener("click", () => showPanel("register"));

  document.getElementById("show-login")
    .addEventListener("click", () => showPanel("login"));

  document.getElementById("show-forgot")
    .addEventListener("click", () => showPanel("forgot"));

  document.getElementById("forgot-back")
    .addEventListener("click", () => showPanel("login"));

  /* ======================================
     LOGOUT
  ====================================== */

  async function logout() {
    const { error } = await client.auth.signOut();

    if (error) {
      console.error("[HEXRELOAD] Logout failed:", error);
      alert("Could not sign out. Please try again.");
      return;
    }

    openLogin();
  }

  document.getElementById("logout-button")
    .addEventListener("click", logout);

  document.getElementById("settings-logout")
    .addEventListener("click", logout);

  /* ======================================
     PASSWORD UPDATE INTERFACE
  ====================================== */

  function showPasswordUpdate() {
    if (document.getElementById("password-update-overlay")) {
      return;
    }

    const overlay = document.createElement("div");

    overlay.id = "password-update-overlay";

    overlay.style.cssText = `
      position:fixed;
      inset:0;
      z-index:99999;
      background:#02080ef2;
      display:flex;
      align-items:center;
      justify-content:center;
      padding:20px;
    `;

    overlay.innerHTML = `
      <div style="
        width:100%;
        max-width:400px;
        background:#0b1922;
        border:1px solid #00ff9c;
        border-radius:15px;
        padding:25px;
        color:white;
        font-family:Inter,sans-serif;
      ">
        <h2 style="font-family:Orbitron,sans-serif">
          NEW PASSWORD
        </h2>

        <p style="color:#91a9b5;font-size:13px">
          Choose a new password for your account.
        </p>

        <form id="password-update-form">

          <input
            id="new-account-password"
            type="password"
            minlength="8"
            required
            placeholder="New password"
            style="
              box-sizing:border-box;
              width:100%;
              padding:14px;
              background:#07141c;
              border:1px solid #244451;
              color:white;
              border-radius:8px;
              margin:12px 0;
            "
          >

          <button
            type="submit"
            style="
              width:100%;
              padding:14px;
              border:0;
              border-radius:8px;
              background:#00ff9c;
              font-weight:bold;
            "
          >
            UPDATE PASSWORD
          </button>

          <p id="password-update-message"
             style="font-size:12px"></p>

        </form>
      </div>
    `;

    document.body.appendChild(overlay);

    document.getElementById("password-update-form")
      .addEventListener("submit", async event => {

        event.preventDefault();

        const password =
          document.getElementById("new-account-password").value;

        const message =
          document.getElementById("password-update-message");

        if (password.length < 8) {
          message.textContent =
            "Password must contain at least 8 characters.";
          return;
        }

        const button = event.target.querySelector("button");

        button.disabled = true;
        button.textContent = "UPDATING...";

        const { error } = await client.auth.updateUser({
          password
        });

        if (error) {
          message.textContent = friendlyError(error);
          button.disabled = false;
          button.textContent = "UPDATE PASSWORD";
          return;
        }

        recoveryMode = false;
        overlay.remove();

        alert("Password updated successfully.");
      });
  }

  /* ======================================
     AUTHENTICATION SESSION
  ====================================== */

  client.auth.onAuthStateChange((event, session) => {

    if (event === "PASSWORD_RECOVERY") {
      recoveryMode = true;

      setTimeout(showPasswordUpdate, 0);
      return;
    }

    if (session?.user) {
      openDashboard(session.user);
    } else if (event === "SIGNED_OUT") {
      openLogin();
    }
  });

  async function restoreSession() {

    try {
      const { data, error } = await client.auth.getSession();

      if (error) throw error;

      if (data.session?.user) {
        openDashboard(data.session.user);
      } else {
        openLogin();
      }

    } catch (error) {
      console.error(
        "[HEXRELOAD] Session restoration failed:",
        error
      );

      openLogin();

      showMessage(
        "login-message",
        "Could not restore your session. Please sign in again."
      );
    }
  }

  restoreSession();

  /* ======================================
     PUBLIC AUTH ACCESS
  ====================================== */

  window.HEX_AUTH = {
    getUser: () => currentUser,
    logout,
    refreshSession: restoreSession
  };

  console.log("[HEXRELOAD] Authentication engine loaded.");

})();
