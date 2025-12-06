# Backend

Node.js + Express backend for Gemini-powered Q&A generator.

## Quick start

1. Copy `.env.example` -> `.env` and set GEMINI_API_KEY.
2. `cd backend`
3. `npm install`
4. `npm run dev`

Endpoints:
- `POST /api/extract` - form-data `file` or JSON `{"url":"https://..."}`
- `POST /api/generate` - JSON `{"text":"...","count":5}`
- `POST /api/qa` - form-data `file` or JSON `{"url":"..."}`

Notes:
- OCR for images/scanned PDFs is not bundled. See README root for details.