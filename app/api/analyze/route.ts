import { NextResponse } from "next/server";

type AnalyzeRequest = {
  jobDescription?: string;
  skills?: string[];
  resumeText?: string;
};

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

type GeminiErrorPayload = {
  error?: {
    message?: string;
    status?: string;
    details?: Array<{ message?: string }>;
  };
};

const fallbackModels = [
  process.env.GEMINI_MODEL,
  "gemini-2.0-flash",
  "gemini-2.5-flash",
].filter(
  (model, index, models): model is string =>
    Boolean(model) && models.indexOf(model) === index,
);

const promptTemplate = [
  "You are a resume analysis assistant.",
  "Output MUST be a single, valid JSON object.", // Added for emphasis
  "Strictly follow this schema: { score:number, verdict:string, summary:string, strengths:string[], gaps:string[], actionItems:string[], keywordCoverage:string, atsReadiness:string, interviewRisk:string, tailoredHeadline:string }",
  "No markdown blocks, no backticks, and no text before or after the JSON.", // Added to prevent formatting errors
  "If an answer is long, be concise to ensure the JSON does not truncate.", // Strategic instruction
  "",
  "Job description:\n{{JOB_DESCRIPTION}}",
  "Skills:\n{{SKILLS}}",
  "Resume text:\n{{RESUME_TEXT}}",
].join("\n");

const jsonSchemaResponse = {
  type: "OBJECT",
  properties: {
    score: { type: "INTEGER" },
    verdict: { type: "STRING" },
    summary: { type: "STRING" },
    strengths: { type: "ARRAY", items: { type: "STRING" } },
    gaps: { type: "ARRAY", items: { type: "STRING" } },
    actionItems: { type: "ARRAY", items: { type: "STRING" } },
    keywordCoverage: { type: "STRING" },
    atsReadiness: { type: "STRING" },
    interviewRisk: { type: "STRING" },
    tailoredHeadline: { type: "STRING" },
  },
  required: [
    "score",
    "verdict",
    "summary",
    "strengths",
    "gaps",
    "actionItems",
    "keywordCoverage",
    "atsReadiness",
    "interviewRisk",
    "tailoredHeadline",
  ],
};

function sleep(milliseconds: number) {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

function buildPrompt(
  jobDescription: string,
  skills: string[],
  resumeText: string,
) {
  return promptTemplate
    .replace("{{JOB_DESCRIPTION}}", jobDescription)
    .replace("{{SKILLS}}", skills.join(", "))
    .replace("{{RESUME_TEXT}}", resumeText);
}

async function parseUpstreamError(response: Response) {
  const bodyText = await response.text();

  if (!bodyText) {
    return `Gemini request failed with status ${response.status}.`;
  }

  try {
    const payload = JSON.parse(bodyText) as GeminiErrorPayload;

    return (
      payload.error?.details?.[0]?.message ?? payload.error?.message ?? bodyText
    );
  } catch {
    return bodyText;
  }
}

async function callGemini(model: string, apiKey: string, prompt: string) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${apiKey}`;
  const retries = 2;

  for (let attempt = 0; attempt <= retries; attempt += 1) {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [{ text: prompt }],
          },
        ],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 4096, // Increase this! 2048 causes text truncation errors
          responseMimeType: "application/json",
          responseSchema: jsonSchemaResponse, // Direct engine enforcement
        },
      }),
    });

    if (response.ok) {
      return response;
    }

    const errorMessage = await parseUpstreamError(response);

    if (
      (response.status === 429 || response.status === 503) &&
      attempt < retries
    ) {
      await sleep(400 * (attempt + 1));
      continue;
    }

    throw new Error(
      `Gemini request failed: ${response.status} ${errorMessage}`,
    );
  }

  throw new Error(`Gemini request failed for ${model}.`);
}

function stripJsonMarkdown(value: string) {
  return value
    .replace(/^```json\s*/i, "")
    .replace(/^```\s*/i, "")
    .replace(/```\s*$/i, "")
    .trim();
}

