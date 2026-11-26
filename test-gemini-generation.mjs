import { config } from "dotenv";
import { GoogleGenAI } from "@google/genai";
import { resolve } from "node:path";

config({ path: resolve(process.cwd(), ".env.local") });

async function main() {
  const key = process.env.GEMINI_API_KEY;

  if (!key) {
    console.log("API key not found.");
    process.exit(1);
  }

  const ai = new GoogleGenAI({ apiKey: key });

  try {
    console.log("Testing gemini-3.5-flash...");

    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: "Reply with exactly: CareClarify test successful",
      config: { maxOutputTokens: 40 },
    });

    console.log("SUCCESS!");
    console.log("Gemini response:", response.text);
  } catch (error) {
    console.log("TEST FAILED");
    console.log("Status:", error.status || "Unknown");
    console.log("Message:", error.message || "Unknown error");
  }
}

main();
