import express from 'express';
import dotenv from 'dotenv';
import pino from 'pino';
import rateLimit from 'express-rate-limit';
import multer from 'multer';
import fs from 'fs/promises';
import path from 'path';
import { fileURLToPath } from 'url';
import { extractTextFromFile, extractTextFromUrl } from './lib/extractors.js';
import { generateQuestions } from './lib/gemini.js';
import { z } from 'zod';
import cors from "cors";

// Load .env FIRST
dotenv.config();

// Logger
const logger = pino({ level: process.env.LOG_LEVEL || 'info' });

// Initialize express app BEFORE using app.use()
const app = express();

// Enable CORS
app.use(cors());

// JSON parsing
app.use(express.json({ limit: '1mb' }));

// Paths
const PORT = process.env.PORT || 4000;
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Rate limit
const limiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 60,
});
app.use(limiter);

// Multer upload handling
const upload = multer({
  dest: path.join(__dirname, 'uploads'),
  limits: { fileSize: Number(process.env.MAX_FILE_SIZE) || 10 * 1024 * 1024 }
});

// ------------ HEALTH CHECK ------------
app.get('/api/health', (req, res) => res.json({ ok: true }));

// ------------ EXTRACT TEXT ------------
app.post('/api/extract', upload.single('file'), async (req, res) => {
  try {
    if (req.body.url) {
      const text = await extractTextFromUrl(req.body.url);
      return res.json({ text });
    }
    if (req.file) {
      const filePath = req.file.path;
      const text = await extractTextFromFile(filePath, req.file.mimetype);
      await fs.unlink(filePath).catch(() => {});
      return res.json({ text });
    }
    return res.status(400).json({ error: 'No file or url provided' });
  } catch (err) {
    logger.error(err);
    return res.status(500).json({ error: 'Extraction failed' });
  }
});

// ------------ GENERATE QUESTIONS ------------
app.post('/api/generate', async (req, res) => {
  try {
    const schema = z.object({
      text: z.string().min(1),
      count: z.number().int().min(1).max(10).optional().default(5)
    });

    const { text, count } = schema.parse(req.body);
    const qa = await generateQuestions(text, count);
    return res.json({ questions: qa });

  } catch (err) {
    logger.error(err);
    return res.status(400).json({ error: err.message || 'Failed' });
  }
});

// ------------ COMBINED /api/qa ------------
app.post('/api/qa', upload.single('file'), async (req, res) => {
  try {
    let text = '';

    if (req.body.url) {
      text = await extractTextFromUrl(req.body.url);
    } 
    else if (req.file) {
      text = await extractTextFromFile(req.file.path, req.file.mimetype);
      await fs.unlink(req.file.path).catch(() => {});
    } 
    else {
      return res.status(400).json({ error: 'Provide file or url' });
    }

    const qa = await generateQuestions(text, 5);
    return res.json({ questions: qa });

  } catch (err) {
    logger.error(err);
    return res.status(500).json({ error: 'QA generation failed' });
  }
});

// ------------ START SERVER ------------
app.listen(PORT, () => {
  logger.info(`Server listening on port ${PORT}`);
});
