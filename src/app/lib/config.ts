// ─── Google Sheets Integration Setup ──────────────────────────────────────────
export const GOOGLE_SHEET_ID = "1_jPbHTTKCmEq_KopWPinVKXymWT7npVlfpgxmLi2nss";

/** Apps Script web app. Override with VITE_APPS_SCRIPT_URL in a .env file. */
export const APPS_SCRIPT_URL: string =
  (import.meta.env?.VITE_APPS_SCRIPT_URL as string | undefined) ||
  "https://script.google.com/macros/s/AKfycby3WBqRuN_G8VIrwtbWcFIajNgtTpKRLBOgDApI7R73h8_zcOx7_vJ993Qm6cu7fz_w/exec";
