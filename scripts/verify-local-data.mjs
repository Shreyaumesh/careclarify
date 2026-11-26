#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const database = resolve(process.cwd(), process.argv[2] || "dev.db");

if (!existsSync(database)) {
  console.error("Database file was not found. No data was changed.");
  process.exit(1);
}

function query(sql) {
  return execFileSync("sqlite3", [database, "-noheader", "-batch", sql], {
    encoding: "utf8",
  }).trim();
}

const checks = {
  users: query("SELECT COUNT(*) FROM User;"),
  documents: query("SELECT COUNT(*) FROM Document;"),
  analyses: query("SELECT COUNT(*) FROM AnalysisResult;"),
  chatSessions: query("SELECT COUNT(*) FROM ChatSession;"),
  chatMessages: query("SELECT COUNT(*) FROM ChatMessage;"),
  orphanDocuments: query("SELECT COUNT(*) FROM Document d LEFT JOIN User u ON u.id = d.userId WHERE d.userId IS NOT NULL AND u.id IS NULL;"),
  orphanAnalyses: query("SELECT COUNT(*) FROM AnalysisResult a LEFT JOIN Document d ON d.id = a.documentId WHERE d.id IS NULL;"),
  orphanSessions: query("SELECT COUNT(*) FROM ChatSession s LEFT JOIN User u ON u.id = s.userId WHERE u.id IS NULL;"),
  orphanMessages: query("SELECT COUNT(*) FROM ChatMessage m LEFT JOIN ChatSession s ON s.id = m.sessionId WHERE s.id IS NULL;"),
  foreignKeyViolations: query("PRAGMA foreign_key_check;") || "0",
};

console.log(JSON.stringify(checks, null, 2));

if (Object.entries(checks).some(([key, value]) => key.startsWith("orphan") && value !== "0") || checks.foreignKeyViolations !== "0") {
  process.exitCode = 2;
}
