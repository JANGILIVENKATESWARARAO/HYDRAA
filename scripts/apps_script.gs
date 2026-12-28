// Apps Script Web App for HYDRAA (v2)
//
// What changed in v2
// - Every request must send the sync key. Set it once in
//   Project Settings > Script properties: HYDRAA_KEY = <long random text>.
//   Until HYDRAA_KEY is set, requests are still accepted (so nothing breaks
//   while you upgrade), and responses report keyConfigured: false.
// - New "applyOps" action: the app sends only what changed (add, edit, delete,
//   settings). Changes are merged under a lock, so two devices no longer
//   overwrite each other.
// - Records keep a stable ID in a new "ID" column of HYDRAA Log.
// - Extra settings (quiet hours, custom drinks, amount buttons, setup done)
//   are stored in HYDRAA Config.
//
// Deploy: Deploy > Manage deployments > Edit > Version: New version > Deploy.
// After that, set the Google Sheet's sharing to "Restricted". The app no
// longer reads the public sheet link.

var SPREADSHEET_ID = "1_jPbHTTKCmEq_KopWPinVKXymWT7npVlfpgxmLi2nss";

var LOG_SHEET = "HYDRAA Log";
var CONFIG_SHEET = "HYDRAA Config";
var GOALS_SHEET = "Daily Goals";

var LOG_HEADER = [
  "Date",
  "Time",
  "Drink Type",
  "Amount (ml)",
  "Type",
  "Source",
  "Snooze (min)",
  "Water Total (ml)",
  "Daily Goal (ml)",
  "ID",
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function jsonOutput(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(
    ContentService.MimeType.JSON,
  );
}

function getExpectedKey() {
  return PropertiesService.getScriptProperties().getProperty("HYDRAA_KEY") || "";
}

function isAuthorized(providedKey) {
  var expected = getExpectedKey();
  if (!expected) return true; // not configured yet: stay compatible
  return String(providedKey || "") === expected;
}

function getString(value) {
  return value === null || value === undefined ? "" : String(value).trim();
}

function parseNumber(value, fallback) {
  if (value === "" || value === null || value === undefined) return fallback;
  var n = Number(value);
  return isNaN(n) ? fallback : n;
}

function parseBoolean(value, fallback) {
  if (value === true || value === false) return value;
  var text = getString(value).toLowerCase();
  if (text === "true") return true;
  if (text === "false") return false;
  return fallback;
}

function formatDate(value) {
  var tz = Session.getScriptTimeZone();
  if (value instanceof Date) return Utilities.formatDate(value, tz, "yyyy-MM-dd");
  var text = getString(value);
  if (!text) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  var parsed = new Date(text);
  if (!isNaN(parsed.getTime())) return Utilities.formatDate(parsed, tz, "yyyy-MM-dd");
  return text;
}

function formatTime(value) {
  var tz = Session.getScriptTimeZone();
  if (value instanceof Date) return Utilities.formatDate(value, tz, "HH:mm:ss");
  var text = getString(value);
  if (!text) return "";
  if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(text)) {
    var parts = text.split(":");
    while (parts.length < 3) parts.push("00");
    return parts
      .map(function (p) {
        return ("0" + p).slice(-2);
      })
      .join(":");
  }
  var parsed = new Date(text);
  if (!isNaN(parsed.getTime())) return Utilities.formatDate(parsed, tz, "HH:mm:ss");
  var asTimeOnly = new Date("1970-01-01T" + text);
  if (!isNaN(asTimeOnly.getTime())) {
    return Utilities.formatDate(asTimeOnly, tz, "HH:mm:ss");
  }
  return text;
}

function formatHHMM(value, fallback) {
  var t = formatTime(value);
  return /^\d{2}:\d{2}/.test(t) ? t.slice(0, 5) : fallback;
}

// ─── Web app entry points ─────────────────────────────────────────────────────