function extractJsonObject(value: string) {
  const startIndex = value.indexOf("{");

  if (startIndex === -1) {
    return null;
  }

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let index = startIndex; index < value.length; index += 1) {
    const character = value[index];

    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (character === "\\") {
        escaped = true;
      } else if (character === '"') {
        inString = false;
      }
      continue;
    }

    if (character === '"') {
      inString = true;
      continue;
    }

    if (character === "{") {
      depth += 1;
    } else if (character === "}") {
      depth -= 1;

      if (depth === 0) {
        return value.slice(startIndex, index + 1);
      }
    }
  }

  return null;
}

function parseGeminiPayload(text: string): AnalysisResult {
  const cleanedText = stripJsonMarkdown(text);
  const jsonText = extractJsonObject(cleanedText);

  if (!jsonText) {
    throw new Error("Gemini did not return JSON.");
  }

  const parsed = JSON.parse(jsonText) as Partial<AnalysisResult> & {
    analysis?: AnalysisResult;
  };

  const analysis = parsed.analysis ?? parsed;

  return {
    score: Math.max(0, Math.min(100, Number(analysis.score) || 0)),
    verdict: String(analysis.verdict ?? "Review needed"),
    summary: String(analysis.summary ?? ""),
    strengths: Array.isArray(analysis.strengths)
      ? analysis.strengths.map(String)
      : [],
    gaps: Array.isArray(analysis.gaps) ? analysis.gaps.map(String) : [],
    actionItems: Array.isArray(analysis.actionItems)
      ? analysis.actionItems.map(String)
      : [],
    keywordCoverage: String(analysis.keywordCoverage ?? "N/A"),
    atsReadiness: String(analysis.atsReadiness ?? "N/A"),
    interviewRisk: String(analysis.interviewRisk ?? "N/A"),
    tailoredHeadline: String(analysis.tailoredHeadline ?? ""),
  };
}

export async function POST(request: Request) {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    return NextResponse.json(
      { error: "Missing GEMINI_API_KEY environment variable." },
      { status: 500 },
    );
  }

  const body = (await request.json()) as AnalyzeRequest;
  const jobDescription = body.jobDescription?.trim();
  const resumeText = body.resumeText?.trim();
  const skills = Array.isArray(body.skills) ? body.skills.filter(Boolean) : [];

  if (!jobDescription || !resumeText || skills.length === 0) {
    return NextResponse.json(
      { error: "Job description, skills, and resume text are required." },
      { status: 400 },
    );
  }

  const prompt = buildPrompt(jobDescription, skills, resumeText);
  let lastError: string | null = null;

  for (const model of fallbackModels) {
    try {
      const response = await callGemini(model, apiKey, prompt);
      const bodyText = await response.text();

      const payload = JSON.parse(bodyText) as {
        candidates?: Array<{
          content?: {
            parts?: Array<{ text?: string }>;
          };
        }>;
      };

      const text =
        payload.candidates?.[0]?.content?.parts
          ?.map((part) => part.text ?? "")
          .join("") ?? "";

      if (!text) {
        lastError = `Gemini returned an empty response from ${model}.`;
        continue;
      }

      try {
        const analysis = parseGeminiPayload(text);

        return NextResponse.json({ analysis, model });
      } catch {
        return NextResponse.json(
          {
            error:
              "Gemini returned an unexpected format. Ask it to emit strict JSON only.",
            raw: text,
            model,
          },
          { status: 502 },
        );
      }
    } catch (error) {
      lastError =
        error instanceof Error
          ? error.message
          : `Gemini request failed for ${model}.`;

      if (!lastError.includes("503") && !lastError.includes("429")) {
        return NextResponse.json({ error: lastError, model }, { status: 502 });
      }
    }
  }

  return NextResponse.json(
    {
      error:
        lastError ??
        "Gemini is temporarily unavailable. Please try again in a moment.",
    },
    { status: 503 },
  );
}
