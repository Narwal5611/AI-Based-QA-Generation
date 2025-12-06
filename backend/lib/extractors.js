// backend/lib/extractors.js
import fs from "fs/promises";
import path from "path";
import pdfParse from "pdf-parse";
import fetch from "node-fetch";
import { JSDOM } from "jsdom";
import { Readability } from "@mozilla/readability";
import { createWorker } from "tesseract.js";
import os from "os";

/**
 * extractTextFromFile(filePath, mimetype)
 * - PDFs: use pdf-parse
 * - Images: use Tesseract.js OCR (node-safe)
 * - Videos: not handled here (use video extractor if implemented)
 * - Fallback: return raw utf-8 string
 */
export async function extractTextFromFile(filePath, mimetype) {
  const buf = await fs.readFile(filePath);
  const lc = filePath.toLowerCase();

  // PDF
  if (mimetype === "application/pdf" || lc.endsWith(".pdf")) {
    const data = await pdfParse(buf);
    const text = (data.text || "").trim();
    if (text && text.length > 10) return text;
    throw new Error("PDF appears scanned or contains no selectable text. OCR required.");
  }

  // Image OCR (png, jpg, jpeg, bmp, tif, tiff, webp)
  if (
    (mimetype && mimetype.startsWith("image/")) ||
    [".png", ".jpg", ".jpeg", ".bmp", ".tif", ".tiff", ".webp"].some((e) => lc.endsWith(e))
  ) {
    return ocrImageWithTesseract(filePath);
  }

  // Video handling - if you implemented speech-to-text earlier, call that function here.
  if ((mimetype && mimetype.startsWith("video/")) || [".mp4", ".mov", ".mkv"].some((e) => lc.endsWith(e))) {
    throw new Error("Video transcription not implemented in this extractor. Use the provided video extractor if available.");
  }

  // Fallback: decode as UTF-8 text
  return buf.toString("utf-8");
}

/**
 * OCR using tesseract.js (Node-compatible)
 * - Returns recognized text (trimmed)
 * - Uses createWorker() and worker.recognize() to work with modern tesseract.js builds
 */
async function ocrImageWithTesseract(filePath) {
  const worker = await createWorker(); // no function-valued logger

  try {
    // Newer tesseract.js versions often come pre-loaded; recognize works directly.
    const { data } = await worker.recognize(filePath);
    const text = (data?.text || "").trim();

    await worker.terminate();

    if (!text) throw new Error("OCR returned no text");
    return text;
  } catch (err) {
    try { await worker.terminate(); } catch (_) {}
    // include original error message for debugging
    throw new Error("Image OCR failed: " + (err?.message || err));
  }
}

/**
 * extractTextFromUrl(url)
 * - fetch page and use Readability to get main article text
 */
export async function extractTextFromUrl(url) {
  if (!/^https?:\/\//i.test(url)) throw new Error("Invalid URL");
  const res = await fetch(url, { timeout: 15000 });
  const html = await res.text();
  const dom = new JSDOM(html, { url });
  const doc = dom.window.document;
  const reader = new Readability(doc);
  const article = reader.parse();
  return (article?.textContent || doc.body.textContent || "").trim();
}