function doGet(e) {
  try {
    var params = (e && e.parameter) || {};
    var action = params.action || "";
    var ss = SpreadsheetApp.openById(SPREADSHEET_ID);

    if (action === "getState" || action === "getXml" || action === "getAllCsv") {
      if (!isAuthorized(params.key)) {
        return jsonOutput({ ok: false, error: "unauthorized" });
      }
    }

    if (action === "getState") {
      var result = readState(ss);
      return jsonOutput({
        ok: true,
        state: result.state,
        theme: result.theme,
        keyConfigured: !!getExpectedKey(),
      });
    }

    if (action === "getXml" || action === "getAllCsv") {
      var sheetsData = {};
      ss.getSheets().forEach(function (sheet) {
        sheetsData[sheet.getName()] = sheet.getDataRange().getValues();
      });
      return ContentService.createTextOutput(
        buildWorkbookXmlFromSheets(sheetsData),
      ).setMimeType(ContentService.MimeType.TEXT);
    }

    // Health check only. No data is returned without a key.
    return jsonOutput({ ok: true, version: 2, keyConfigured: !!getExpectedKey() });
  } catch (err) {
    return jsonOutput({ ok: false, error: String(err) });
  }
}

function doPost(e) {
  try {
    var payload = parsePostPayload(e);
    if (!payload) return jsonOutput({ ok: false, error: "no post data" });

    var key = payload.key || (e && e.parameter && e.parameter.key) || "";
    if (!isAuthorized(key)) return jsonOutput({ ok: false, error: "unauthorized" });

    var ss = SpreadsheetApp.openById(SPREADSHEET_ID);
    var lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      if (payload.action === "applyOps") {
        var current = readState(ss);
        var next = applyOpsToState(current.state, payload.ops || []);
        var theme =
          payload.theme === "light" || payload.theme === "dark"
            ? payload.theme
            : current.theme;
        writeState(ss, next, theme);
        var saved = readState(ss);
        return jsonOutput({
          ok: true,
          state: saved.state,
          theme: saved.theme,
          keyConfigured: !!getExpectedKey(),
        });
      }

      // Legacy full save (v1 clients): replaces everything.
      if (payload.state && typeof payload.state === "object") {
        writeState(ss, payload.state, payload.theme || "dark");
        return jsonOutput({ ok: true });
      }
    } finally {
      lock.releaseLock();
    }

    return jsonOutput({ ok: false, error: "unknown action" });
  } catch (err) {
    Logger.log("doPost error: " + err);
    return jsonOutput({ ok: false, error: String(err) });
  }
}

function parsePostPayload(e) {
  var raw = e && e.postData && e.postData.contents ? e.postData.contents : "";
  var payload = null;
  if (e && e.parameter && e.parameter.payload) {
    try {
      payload = JSON.parse(e.parameter.payload);
    } catch (err) {
      payload = null;
    }
  }
  if (!payload && raw) {
    try {
      payload = JSON.parse(raw);
    } catch (err) {
      payload = null;
    }
  }
  return payload && typeof payload === "object" ? payload : null;
}

// ─── Merge ────────────────────────────────────────────────────────────────────

var SETTINGS_FIELDS = [
  "dailyGoal",
  "dailyGoals",
  "reminderInterval",
  "snoozeDurations",
  "reminderEnabled",
  "soundChoice",
  "soundVolume",
  "soundEnabled",
  "notificationQuickDrinkAmount",
  "notificationQuickSnoozeMinutes",
  "quietHoursEnabled",
  "quietHoursStart",
  "quietHoursEnd",
  "customDrinks",
  "amountPresets",
  "onboarded",
];

function applyOpsToState(state, ops) {
  var records = (state.records || []).slice();
  for (var i = 0; i < ops.length; i++) {
    var op = ops[i] || {};
    if (op.op === "upsert" && op.record && op.record.id) {
      var rec = cleanRecord(op.record);
      var found = false;
      for (var j = 0; j < records.length; j++) {
        if (records[j].id === rec.id) {
          records[j] = rec;
          found = true;
          break;
        }
      }
      if (!found) records.push(rec);
    } else if (op.op === "delete" && op.id) {
      records = records.filter(function (r) {
        return r.id !== String(op.id);
      });
    } else if (op.op === "settings" && op.patch && typeof op.patch === "object") {
      for (var k = 0; k < SETTINGS_FIELDS.length; k++) {
        var f = SETTINGS_FIELDS[k];
        if (op.patch.hasOwnProperty(f)) state[f] = op.patch[f];
      }
    }
  }
  state.records = records;
  return state;
}

