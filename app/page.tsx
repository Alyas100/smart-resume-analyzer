"use client";

import { ChangeEvent, FormEvent, useEffect, useMemo, useState } from "react";

type AnalysisResult = {
  score: number;
  verdict: string;
  summary: string;
  strengths: string[];
  gaps: string[];
  actionItems: string[];
  keywordCoverage: string;
  atsReadiness: string;
  interviewRisk: string;
  tailoredHeadline: string;
};

type ApiResponse = {
  analysis: AnalysisResult;
};

type AnalysisHistoryItem = {
  id: string;
  createdAt: string;
  jobDescription: string;
  skills: string;
  resumeText: string;
  analysis: AnalysisResult;
};

const maxHistoryItems = 8;

const sampleJobDescription =
  "Looking for a student who can clean datasets, build dashboards, write SQL queries, and communicate insights clearly with stakeholders.";

const sampleSkills = "Python, SQL, Power BI, Pandas, Communication, Excel";

const sampleResume =
  "Data science student experienced with Python, Pandas, Excel dashboards, and SQL. Built reporting workflows for class projects and presented findings to teams.";

const initialAnalysis: AnalysisResult = {
  score: 87,
  verdict: "Strong fit",
  summary:
    "Your profile aligns well with the role. The strongest signals are Python, SQL, and dashboard work. The main opportunity is making stakeholder communication more explicit.",
  strengths: [
    "Strong alignment with SQL, Python, and data visualization tasks.",
    "Clear evidence of technical project work and reporting skills.",
    "ATS-friendly keyword coverage for core analytics terms.",
  ],
  gaps: [
    "Add more proof of communication with non-technical stakeholders.",
    "Mention a business outcome or measurable impact in one bullet.",
    "Include one role-specific phrase from the job description.",
  ],
  actionItems: [
    "Add 'data storytelling' to one resume bullet.",
    "Quantify the scale of your dashboard or analysis work.",
    "Mention presenting insights to classmates, clients, or teammates.",
  ],
  keywordCoverage: "14 / 18",
  atsReadiness: "High",
  interviewRisk: "Low",
  tailoredHeadline:
    "Student analyst with strong SQL, Python, and dashboard skills",
};

function parseSkills(value: string) {
  return value
    .split(/[\n,]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

async function extractPdfText(file: File) {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");

  pdfjs.GlobalWorkerOptions.workerSrc = new URL(
    "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
    import.meta.url,
  ).toString();

  const document = await pdfjs.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    useWorkerFetch: false,
  }).promise;

  const pageTexts = await Promise.all(
    Array.from({ length: document.numPages }, async (_, pageIndex) => {
      const page = await document.getPage(pageIndex + 1);
      const content = await page.getTextContent();

      return content.items
        .map((item) => ("str" in item ? item.str : ""))
        .join(" ");
    }),
  );

  await document.destroy();

  return pageTexts.join("\n\n").trim();
}

