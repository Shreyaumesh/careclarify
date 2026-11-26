import assert from "node:assert/strict";

// Mirrors the API's safe comparison contract with synthetic observations.
function compare(earlier, later) {
  const key = (item) => `${item.region}:${item.label.toLowerCase()}`;
  const before = new Map(earlier.map((item) => [key(item), item]));
  const after = new Map(later.map((item) => [key(item), item]));
  return [...new Set([...before.keys(), ...after.keys()])].map((item) => {
    const a = before.get(item); const b = after.get(item);
    return !a ? "later_only" : !b ? "earlier_only" : a.observation.toLowerCase() === b.observation.toLowerCase() && a.status === b.status ? "matched" : "wording_changed";
  });
}

assert.deepEqual(compare([{ region: "joints", label: "Knee joint", observation: "Alignment recorded", status: "uncertain" }], [{ region: "joints", label: "Knee joint", observation: "Alignment recorded", status: "uncertain" }]), ["matched"]);
assert.deepEqual(compare([{ region: "joints", label: "Knee joint", observation: "First wording", status: "uncertain" }], [{ region: "joints", label: "Knee joint", observation: "Second wording", status: "uncertain" }]), ["wording_changed"]);
assert.deepEqual(compare([{ region: "bones", label: "Cortex", observation: "Recorded", status: "uncertain" }], []), ["earlier_only"]);
assert.deepEqual(compare([], [{ region: "bones", label: "Cortex", observation: "Recorded", status: "uncertain" }]), ["later_only"]);
console.log("Synthetic X-ray comparison cases passed.");
