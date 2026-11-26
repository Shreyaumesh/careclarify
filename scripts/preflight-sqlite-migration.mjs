#!/usr/bin/env node
import { execFileSync } from "node:child_process";
import { existsSync, statSync } from "node:fs";
import { basename, resolve } from "node:path";

const source = resolve(process.cwd(), process.argv[2] || "dev.db");
const uploadsDirectory = resolve(process.cwd(), process.argv[3] || "uploads");

if (!existsSync(source)) {
  console.error("SQLite source file was not found. No data was changed.");
  process.exit(1);
}

function query(sql) {
  return execFileSync("sqlite3", ["-readonly", source, "-noheader", "-batch", sql], {
    encoding: "utf8",
  }).trim();
}

function count(sql) {
  return Number(query(sql) || "0");
}

const filePaths = query("SELECT filePath FROM Document ORDER BY id;")
  .split("\n")
  .filter(Boolean);
const missingFiles = filePaths.filter((filePath) => !existsSync(resolve(uploadsDirectory, basename(filePath))));

const result = {
  source,
  sourceBytes: statSync(source).size,
  records: {
    users: count("SELECT COUNT(*) FROM User;"),
    documents: count("SELECT COUNT(*) FROM Document;"),
    analyses: count("SELECT COUNT(*) FROM AnalysisResult;"),
    chatSessions: count("SELECT COUNT(*) FROM ChatSession;"),
    chatMessages: count("SELECT COUNT(*) FROM ChatMessage;"),
  },
  relationships: {
    orphanDocuments: count("SELECT COUNT(*) FROM Document d LEFT JOIN User u ON u.id = d.userId WHERE d.userId IS NOT NULL AND u.id IS NULL;"),
    orphanAnalyses: count("SELECT COUNT(*) FROM AnalysisResult a LEFT JOIN Document d ON d.id = a.documentId WHERE d.id IS NULL;"),
    orphanSessions: count("SELECT COUNT(*) FROM ChatSession s LEFT JOIN User u ON u.id = s.userId WHERE u.id IS NULL;"),
    orphanMessages: count("SELECT COUNT(*) FROM ChatMessage m LEFT JOIN ChatSession s ON s.id = m.sessionId WHERE s.id IS NULL;"),
    foreignKeyViolations: query("PRAGMA foreign_key_check;") ? 1 : 0,
  },
  migrationExceptions: {
    documentsWithoutOwner: count("SELECT COUNT(*) FROM Document WHERE userId IS NULL;"),
    legacyUploadPaths: count("SELECT COUNT(*) FROM Document WHERE filePath LIKE '/uploads/%';"),
    duplicateFilePaths: count("SELECT COUNT(*) FROM (SELECT filePath FROM Document GROUP BY filePath HAVING COUNT(*) > 1);"),
    invalidJson: {
      documentExtracted: count("SELECT COUNT(*) FROM Document WHERE extracted IS NOT NULL AND json_valid(extracted) = 0;"),
      analysisLabMetrics: count("SELECT COUNT(*) FROM AnalysisResult WHERE json_valid(labMetrics) = 0;"),
      analysisPrescriptions: count("SELECT COUNT(*) FROM AnalysisResult WHERE json_valid(prescriptions) = 0;"),
      analysisSafetyAlerts: count("SELECT COUNT(*) FROM AnalysisResult WHERE json_valid(safetyAlerts) = 0;"),
      analysisDoctorQuestions: count("SELECT COUNT(*) FROM AnalysisResult WHERE json_valid(doctorQuestions) = 0;"),
    },
  },
  files: {
    referenced: filePaths.length,
    missing: missingFiles,
  },
};

console.log(JSON.stringify(result, null, 2));

const relationshipFailure = Object.values(result.relationships).some((value) => value !== 0);
const invalidJson = Object.values(result.migrationExceptions.invalidJson).some((value) => value !== 0);
if (relationshipFailure || invalidJson || missingFiles.length) process.exitCode = 2;
