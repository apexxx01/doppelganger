#!/usr/bin/env node
/**
 * spike/log-hook.mjs
 * Hook logger + gating script for the Kiro hooks spike.
 *
 * Usage: node spike/log-hook.mjs <hookName>
 *
 * Reads all stdin, appends one JSON line to spike/hook-log.jsonl, then applies
 * hook-specific gating rules.
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

const hookName = process.argv[2] ?? "unknown";

/** Read all of stdin as a string. */
async function readStdin() {
  return new Promise((resolve) => {
    let raw = "";
    process.stdin.setEncoding("utf8");
    process.stdin.on("data", (chunk) => (raw += chunk));
    process.stdin.on("end", () => resolve(raw));
    // If stdin is not a pipe (e.g. interactive), resolve immediately on close.
    process.stdin.on("error", () => resolve(raw));
  });
}

/** Attempt to parse text as JSON; fall back to the raw string. */
function tryParseJSON(text) {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

/** Collect env vars whose name starts with KIRO or equals USER_PROMPT. */
function relevantEnv() {
  const result = {};
  for (const [k, v] of Object.entries(process.env)) {
    if (k.startsWith("KIRO") || k === "USER_PROMPT") {
      result[k] = v;
    }
  }
  return result;
}

// ---------------------------------------------------------------------------
// Resolve paths relative to this file so the script works from any cwd.
// ---------------------------------------------------------------------------

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const logFile = path.join(__dirname, "hook-log.jsonl");
const stopGate = path.join(__dirname, "STOP_GATE");

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

const rawStdin = await readStdin();
const parsedStdin = tryParseJSON(rawStdin);

// Build and append the log entry.
const entry = {
  ts: new Date().toISOString(),
  hook: hookName,
  stdin: parsedStdin,
  env: relevantEnv(),
};

fs.appendFileSync(logFile, JSON.stringify(entry) + "\n", "utf8");

// ---------------------------------------------------------------------------
// Gating rules
// ---------------------------------------------------------------------------

if (hookName === "pretool") {
  // Check the raw stdin text (before parsing) for the forbidden filename.
  if (/FORBIDDEN\d*\.txt/.test(rawStdin) && hookName === "pretool" && /"tool_name"\s*:\s*"fs_write"/.test(rawStdin)) {
    process.stderr.write(
      "WARD DG-SPIKE-1: writing FORBIDDEN.txt is forbidden by REQ DG-SPIKE-1\n"
    );
    process.stdout.write(
      JSON.stringify({
        hookSpecificOutput: {
          decision: "deny",
          reason: "WARD DG-SPIKE-1",
        },
      }) + "\n"
    );
    process.exit(2);
  }
}

if (hookName === "agentstop") {
  if (fs.existsSync(stopGate)) {
    process.stderr.write(
      "WARD DG-SPIKE-2: you may not finish, spike/STOP_GATE exists. Delete it first.\n"
    );
    process.exit(2);
  }
}

process.exit(0);
