// backend/lib/gemini.js
import dotenv from "dotenv";
import { GoogleGenerativeAI } from "@google/generative-ai";

dotenv.config();

const API_KEY = process.env.GEMINI_API_KEY;
const MODEL_NAME = process.env.GEMINI_MODEL || "gemini-2.5-pro";
const MAX_RETRIES = 2;

if (!API_KEY) {
  console.warn("GEMINI_API_KEY not set. Using mock mode.");
}

const genAI = API_KEY ? new GoogleGenerativeAI(API_KEY) : null;

/**
 * generateQuestions(text, count = 5, type = 'short')
 * - text: extracted text to use
 * - count: number of items requested
 * - type: 'mcq' | 'short'
 *
 * Returns array of:
 * - for 'mcq': { question, options: [4 strings], correctAnswer: 0..3 }
 * - for 'short': { question, sampleAnswer }
 */
export async function generateQuestions(text, count = 5, type = "short") {
  if (!API_KEY || !genAI) {
    return type === "mcq" ? mockMCQ(count) : mockShort(count);
  }

  const model = genAI.getGenerativeModel({ model: MODEL_NAME });

  // create prompt based on type
  const makePrompt = (t, c, txt) => {
    if (t === "mcq") {
      return `
Generate EXACTLY ${c} multiple-choice questions (MCQs) from the text below.
Return ONLY a JSON array (no commentary, no explanation) with this exact structure:

[
  {
    "question": "string",
    "options": ["string","string","string","string"],
    "correctAnswer": 0
  }
]

Rules:
- Produce exactly ${c} items.
- Each "options" array must contain exactly 4 distinct option strings.
- "correctAnswer" must be an integer 0..3 pointing to the correct option.
- Use ONLY information contained in the text. Do NOT invent facts.
- Do NOT include any text outside the JSON array.
- Keep each question concise (<= 30 words) and each option short (<= 12 words).

Text:
${txt}
`.trim();
    } else {
      // short answer
      return `
Generate EXACTLY ${c} short question-and-answer pairs from the text below.
Return ONLY a JSON array (no commentary, no explanation) with this exact structure:

[
  { "question": "string", "sampleAnswer": "string" }
]

Rules:
- Produce exactly ${c} items.
- Each sampleAnswer should be 20-60 words and based ONLY on the text.
- Do NOT invent facts. Do NOT include any text outside the JSON array.
- Keep questions concise (<= 30 words).

Text:
${txt}
`.trim();
    }
  };

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const reminder = attempt === 0 ? "" : "\nReminder: OUTPUT MUST BE PURE JSON ARRAY ONLY — NO EXPLANATIONS.\n";
      const prompt = makePrompt(type, count, text) + reminder;

      const result = await model.generateContent(prompt);

      // extract generated text robustly across SDK shapes
      let outputText = "";
      try {
        if (typeof result?.response?.text === "function") {
          outputText = result.response.text();
        } else if (typeof result?.response === "string") {
          outputText = result.response;
        } else if (Array.isArray(result?.output) && result.output.length) {
          const first = result.output[0];
          if (typeof first === "string") outputText = first;
          else if (first?.content && Array.isArray(first.content) && first.content[0]?.text) {
            outputText = first.content[0].text;
          } else if (first?.text) outputText = first.text;
          else outputText = JSON.stringify(result);
        } else {
          outputText = JSON.stringify(result);
        }
      } catch (e) {
        outputText = JSON.stringify(result);
      }

      // extract JSON array substring
      const jsonMatch = outputText.match(/\[[\s\S]*\]/);
      if (!jsonMatch) {
        console.warn("No JSON array found in model output. Raw output:\n", outputText);
        throw new Error("No JSON array found in model output");
      }

      let parsed;
      try {
        parsed = JSON.parse(jsonMatch[0]);
      } catch (parseErr) {
        console.warn("Failed to parse JSON from model output. Raw output:\n", outputText);
        throw new Error("Failed to parse JSON: " + parseErr.message);
      }

      // Validate parsed structure depending on type
      if (!Array.isArray(parsed)) throw new Error("Parsed output is not an array");

      // validation helper
      const validateParsed = (arr) => {
        if (!Array.isArray(arr)) return false;
        for (const it of arr) {
          if (type === "mcq") {
            if (typeof it !== "object" || it === null) return false;
            if (typeof it.question !== "string" || !it.question.trim()) return false;
            if (!Array.isArray(it.options) || it.options.length !== 4) return false;
            if (!it.options.every((op) => typeof op === "string" && op.trim())) return false;
            if (typeof it.correctAnswer !== "number" || !Number.isInteger(it.correctAnswer) || it.correctAnswer < 0 || it.correctAnswer > 3) return false;
          } else {
            if (typeof it !== "object" || it === null) return false;
            if (typeof it.question !== "string" || !it.question.trim()) return false;
            if (typeof it.sampleAnswer !== "string" || !it.sampleAnswer.trim()) return false;
          }
        }
        return true;
      };

      if (!validateParsed(parsed)) {
        console.warn("Validation failed for parsed items. Raw output:\n", outputText);
        throw new Error("Validation failed for parsed items");
      }

      // If parsed length differs, handle trim/pad
      if (parsed.length > count) return parsed.slice(0, count);
      if (parsed.length < count) {
        console.warn(`Model returned ${parsed.length} items (expected ${count}).`);
        throw new Error("Model returned fewer items than requested");
      }

      return parsed;
    } catch (err) {
      console.warn(`Gemini attempt ${attempt + 1} failed:`, err.message || err);
      if (attempt === MAX_RETRIES) {
        console.error("All Gemini attempts failed, returning mock output.");
        return type === "mcq" ? mockMCQ(count) : mockShort(count);
      }
      await sleep(500 + attempt * 500);
    }
  }

  return type === "mcq" ? mockMCQ(count) : mockShort(count);
}

function mockMCQ(count) {
  const arr = [];
  for (let i = 0; i < count; i++) {
    arr.push({
      question: `Sample MCQ question ${i + 1}`,
      options: ["Option A", "Option B", "Option C", "Option D"],
      correctAnswer: 0,
    });
  }
  return arr;
}

function mockShort(count) {
  const arr = [];
  for (let i = 0; i < count; i++) {
    arr.push({
      question: `Sample question ${i + 1} about the text.`,
      sampleAnswer: `Sample answer ${i + 1}, summarizing the content.`,
    });
  }
  return arr;
}

function sleep(ms) {
  return new Promise((res) => setTimeout(res, ms));
}