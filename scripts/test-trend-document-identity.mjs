import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Trend points must be tied to their source document. Same dates and values are
// not sufficient evidence that two uploaded records are duplicates.
const source = readFileSync(new URL("../app/dashboard/trends/page.tsx", import.meta.url), "utf8");
assert.match(source, /key: `document-\$\{reading\.documentId\}`/);
assert.doesNotMatch(source, /dateKey.*reading\.value|dateKey}::\$\{reading\.value/);

const readings = [
  { documentId: 41, date: "2026-11-26", value: 13.8 },
  { documentId: 42, date: "2026-11-26", value: 13.8 },
];
const points = readings.map((reading) => ({ key: `document-${reading.documentId}`, ...reading }));
assert.equal(points.length, 2);
assert.notEqual(points[0].key, points[1].key);
console.log("Trend document-identity regression cases passed.");