function cleanRecord(r) {
  return {
    id: String(r.id),
    date: formatDate(r.date),
    time: formatTime(r.time),
    timestamp: Number(r.timestamp) || 0,
    amount: Number(r.amount) || 0,
    drinkType: getString(r.drinkType) || "water",
    type: r.type === "snooze" || r.type === "skip" ? r.type : "drink",
    source: r.source === "reminder" ? "reminder" : "manual",
    snoozeDuration: Number(r.snoozeDuration) || undefined,
    dailyWaterTotal: Number(r.dailyWaterTotal) || 0,
    dailyGoal: Number(r.dailyGoal) || "",
  };
}

// ─── Read ─────────────────────────────────────────────────────────────────────

function readState(ss) {
  var drinkMap = {
    // legacy capitalised labels kept for sheets written before raw keys were stored
    Water: "water",
    Milk: "milk",
    Caffeine: "caffeine",
    Coffee: "caffeine",
    Tea: "caffeine",
    Soda: "soda",
    Juice: "juice",
  };

  var state = {
    records: [],
    dailyGoal: 2500,
    dailyGoals: [],
    reminderInterval: 30,
    snoozeDurations: [5, 10, 15, 30],
    reminderEnabled: true,
    soundChoice: "gentle",
    soundVolume: 0.7,
    soundEnabled: true,
    notificationQuickDrinkAmount: 100,
    notificationQuickSnoozeMinutes: 10,
    quietHoursEnabled: false,
    quietHoursStart: "22:00",
    quietHoursEnd: "07:00",
    customDrinks: [],
    amountPresets: [50, 100, 150, 200, 300],
    onboarded: false,
  };
  var theme = "dark";

  var logSheet = ss.getSheetByName(LOG_SHEET);
  if (logSheet) {
    var rows = logSheet.getDataRange().getValues();
    var records = [];
    for (var i = 1; i < rows.length; i++) {
      var row = rows[i];
      var date = formatDate(row[0]);
      var time = formatTime(row[1]);
      if (!date || !time) continue;
      var drinkLabel = getString(row[2]);
      var typeText = getString(row[4]).toLowerCase();
      var logDailyGoal = parseNumber(row[8], state.dailyGoal);
      if (isFinite(logDailyGoal) && logDailyGoal >= 0) state.dailyGoal = logDailyGoal;
      var timestamp = new Date(date + "T" + time).getTime();
      if (!isFinite(timestamp)) timestamp = Date.now() + i;
      records.push({
        id: getString(row[9]),
        date: date,
        time: time,
        timestamp: timestamp,
        amount: parseNumber(row[3], 0),
        drinkType: drinkMap[drinkLabel] || drinkLabel || "water",
        type:
          typeText === "snoozed" || typeText === "snooze"
            ? "snooze"
            : typeText === "skipped" || typeText === "skip"
              ? "skip"
              : "drink",
        source: getString(row[5]).toLowerCase() === "reminder" ? "reminder" : "manual",
        snoozeDuration: parseNumber(row[6], 0) || undefined,
        dailyWaterTotal: parseNumber(row[7], 0),
      });
    }
    records.sort(function (a, b) {
      return b.timestamp - a.timestamp;
    });
    // Rows written before v2 have no ID: derive one the same way the app does.
    var seen = {};
    records.forEach(function (r) {
      if (r.id) {
        seen[r.id] = (seen[r.id] || 0) + 1;
        return;
      }
      var base = String(r.timestamp);
      var count = seen[base] || 0;
      seen[base] = count + 1;
      r.id = count === 0 ? base : base + "-" + (count + 1);
    });
    state.records = records;
  }

  var cfgSheet = ss.getSheetByName(CONFIG_SHEET);
  if (cfgSheet) {
    var cfgRows = cfgSheet.getDataRange().getValues();
    for (var j = 0; j < cfgRows.length; j++) {
      var key = getString(cfgRows[j][0]);
      var value = cfgRows[j][1];
      if (!key) continue;
      if (key === "Daily Goal") state.dailyGoal = parseNumber(value, state.dailyGoal);
      if (key === "Reminder Interval")
        state.reminderInterval = parseNumber(value, state.reminderInterval);
      if (key === "Snooze Durations") {
        var parsed = getString(value)
          .split(",")
          .map(function (p) {
            return parseNumber(p, NaN);
          })
          .filter(function (n) {
            return isFinite(n) && n > 0;
          });
        if (parsed.length) state.snoozeDurations = parsed;
      }
      if (key === "Reminder Enabled")
        state.reminderEnabled = parseBoolean(value, state.reminderEnabled);
      if (key === "Sound Choice" && getString(value)) state.soundChoice = getString(value);
      if (key === "Sound Volume") state.soundVolume = parseNumber(value, state.soundVolume);
      if (key === "Sound Enabled") state.soundEnabled = parseBoolean(value, state.soundEnabled);
      if (key === "Notification Drink Amount")
        state.notificationQuickDrinkAmount = parseNumber(
          value,
          state.notificationQuickDrinkAmount,
        );
      if (key === "Notification Snooze Minutes")
        state.notificationQuickSnoozeMinutes = parseNumber(
          value,
          state.notificationQuickSnoozeMinutes,
        );
      if (key === "Quiet Hours Enabled")
        state.quietHoursEnabled = parseBoolean(value, state.quietHoursEnabled);
      if (key === "Quiet Hours Start")
        state.quietHoursStart = formatHHMM(value, state.quietHoursStart);
      if (key === "Quiet Hours End")
        state.quietHoursEnd = formatHHMM(value, state.quietHoursEnd);
      if (key === "Amount Presets") {
        var amounts = getString(value)
          .split(",")
          .map(function (p) {
            return parseNumber(p, NaN);
          })
          .filter(function (n) {
            return isFinite(n) && n > 0;
          });
        if (amounts.length) state.amountPresets = amounts;
      }
      if (key === "Custom Drinks") {
        try {
          var list = JSON.parse(getString(value) || "[]");
          if (Array.isArray(list)) state.customDrinks = list;
        } catch (err) {
          // keep default
        }
      }
      if (key === "Onboarded") state.onboarded = parseBoolean(value, state.onboarded);
      if (key === "Theme") {
        var themeValue = getString(value).toLowerCase();
        if (themeValue === "light" || themeValue === "dark") theme = themeValue;
      }
    }
  }

  var goalsSheet = ss.getSheetByName(GOALS_SHEET);
  if (goalsSheet) {
    var goalRows = goalsSheet.getDataRange().getValues();
    var dailyGoals = [];
    for (var m = 1; m < goalRows.length; m++) {
      var gDate = formatDate(goalRows[m][0]);
      var goal = parseNumber(goalRows[m][1], NaN);
      if (gDate && isFinite(goal) && goal >= 0) dailyGoals.push({ date: gDate, goal: goal });
    }
    state.dailyGoals = dailyGoals;
  }

  return { state: state, theme: theme };
}

