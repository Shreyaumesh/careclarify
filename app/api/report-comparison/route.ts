import { NextResponse } from "next/server";
import { requireSession } from "@/lib/auth";
import { getAccessibleRecords, getMetrics, recordDate } from "@/lib/health-records";

type Reading = ReturnType<typeof getMetrics>[number];

function normalizedName(value: string) { return value.trim().toLowerCase().replace(/\s+/g, " "); }

export async function POST(request: Request) {
  try {
    const auth = await requireSession();
    if (auth.error) return auth.error;
    const body = await request.json().catch(() => ({}));
    const earlierId = Number(body.earlierId);
    const laterId = Number(body.laterId);
    if (!Number.isSafeInteger(earlierId) || !Number.isSafeInteger(laterId) || earlierId <= 0 || laterId <= 0 || earlierId === laterId) {
      return NextResponse.json({ success: false, error: "Choose two different valid reports." }, { status: 400 });
    }
    const records = await getAccessibleRecords(auth.userId, [earlierId, laterId]);
    const earlier = records.find((record) => record.id === earlierId);
    const later = records.find((record) => record.id === laterId);
    if (!earlier || !later) return NextResponse.json({ success: false, error: "One or both selected reports are unavailable." }, { status: 404 });

    const group = (readings: Reading[]) => {
      const map = new Map<string, Reading[]>();
      for (const reading of readings) {
        if (/^[<>≤≥]/.test(reading.rawValue.trim())) continue;
        const key = `${normalizedName(reading.testName)}::${reading.unit}`;
        map.set(key, [...(map.get(key) || []), reading]);
      }
      return map;
    };
    const early = group(getMetrics(earlier));
    const late = group(getMetrics(later));
    const readingsByName = (values: Map<string, Reading[]>) => {
      const grouped = new Map<string, Reading[]>();
      for (const readings of values.values()) {
        const name = normalizedName(readings[0].testName);
        grouped.set(name, [...(grouped.get(name) || []), ...readings]);
      }
      return grouped;
    };
    const earlyByName = readingsByName(early);
    const lateByName = readingsByName(late);
    const mismatchedNames = new Set([...earlyByName.keys()].filter((name) => {
      const earlyUnits = new Set((earlyByName.get(name) || []).map((reading) => reading.unit));
      const lateUnits = new Set((lateByName.get(name) || []).map((reading) => reading.unit));
      return earlyUnits.size > 0 && lateUnits.size > 0 && ![...earlyUnits].some((unit) => lateUnits.has(unit));
    }));
    const keys = new Set([...early.keys(), ...late.keys()]);
    const mismatchRows = [...mismatchedNames].map((name) => {
      const earlierValues = earlyByName.get(name) || [];
      const laterValues = lateByName.get(name) || [];
      return { measurement: earlierValues[0]?.testName || laterValues[0]?.testName || name, unit: "different units", state: "unit-mismatch", earlier: earlierValues.map((reading) => reading.rawValue).join("; "), later: laterValues.map((reading) => reading.rawValue).join("; "), difference: null, earlierReferenceRange: earlierValues[0]?.metric.referenceRange || null, laterReferenceRange: laterValues[0]?.metric.referenceRange || null, note: "The reports use different units. CareClarify did not convert or compare these values." };
    });
    const rows = [...keys].filter((key) => !mismatchedNames.has(key.split("::")[0])).map((key) => {
      const earlierValues = early.get(key) || [];
      const laterValues = late.get(key) || [];
      const first = earlierValues[0];
      const second = laterValues[0];
      if (earlierValues.length > 1 || laterValues.length > 1) return { measurement: (first || second).testName, unit: (first || second).unit, state: "duplicate", earlier: first?.rawValue || null, later: second?.rawValue || null, difference: null, earlierReferenceRange: first?.metric.referenceRange || null, laterReferenceRange: second?.metric.referenceRange || null, note: "More than one matching value appears in a selected report, so no single comparison was calculated." };
      if (!first || !second) return { measurement: (first || second).testName, unit: (first || second).unit, state: "missing", earlier: first?.rawValue || null, later: second?.rawValue || null, difference: null, earlierReferenceRange: first?.metric.referenceRange || null, laterReferenceRange: second?.metric.referenceRange || null, note: first ? "No matching numerical value was found in the later report." : "No matching numerical value was found in the earlier report." };
      const difference = second.numericValue - first.numericValue;
      return { measurement: first.testName, unit: first.unit, state: "comparable", earlier: first.rawValue, later: second.rawValue, difference, earlierReferenceRange: first.metric.referenceRange || null, laterReferenceRange: second.metric.referenceRange || null, note: `The recorded ${first.testName} value changed from the earlier report to the later report. This is a numerical difference, not a medical conclusion.`, earlierSource: first.metric.sourceReference || null, laterSource: second.metric.sourceReference || null };
    }).concat(mismatchRows).sort((a, b) => a.measurement.localeCompare(b.measurement));
    return NextResponse.json({ success: true, earlier: { id: earlier.id, title: earlier.title, date: recordDate(earlier) }, later: { id: later.id, title: later.title, date: recordDate(later) }, rows, referenceRange: "Stored laboratory reference ranges are shown with each available reading. Clinical interpretation depends on the applicable laboratory range and context." }, { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("Report comparison error:", error);
    return NextResponse.json({ success: false, error: "Unable to compare these reports." }, { status: 500 });
  }
}
