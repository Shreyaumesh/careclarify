import assert from "node:assert/strict";

process.env.NODE_ENV = "production";
delete process.env.GEMINI_API_KEY;
delete process.env.BLOB_READ_WRITE_TOKEN;
delete process.env.UPSTASH_REDIS_REST_URL;
delete process.env.UPSTASH_REDIS_REST_TOKEN;
process.env.AI_PROVIDER = "";

const { detectMedicalFileMime, extensionForMime } = await import("./lib/file-validation.ts");
const { generateAIReply, AIProviderError } = await import("./lib/ai-provider.ts");
const { storePrivateFile, StorageConfigurationError } = await import("./lib/storage.ts");

assert.equal(detectMedicalFileMime(Buffer.from("%PDF-1.7")), "application/pdf");
assert.equal(detectMedicalFileMime(Buffer.from("not a report")), null);
assert.equal(extensionForMime("image/jpeg"), ".jpg");

await assert.rejects(
  () => storePrivateFile({ key: "test.pdf", data: Buffer.from("%PDF-1.7"), contentType: "application/pdf" }),
  StorageConfigurationError
);

await assert.rejects(() => generateAIReply("test"), AIProviderError);

console.log("Production guard tests passed.");
