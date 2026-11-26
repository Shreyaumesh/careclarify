import { del, get, put } from "@vercel/blob";
import { promises as fs } from "fs";
import path from "path";

export class StorageConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "StorageConfigurationError";
  }
}

function usingBlobStorage() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN);
}

function assertStorageConfigured() {
  if (process.env.NODE_ENV === "production" && !usingBlobStorage()) {
    throw new StorageConfigurationError(
      "Private object storage is not configured for this deployment."
    );
  }
}

function localPath(key: string) {
  const filename = path.basename(key);
  if (!filename || filename !== key || filename === "." || filename === "..") {
    throw new Error("Invalid storage key.");
  }
  return path.join(process.cwd(), "uploads", filename);
}

export async function storePrivateFile(input: {
  key: string;
  data: Buffer;
  contentType: string;
}) {
  assertStorageConfigured();

  if (usingBlobStorage()) {
    await put(input.key, input.data, {
      access: "private",
      addRandomSuffix: false,
      contentType: input.contentType,
      cacheControlMaxAge: 0,
    });
    return;
  }

  const target = localPath(input.key);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, input.data, { flag: "wx" });
}

export async function readPrivateFile(key: string): Promise<{
  data: Buffer;
  contentType?: string;
} | null> {
  assertStorageConfigured();

  if (usingBlobStorage()) {
    const result = await get(key, { access: "private" });
    if (!result || result.statusCode !== 200 || !result.stream) return null;

    const data = Buffer.from(await new Response(result.stream).arrayBuffer());
    return { data, contentType: result.blob.contentType };
  }

  try {
    return { data: await fs.readFile(localPath(key)) };
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}

export async function removePrivateFile(key: string): Promise<void> {
  if (!key) return;

  if (usingBlobStorage()) {
    await del(key);
    return;
  }

  try {
    await fs.unlink(localPath(key));
  } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
}
