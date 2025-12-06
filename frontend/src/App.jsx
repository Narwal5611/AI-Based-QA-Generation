import React, { useState } from "react";
import axios from "axios";
import "./styles.css"; // keep this import so the gradient classes load

export default function App() {
  const [file, setFile] = useState(null);
  const [url, setUrl] = useState("");
  const [processing, setProcessing] = useState(false);
  const [questions, setQuestions] = useState(null);
  const [error, setError] = useState("");

  // UI-only states (do not change functionality)
  const [inputType, setInputType] = useState("URL"); // purely visual; we still send file/url as before
  const [questionType, setQuestionType] = useState("short"); // visual only
  const [count, setCount] = useState(5); // visual only

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setQuestions(null);

    const form = new FormData();
    if (file) form.append("file", file);
    if (url) form.append("url", url);
    if (!file && !url) {
      setError("Please provide a file or a URL");
      return;
    }

    setProcessing(true);

    try {
      const resp = await axios.post("http://localhost:4000/api/qa", form, {
        headers: { "Content-Type": "multipart/form-data" },
      });

      setQuestions(resp.data.questions);
    } catch (err) {
      setError(err?.response?.data?.error || err.message || "Request failed");
    } finally {
      setProcessing(false);
    }
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#061025] to-[#071827] flex items-center justify-center p-6">
      <div className="w-full max-w-4xl">
        <div className="backdrop-card p-8 rounded-2xl shadow-2xl border border-white/5">
          <h1 className="text-2xl font-semibold text-white mb-6">AI Question Generator</h1>

          <form onSubmit={handleSubmit} className="grid grid-cols-12 gap-4 items-end">
            {/* Row 1: Input type, URL, Question type */}
            <div className="col-span-3">
              <label className="block text-sm text-gray-300 mb-2">Input type</label>
              <div className="relative">
                <select
                  value={inputType}
                  onChange={(e) => setInputType(e.target.value)}
                  className="w-full bg-[#071226] border border-white/10 text-white rounded px-3 py-2 pr-8 appearance-none focus:outline-none focus:ring-1 focus:ring-[#6f7cff]"
                >
                  <option value="URL" className="bg-[#071226] text-white">URL</option>
                  <option value="File" className="bg-[#071226] text-white">File</option>
                </select>
                {/* small chevron */}
                <div className="pointer-events-none absolute inset-y-0 right-2 flex items-center">
                  <svg className="w-4 h-4 text-white/70" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                    <path d="M5.23 7.21a.75.75 0 011.06.02L10 11.293l3.71-4.06a.75.75 0 111.12 1L10.56 13.06a.75.75 0 01-1.12 0L5.2 8.25a.75.75 0 01.03-1.04z" />
                  </svg>
                </div>
              </div>
            </div>

            <div className="col-span-6">
              <label className="block text-sm text-gray-300 mb-2">URL</label>
              <input
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://example.com"
                className="w-full bg-transparent border border-white/10 text-white rounded px-3 py-2"
              />
            </div>

            <div className="col-span-3">
              <label className="block text-sm text-gray-300 mb-2">Question type</label>
              <div className="relative">
                <select
                  value={questionType}
                  onChange={(e) => setQuestionType(e.target.value)}
                  className="w-full bg-[#071226] border border-white/10 text-white rounded px-3 py-2 pr-8 appearance-none focus:outline-none focus:ring-1 focus:ring-[#6f7cff]"
                >
                  <option value="mcq" className="bg-[#071226] text-white">Multiple choice</option>
                  <option value="short" className="bg-[#071226] text-white">Short answer</option>
                </select>
                <div className="pointer-events-none absolute inset-y-0 right-2 flex items-center">
                  <svg className="w-4 h-4 text-white/70" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
                    <path d="M5.23 7.21a.75.75 0 011.06.02L10 11.293l3.71-4.06a.75.75 0 111.12 1L10.56 13.06a.75.75 0 01-1.12 0L5.2 8.25a.75.75 0 01.03-1.04z" />
                  </svg>
                </div>
              </div>
            </div>

            {/* Row 2: File upload, Count, Generate button */}
            <div className="col-span-5">
              <label className="block text-sm text-gray-300 mb-2">File (PDF, JPG, PNG)</label>

              <label className="flex items-center justify-between w-full border border-white/8 rounded p-3 cursor-pointer bg-white/2">
                <span className="text-sm text-gray-200">
                  {file ? file.name : "Choose a file or drag here"}
                </span>
                <input
                  type="file"
                  accept=".pdf,image/*"
                  onChange={(e) => setFile(e.target.files[0])}
                  className="hidden"
                />
              </label>
            </div>

            <div className="col-span-3">
              <label className="block text-sm text-gray-300 mb-2">Number of questions</label>
              <input
                type="number"
                value={count}
                onChange={(e) => setCount(Math.max(1, Math.min(10, Number(e.target.value) || 1)))}
                className="w-full bg-transparent border border-white/10 text-white rounded px-3 py-2"
                min={1}
                max={10}
              />
            </div>

            <div className="col-span-4 flex items-center justify-center">
              <button
                type="submit"
                disabled={processing}
                className="w-full py-3 rounded-xl text-white font-medium transform transition active:scale-95 disabled:opacity-60 bg-gradient-to-r from-[#6f7cff] to-[#8b60ff] shadow-lg"
              >
                {processing ? "Processing..." : "Generate"}
              </button>
            </div>
          </form>

          {/* Errors */}
          {error && <div className="mt-6 text-sm text-red-400">{error}</div>}

          {/* Results */}
          <div className="mt-8 text-white">
            <h2 className="text-lg font-medium mb-4">Generated Questions</h2>

            {!questions || questions.length === 0 ? (
              <div className="text-sm text-gray-300">No questions yet.</div>
            ) : (
              <div className="grid gap-4">
                {questions.map((q, idx) => (
                  <div
                    key={idx}
                    className="p-4 rounded-lg bg-gradient-to-r from-white/3 to-white/2 border border-white/5"
                  >
                    <div className="text-white font-semibold">Q{idx + 1}. {q.question}</div>
                    <div className="mt-2 text-sm text-gray-200"><strong>Answer:</strong> {q.sampleAnswer}</div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="mt-6 text-xs text-gray-400">
            Demo mode: If GEMINI_API_KEY is not configured, backend will return mock results.
          </div>
        </div>
      </div>
    </div>
  );
}