// ─── Write ────────────────────────────────────────────────────────────────────

function writeState(ss, state, theme) {
  var log = ss.getSheetByName(LOG_SHEET) || ss.insertSheet(LOG_SHEET);
  log.clear();
  var rows = [LOG_HEADER];
  var stateRecords = (state.records || []).slice().sort(function (a, b) {
    return (Number(b.timestamp) || 0) - (Number(a.timestamp) || 0);
  });
  for (var i = 0; i < stateRecords.length; i++) {
    var r = stateRecords[i] || {};
    rows.push([
      r.date || "",
      r.time || "",
      r.drinkType || "water",
      Number(r.amount) || 0,
      r.type === "snooze" ? "Snoozed" : r.type === "skip" ? "Skipped" : "Drink",
      r.source === "reminder" ? "Reminder" : "Manual",
      Number(r.snoozeDuration) || "",
      Number(r.dailyWaterTotal) || 0,
      Number(r.dailyGoal) || "",
      String(r.id || ""),
    ]);
  }
  log.getRange(1, 10, rows.length, 1).setNumberFormat("@"); // keep IDs as text
  log.getRange(1, 1, rows.length, LOG_HEADER.length).setValues(rows);

  var cfg = ss.getSheetByName(CONFIG_SHEET) || ss.insertSheet(CONFIG_SHEET);
  cfg.clear();
  var configRows = [
    ["Daily Goal", String(Number(state.dailyGoal) || 2500)],
    ["Reminder Interval", String(Number(state.reminderInterval) || 30)],
    ["Snooze Durations", (state.snoozeDurations || []).join(",")],
    ["Reminder Enabled", state.reminderEnabled === false ? "false" : "true"],
    ["Sound Choice", state.soundChoice || "gentle"],
    ["Sound Volume", String(Number(state.soundVolume) || 0.7)],
    ["Sound Enabled", state.soundEnabled === false ? "false" : "true"],
    ["Notification Drink Amount", String(Number(state.notificationQuickDrinkAmount) || 100)],
    ["Notification Snooze Minutes", String(Number(state.notificationQuickSnoozeMinutes) || 10)],
    ["Quiet Hours Enabled", state.quietHoursEnabled ? "true" : "false"],
    ["Quiet Hours Start", formatHHMM(state.quietHoursStart, "22:00")],
    ["Quiet Hours End", formatHHMM(state.quietHoursEnd, "07:00")],
    ["Amount Presets", (state.amountPresets || []).join(",")],
    ["Custom Drinks", JSON.stringify(state.customDrinks || [])],
    ["Onboarded", state.onboarded ? "true" : "false"],
    ["Theme", theme === "light" ? "light" : "dark"],
    ["Exported At", new Date().toLocaleString()],
  ];
  // Plain text so Sheets does not turn "22:00" into a time value.
  cfg.getRange(1, 2, configRows.length, 1).setNumberFormat("@");
  cfg.getRange(1, 1, configRows.length, 2).setValues(configRows);

  var goals = ss.getSheetByName(GOALS_SHEET) || ss.insertSheet(GOALS_SHEET);
  goals.clear();
  var goalRows = [["Date", "Goal (ml)"]];
  var stateGoals = (state.dailyGoals || []).slice().reverse();
  for (var j = 0; j < stateGoals.length; j++) {
    var g = stateGoals[j] || {};
    goalRows.push([g.date || "", Number(g.goal) || 0]);
  }
  goals.getRange(1, 1, goalRows.length, 2).setValues(goalRows);
}

