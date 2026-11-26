export interface ParsedMeasurement {
  testName: string;
  numericValue: number;
  unit: string;
  rawValue: string;
}

function canonicalName(name: string): string {
  const normalized = name.trim().toLowerCase().replace(/\s+/g, " ");

  const aliases: Record<string, string> = {
    "fasting glucose": "Fasting blood glucose",
    "fasting blood sugar": "Fasting blood glucose",
    "fasting blood glucose": "Fasting blood glucose",
  };

  return aliases[normalized] ||
    name.trim().replace(/\s+/g, " ");
}

export function isImagingDocument(type: string): boolean {
  const normalized = type.toLowerCase();
  return normalized.includes("xray") || normalized.includes("x-ray");
}

export function parseMetricReadings(
  testName: string,
  value: string
): ParsedMeasurement[] {
  const rawValue = value.trim();
  if (!rawValue) return [];

  const name = canonicalName(testName);

  // Blood pressure is a paired measurement, not one scalar number.
  const bp = rawValue.match(
    /^(\d{2,3})\s*\/\s*(\d{2,3})\s*mm\s*hg$/i
  );

  if (bp && name.toLowerCase() === "blood pressure") {
    return [
      {
        testName: "Blood Pressure (Systolic)",
        numericValue: Number(bp[1]),
        unit: "mmHg",
        rawValue,
      },
      {
        testName: "Blood Pressure (Diastolic)",
        numericValue: Number(bp[2]),
        unit: "mmHg",
        rawValue,
      },
    ];
  }

  // Commas are treated as thousands separators.
  // Qualitative findings such as "Unremarkable" are rejected.
  const match = rawValue.match(
    /^[<>≤≥]?\s*(-?\d[\d,]*(?:\.\d+)?)\s*(.*)$/
  );

  if (!match) return [];

  const numericValue = Number(match[1].replace(/,/g, ""));
  if (!Number.isFinite(numericValue)) return [];

  const unit = (match[2] || "")
    .replace(/\([^)]*\)/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "");

  return [{
    testName: name,
    numericValue,
    unit,
    rawValue,
  }];
}
