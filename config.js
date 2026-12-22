
/* =========================================
   HEXRELOAD V3.0
   HEXWHISPER SYSTEMS
   SUPABASE CONFIGURATION
========================================= */

(() => {
  "use strict";

  const SUPABASE_URL =
    "https://qaffnwxllwlzfuysmaiy.supabase.co";

  const SUPABASE_PUBLISHABLE_KEY =
    "sb_publishable_-UGP0F7EwY392tOoEbf8rQ_e3LKQs-F";

  if (!window.supabase || !window.supabase.createClient) {
    console.error(
      "[HEXRELOAD] Supabase library failed to load."
    );

    window.HEX_SUPABASE_CONFIG = {
      configured: false,
      error: "Supabase library unavailable"
    };

    return;
  }

  try {
    window.HEX_SUPABASE = window.supabase.createClient(
      SUPABASE_URL,
      SUPABASE_PUBLISHABLE_KEY,
      {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true
        }
      }
    );

    window.HEX_SUPABASE_CONFIG = {
      configured: true,
      url: SUPABASE_URL
    };

    console.log(
      "[HEXRELOAD] Supabase client initialized."
    );

  } catch (error) {
    console.error(
      "[HEXRELOAD] Supabase initialization failed:",
      error
    );

    window.HEX_SUPABASE_CONFIG = {
      configured: false,
      error: error.message
    };
  }
})();