// ─── Excel export ─────────────────────────────────────────────────────────────

function buildWorkbookXmlFromSheets(sheetsData) {
  var tz = Session.getScriptTimeZone();

  function esc(value) {
    if (value === null || value === undefined) return "";
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }

  function cellXml(value, isHeader) {
    var type = "String";
    var normalized = value;
    if (value instanceof Date) {
      var d = Utilities.formatDate(value, tz, "yyyy-MM-dd");
      var t = Utilities.formatDate(value, tz, "HH:mm:ss");
      normalized = d === "1899-12-30" ? t : t === "00:00:00" ? d : d + " " + t;
    } else if (typeof value === "number") {
      type = "Number";
    } else if (typeof value === "string" && value.trim() !== "" && !isNaN(Number(value))) {
      type = "Number";
      normalized = Number(value);
    }
    var styleAttr = isHeader ? ' ss:StyleID="h"' : "";
    return (
      "<Cell" + styleAttr + '><Data ss:Type="' + type + '">' + esc(normalized) + "</Data></Cell>"
    );
  }

  var workbook = [];
  workbook.push('<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?>');
  workbook.push(
    '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">',
  );
  workbook.push("<Styles>");
  workbook.push(
    '<Style ss:ID="h"><Font ss:Bold="1" ss:Color="#000000"/><Interior ss:Color="#95B9F3" ss:Pattern="Solid"/></Style>',
  );
  workbook.push(
    '<Style ss:ID="s"><Font ss:Bold="1"/><Interior ss:Color="#E8F4FD" ss:Pattern="Solid"/></Style>',
  );
  workbook.push("</Styles>");

  Object.keys(sheetsData).forEach(function (sheetName) {
    var rows = sheetsData[sheetName] || [];
    workbook.push('<Worksheet ss:Name="' + esc(sheetName) + '"><Table>');
    rows.forEach(function (row, index) {
      var isHeader = index === 0 && sheetName !== CONFIG_SHEET;
      workbook.push(
        "<Row>" +
          row
            .map(function (v) {
              return cellXml(v, isHeader);
            })
            .join("") +
          "</Row>",
      );
    });
    workbook.push("</Table></Worksheet>");
  });

  workbook.push("</Workbook>");
  return workbook.join("\n");
}
