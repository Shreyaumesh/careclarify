#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const args = process.argv.slice(2);
const argument = (name) => {
  const index = args.indexOf(name);
  return index >= 0 ? args[index + 1] : undefined;
};
const sourceArgument = argument("--source");
const outputArgument = argument("--out");

if (!sourceArgument || !outputArgument) {
  console.error("Usage: node scripts/export-sqlite-to-json.mjs --source /path/to/copied-dev.db --out /secure/path/export.json");
  process.exit(1);
}

const source = resolve(process.cwd(), sourceArgument);
const output = resolve(process.cwd(), outputArgument);
const liveDatabase = resolve(process.cwd(), "dev.db");

if (source === liveDatabase) {
  console.error("Refusing to export the live dev.db directly. Export a verified copied snapshot instead.");
  process.exit(1);
}
if (!existsSync(source)) {
  console.error("SQLite source file was not found. No data was changed.");
  process.exit(1);
}

function rows(table) {
  const raw = execFileSync("sqlite3", ["-readonly", source, "-json", `SELECT * FROM \"${table}\" ORDER BY id;`], {
    encoding: "utf8",
  });
  return JSON.parse(raw || "[]");
}

function hash(value) {
  return createHash("sha256").update(value).digest("hex");
}

const tables = ["User", "Document", "AnalysisResult", "ChatSession", "ChatMessage"];
const data = Object.fromEntries(tables.map((table) => [table, rows(table)]));
const exportPayload = {
  format: "careclarify-sqlite-export-v1",
  sourceSha256: hash(readFileSync(source)),
  tables: data,
  logicalTableSha256: Object.fromEntries(
    tables.map((table) => [table, hash(JSON.stringify(data[table]))])
  ),
};

writeFileSync(output, `${JSON.stringify(exportPayload, null, 2)}\n`, { encoding: "utf8", flag: "wx" });
console.log(JSON.stringify({ output, sourceSha256: exportPayload.sourceSha256, records: Object.fromEntries(tables.map((table) => [table, data[table].length])), logicalTableSha256: exportPayload.logicalTableSha256 }, null, 2));