export default function Home() {
  const [jobDescription, setJobDescription] = useState(sampleJobDescription);
  const [skills, setSkills] = useState(sampleSkills);
  const [resumeText, setResumeText] = useState(sampleResume);
  const [analysis, setAnalysis] = useState<AnalysisResult>(() => ({
    ...initialAnalysis,
    strengths: [...initialAnalysis.strengths],
    gaps: [...initialAnalysis.gaps],
    actionItems: [...initialAnalysis.actionItems],
  }));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [historyMessage, setHistoryMessage] = useState<string | null>(null);
  const [uploadedFileName, setUploadedFileName] = useState<string | null>(null);
  const [history, setHistory] = useState<AnalysisHistoryItem[]>([]);
  const [selectedHistoryId, setSelectedHistoryId] = useState<string | null>(
    null,
  );
  const [loggingOut, setLoggingOut] = useState(false);

  const skillCount = useMemo(() => parseSkills(skills).length, [skills]);

  async function loadHistory() {
    try {
      const response = await fetch("/api/history");

      if (!response.ok) {
        throw new Error("Could not sync history from Supabase.");
      }

      const payload = (await response.json()) as {
        history?: AnalysisHistoryItem[];
      };

      if (Array.isArray(payload.history)) {
        setHistory(payload.history);
        return;
      }

      throw new Error("Invalid history response.");
    } catch {
      setHistory([]);
    }
  }

  useEffect(() => {
    void loadHistory();
  }, []);

  async function saveToHistory(input: {
    jobDescription: string;
    skills: string;
    resumeText: string;
    analysis: AnalysisResult;
  }) {
    try {
      const response = await fetch("/api/history", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          item: input,
        }),
      });

      if (!response.ok) {
        let serverMessage = "Could not save to Supabase history.";

        try {
          const errorPayload = (await response.json()) as { error?: string };
          if (errorPayload.error) {
            serverMessage = errorPayload.error;
          }
        } catch {
          // Keep the default message when response body is not valid JSON.
        }

        if (response.status === 401) {
          throw new Error("Your session expired. Please sign in again.");
        }

        throw new Error(serverMessage);
      }

      const payload = (await response.json()) as {
        saved?: AnalysisHistoryItem;
      };

      if (!payload.saved) {
        throw new Error("Missing saved history payload.");
      }

      setHistory((previous) =>
        [
          payload.saved!,
          ...previous.filter((item) => item.id !== payload.saved!.id),
        ].slice(0, maxHistoryItems),
      );
    } catch (historyError) {
      setHistoryMessage(
        historyError instanceof Error
          ? historyError.message
          : "Could not save history for this account.",
      );
    }
  }

  function downloadFile(fileName: string, content: string, mimeType: string) {
    const fileBlob = new Blob([content], { type: mimeType });
    const objectUrl = URL.createObjectURL(fileBlob);
    const link = document.createElement("a");

    link.href = objectUrl;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(objectUrl);
  }

  function exportCurrentAsJson() {
    const payload = {
      exportedAt: new Date().toISOString(),
      jobDescription,
      skills: parseSkills(skills),
      resumeText,
      analysis,
    };

    downloadFile(
      `resume-analysis-${Date.now()}.json`,
      JSON.stringify(payload, null, 2),
      "application/json",
    );
  }

  function exportCurrentAsText() {
    const reportText = [
      "Resume Analyzer Report",
      `Generated: ${new Date().toLocaleString()}`,
      "",
      "Job Description",
      jobDescription,
      "",
      "Skills",
      skills,
      "",
      "Resume Text",
      resumeText,
      "",
      "Analysis",
      `Score: ${analysis.score}/100`,
      `Verdict: ${analysis.verdict}`,
      `Summary: ${analysis.summary}`,
      `Keyword Coverage: ${analysis.keywordCoverage}`,
      `ATS Readiness: ${analysis.atsReadiness}`,
      `Interview Risk: ${analysis.interviewRisk}`,
      `Tailored Headline: ${analysis.tailoredHeadline}`,
      "",
      "Strengths",
      ...analysis.strengths.map((item) => `- ${item}`),
      "",
      "Gaps",
      ...analysis.gaps.map((item) => `- ${item}`),
      "",
      "Action Items",
      ...analysis.actionItems.map((item) => `- ${item}`),
    ].join("\n");

    downloadFile(`resume-analysis-${Date.now()}.txt`, reportText, "text/plain");
  }

  function loadHistoryItem(item: AnalysisHistoryItem) {
    const safeAnalysis = {
      ...item.analysis,
      strengths: Array.isArray(item.analysis?.strengths)
        ? [...item.analysis.strengths]
        : [],
      gaps: Array.isArray(item.analysis?.gaps) ? [...item.analysis.gaps] : [],
      actionItems: Array.isArray(item.analysis?.actionItems)
        ? [...item.analysis.actionItems]
        : [],
    };

    setJobDescription(item.jobDescription);
    setSkills(item.skills);
    setResumeText(item.resumeText);
    setAnalysis(safeAnalysis);
    setSelectedHistoryId(item.id);
    setHistoryMessage(
      `Loaded snapshot from ${new Date(item.createdAt).toLocaleString()}.`,
    );
    setError(null);
  }

  async function clearHistory() {
    try {
      await fetch("/api/history", { method: "DELETE" });
    } finally {
      setHistory([]);
      setSelectedHistoryId(null);
      setHistoryMessage(null);
    }
  }

  async function runAnalysis(input: {
    jobDescription: string;
    skills: string;
    resumeText: string;
  }) {
    setLoading(true);
    setError(null);
    setHistoryMessage(null);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          jobDescription: input.jobDescription,
          skills: parseSkills(input.skills),
          resumeText: input.resumeText,
        }),
      });

      const payload = (await response.json()) as ApiResponse & {
        error?: string;
      };

      if (!response.ok) {
        throw new Error(payload.error ?? "AI analysis failed.");
      }

      setAnalysis(payload.analysis);
      await saveToHistory({
        jobDescription: input.jobDescription,
        skills: input.skills,
        resumeText: input.resumeText,
        analysis: payload.analysis,
      });
    } catch (requestError) {
      setError(
        requestError instanceof Error
          ? requestError.message
          : "Something went wrong.",
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];

    if (!file) {
      setUploadedFileName(null);
      return;
    }

    try {
      if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) {
        const fileText = await extractPdfText(file);

        if (!fileText) {
          throw new Error("The PDF did not contain extractable text.");
        }

        setResumeText(fileText);
      } else if (
        file.type.startsWith("text/") ||
        /\.(txt|md|csv|json)$/i.test(file.name)
      ) {
        const fileText = await file.text();
        setResumeText(fileText);
      } else {
        throw new Error(
          "Please upload a PDF or text-based resume file, or paste the resume content manually.",
        );
      }

      setUploadedFileName(file.name);
      setError(null);
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : "Could not read the uploaded file.",
      );
      event.target.value = "";
      setUploadedFileName(null);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    await runAnalysis({ jobDescription, skills, resumeText });
  }

  async function loadSampleAnalysis() {
    setJobDescription(sampleJobDescription);
    setSkills(sampleSkills);
    setResumeText(sampleResume);
    await runAnalysis({
      jobDescription: sampleJobDescription,
      skills: sampleSkills,
      resumeText: sampleResume,
    });
  }

  async function handleSignOut() {
    setLoggingOut(true);

    try {
      await fetch("/api/auth/sign-out", {
        method: "POST",
      });
      window.location.href = "/sign-in";
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <div className="relative min-h-screen overflow-hidden bg-background text-foreground">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -left-40 -top-24 h-104 w-104 rounded-full bg-(--accent-soft) blur-3xl" />
        <div className="absolute -right-32 top-32 h-80 w-80 rounded-full bg-(--accent-warm) blur-3xl" />
        <div className="absolute -bottom-40 left-[28%] h-96 w-96 rounded-full bg-(--accent-ink) opacity-20 blur-3xl" />
      </div>

      <main className="relative mx-auto flex min-h-screen w-full max-w-7xl flex-col px-4 py-6 sm:px-6 lg:px-8">
        <header className="flex items-center justify-between gap-4 rounded-full border border-white/30 bg-white/55 px-5 py-3 shadow-[0_20px_80px_rgba(15,23,42,0.08)] backdrop-blur-xl">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-(--accent-ink)">
              Career Intel
            </p>
            <p className="text-sm text-slate-600">
              AI-powered resume matching for modern job searches
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              void handleSignOut();
            }}
            disabled={loggingOut}
            className="inline-flex items-center justify-center rounded-full border border-slate-300 bg-white/80 px-4 py-2 text-sm font-semibold text-slate-800 transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-70"
          >
            {loggingOut ? "Signing out..." : "Log out"}
          </button>
        </header>

        <section className="grid flex-1 gap-8 py-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-start lg:py-12">
          <div className="order-2 space-y-8 lg:order-1">
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white/75 px-4 py-2 text-sm text-slate-700 shadow-sm backdrop-blur">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              Built for students, internships, and entry-level roles
            </div>

            <div className="space-y-5">
              <h1 className="max-w-2xl text-5xl font-semibold tracking-[-0.04em] text-slate-950 sm:text-6xl lg:text-7xl">
                Know your resume match before you apply.
              </h1>
              <p className="max-w-2xl text-lg leading-8 text-slate-600 sm:text-xl">
                Paste a job description, your skills, and resume text. Our AI
                will score the match, explain the gaps, and give practical
                resume fixes.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <article className="rounded-3xl border border-white/40 bg-white/70 p-5 shadow-[0_24px_80px_rgba(15,23,42,0.08)] backdrop-blur">
                <p className="text-sm font-medium text-slate-500">
                  Match accuracy
                </p>
                <p className="mt-3 text-3xl font-semibold text-slate-950">
                  {analysis.score}%
                </p>
                <p className="mt-2 text-sm text-slate-600">
                  Signals based on skills, keywords, and role fit.
                </p>
              </article>
              <article className="rounded-3xl border border-white/40 bg-white/70 p-5 shadow-[0_24px_80px_rgba(15,23,42,0.08)] backdrop-blur">
                <p className="text-sm font-medium text-slate-500">
                  Suggestions
                </p>
                <p className="mt-3 text-3xl font-semibold text-slate-950">
                  {analysis.actionItems.length}
                </p>
                <p className="mt-2 text-sm text-slate-600">
                  Bullet fixes, missing skills, and phrasing improvements.
                </p>
              </article>
              <article className="rounded-3xl border border-white/40 bg-white/70 p-5 shadow-[0_24px_80px_rgba(15,23,42,0.08)] backdrop-blur">
                <p className="text-sm font-medium text-slate-500">
                  Skills captured
                </p>
                <p className="mt-3 text-3xl font-semibold text-slate-950">
                  {skillCount}
                </p>
                <p className="mt-2 text-sm text-slate-600">
                  Parsed from your pasted skills field.
                </p>
              </article>
            </div>

            <div className="rounded-3xl border border-white/50 bg-white/70 p-5 shadow-[0_24px_80px_rgba(15,23,42,0.08)] backdrop-blur">
              <p className="text-sm font-semibold uppercase tracking-[0.25em] text-(--accent-ink)">
                How it works
              </p>
              <div className="mt-4 grid gap-4 md:grid-cols-3">
                {[
                  [
                    "Paste a job description",
                    "Match the role requirements to your experience.",
                  ],
                  [
                    "Add your skills and resume",
                    "Include keywords and proof of impact.",
                  ],
                  [
                    "Review AI feedback",
                    "See a score, gaps, and improvement ideas.",
                  ],
                ].map(([title, body]) => (
                  <article
                    key={title}
                    className="rounded-2xl border border-slate-200 bg-white/80 p-4"
                  >
                    <p className="text-sm font-semibold text-slate-950">
                      {title}
                    </p>
                    <p className="mt-2 text-sm leading-6 text-slate-600">
                      {body}
                    </p>
                  </article>
                ))}
              </div>
            </div>
          </div>

          <div className="relative order-1 lg:order-2">
            <div className="absolute inset-0 -z-10 rounded-4xl bg-linear-to-br from-white/80 via-white/60 to-transparent blur-xl" />

            <div className="space-y-5 rounded-4xl border border-white/50 bg-white/75 p-5 shadow-[0_30px_120px_rgba(15,23,42,0.14)] backdrop-blur-xl sm:p-6">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-950">
                    Resume Match Analysis
                  </h2>
                </div>
                <div className="rounded-full bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-700">
                  {analysis.verdict}
                </div>
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                <label className="block">
                  <span className="text-sm font-semibold text-slate-800">
                    Job description
                  </span>
                  <textarea
                    value={jobDescription}
                    onChange={(event) => setJobDescription(event.target.value)}
                    rows={6}
                    className="mt-2 w-full rounded-2xl border border-slate-200 bg-slate-50/90 p-4 text-sm leading-6 text-slate-700 outline-none transition focus:border-(--accent-ink) focus:bg-white"
                    placeholder="Paste the job description here"
                  />
                </label>

                <label className="block">
                  <span className="text-sm font-semibold text-slate-800">
                    Your skills
                  </span>
                  <textarea
                    value={skills}
                    onChange={(event) => setSkills(event.target.value)}
                    rows={3}
                    className="mt-2 w-full rounded-2xl border border-slate-200 bg-slate-50/90 p-4 text-sm leading-6 text-slate-700 outline-none transition focus:border-(--accent-ink) focus:bg-white"
                    placeholder="Separate skills with commas or new lines"
                  />
                </label>

                <label className="block">
                  <span className="text-sm font-semibold text-slate-800">
                    Resume text
                  </span>
                  <textarea
                    value={resumeText}
                    onChange={(event) => setResumeText(event.target.value)}
                    rows={5}
                    className="mt-2 w-full rounded-2xl border border-slate-200 bg-slate-50/90 p-4 text-sm leading-6 text-slate-700 outline-none transition focus:border-(--accent-ink) focus:bg-white"
                    placeholder="Paste your resume summary or bullet points here"
                  />
                </label>

                <label className="block">
                  <span className="text-sm font-semibold text-slate-800">
                    Optional text file upload
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.txt,.md,.csv,.json,application/pdf,text/plain"
                    onChange={handleFileChange}
                    className="mt-2 block w-full rounded-2xl border border-dashed border-slate-300 bg-white px-4 py-3 text-sm text-slate-600 file:mr-4 file:rounded-full file:border-0 file:bg-(--accent-ink) file:px-4 file:py-2 file:text-sm file:font-semibold file:text-white"
                  />
                  <p className="mt-2 text-xs text-slate-500">
                    AI analyzes pasted text. PDF and text files are loaded into
                    the resume field automatically.
                  </p>
                  {uploadedFileName ? (
                    <p className="mt-2 text-xs font-medium text-emerald-700">
                      Loaded {uploadedFileName}
                    </p>
                  ) : null}
                </label>

                <div className="flex flex-col gap-3 sm:flex-row">
                  <button
                    type="submit"
                    disabled={loading}
                    className="inline-flex items-center justify-center rounded-full bg-(--accent-ink) px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-slate-900/15 transition hover:-translate-y-0.5 hover:shadow-xl disabled:cursor-not-allowed disabled:opacity-70"
                  >
                    {loading ? "Analyzing with AI..." : "Analyze my resume"}
                  </button>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-white/80 p-4">
                  <p className="text-sm font-semibold text-slate-900">
                    Report and history
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Exports current analysis and keeps your latest{" "}
                    {maxHistoryItems} runs.
                  </p>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={exportCurrentAsJson}
                      className="rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-50"
                    >
                      Export JSON
                    </button>
                    <button
                      type="button"
                      onClick={exportCurrentAsText}
                      className="rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 transition hover:bg-slate-50"
                    >
                      Export TXT
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        void clearHistory();
                      }}
                      disabled={history.length === 0}
                      className="rounded-full border border-rose-200 bg-rose-50 px-4 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      Clear history
                    </button>
                  </div>

                  {history.length > 0 ? (
                    <div className="mt-4 space-y-2">
                      {history.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => loadHistoryItem(item)}
                          className={`block w-full rounded-xl border px-3 py-2 text-left transition ${
                            selectedHistoryId === item.id
                              ? "border-(--accent-ink) bg-cyan-50"
                              : "border-slate-200 bg-slate-50 hover:bg-slate-100"
                          }`}
                        >
                          <p className="text-xs font-semibold text-slate-800">
                            {item.analysis.score}/100 • {item.analysis.verdict}
                          </p>
                          <p className="mt-0.5 line-clamp-1 text-xs text-slate-500">
                            {new Date(item.createdAt).toLocaleString()}
                          </p>
                          <p className="mt-1 line-clamp-1 text-xs text-slate-600">
                            {item.jobDescription}
                          </p>
                        </button>
                      ))}
                    </div>
                  ) : (
                    <p className="mt-3 text-xs text-slate-500">
                      No analysis history yet. Run an analysis to start saving
                      snapshots.
                    </p>
                  )}

                  {historyMessage ? (
                    <p className="mt-3 text-xs font-medium text-emerald-700">
                      {historyMessage}
                    </p>
                  ) : null}
                </div>
              </form>

              {error ? (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                  {error}
                </div>
              ) : null}

              <section className="space-y-4 rounded-3xl border border-slate-200 bg-slate-950 p-4 text-slate-50">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm text-slate-300">AI score</p>
                    <p className="text-4xl font-semibold tracking-tight">
                      {analysis.score}/100
                    </p>
                  </div>
                  <div className="flex h-24 w-24 items-center justify-center rounded-full border-8 border-slate-800 border-t-emerald-400 bg-slate-900">
                    <span className="text-sm font-semibold text-emerald-300">
                      {analysis.score}%
                    </span>
                  </div>
                </div>

                <p className="text-sm leading-6 text-slate-300">
                  {analysis.summary}
                </p>

                <div className="grid gap-3 md:grid-cols-3">
                  {[
                    ["Keyword coverage", analysis.keywordCoverage],
                    ["ATS readiness", analysis.atsReadiness],
                    ["Interview risk", analysis.interviewRisk],
                  ].map(([label, value]) => (
                    <div
                      key={label}
                      className="rounded-2xl border border-slate-700 bg-slate-900 px-4 py-3"
                    >
                      <p className="text-sm text-slate-400">{label}</p>
                      <p className="mt-1 text-lg font-semibold text-slate-50">
                        {value}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="grid gap-4 md:grid-cols-2">
                  <article className="rounded-2xl border border-white/10 bg-white/5 p-4">
                    <p className="font-semibold text-white">Strengths</p>
                    <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-300">
                      {analysis.strengths.map((item) => (
                        <li key={item}>• {item}</li>
                      ))}
                    </ul>
                  </article>
                  <article className="rounded-2xl border border-white/10 bg-white/5 p-4">
                    <p className="font-semibold text-white">Gaps</p>
                    <ul className="mt-3 space-y-2 text-sm leading-6 text-slate-300">
                      {analysis.gaps.map((item) => (
                        <li key={item}>• {item}</li>
                      ))}
                    </ul>
                  </article>
                </div>

                <article className="rounded-2xl border border-white/10 bg-white/5 p-4">
                  <p className="font-semibold text-white">Tailored headline</p>
                  <p className="mt-1 text-sm leading-6 text-slate-300">
                    {analysis.tailoredHeadline}
                  </p>
                </article>

                <div className="grid gap-3 md:grid-cols-3">
                  {analysis.actionItems.map((item, index) => (
                    <article
                      key={item}
                      className="rounded-2xl border border-white/10 bg-white/5 p-4"
                    >
                      <p className="text-xs uppercase tracking-[0.2em] text-slate-400">
                        Action {index + 1}
                      </p>
                      <p className="mt-2 text-sm leading-6 text-slate-200">
                        {item}
                      </p>
                    </article>
                  ))}
                </div>
              </section>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
