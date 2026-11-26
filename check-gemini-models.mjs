import { config } from "dotenv";
import { GoogleGenAI } from "@google/genai";
import { resolve } from "node:path";

config({ path: resolve(process.cwd(), ".env.local") });

async function main() {
  const key = process.env.GEMINI_API_KEY;

  if (!key) {
    console.log("GEMINI_API_KEY not found in the project .env file.");
    console.log("No API key was displayed.");
    process.exit(1);
  }

  const ai = new GoogleGenAI({ apiKey: key });

  try {
    console.log("Checking available Gemini models...\n");

    const pager = await ai.models.list();

    for await (const model of pager) {
      if (model.name?.toLowerCase().includes("gemini")) {
        console.log(model.name);
      }
    }

    console.log("\nModel listing completed.");
  } catch (error) {
    console.log("Model listing failed.");
    console.log("Status:", error.status || "Unknown");
    console.log("Message:", error.message || "Unknown error");
  }
}

main();
