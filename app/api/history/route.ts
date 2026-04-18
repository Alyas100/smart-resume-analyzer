import { NextRequest, NextResponse } from "next/server";

import { createClient } from "@/utils/supabase/server";
import { cookies } from "next/headers";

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

type AnalysisHistoryItem = {
  id: string;
  createdAt: string;
  jobDescription: string;
  skills: string;
  resumeText: string;
  analysis: AnalysisResult;
};

type HistoryRow = {
  id: string;
  created_at: string;
  job_description: string;
  skills: string;
  resume_text: string;
  analysis: AnalysisResult;
};

const maxHistoryItems = 8;

function toHistoryItem(row: HistoryRow): AnalysisHistoryItem {
  return {
    id: row.id,
    createdAt: row.created_at,
    jobDescription: row.job_description,
    skills: row.skills,
    resumeText: row.resume_text,
    analysis: row.analysis,
  };
}

export async function GET(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = createClient(cookieStore);
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const { data, error } = await supabase
      .from("analysis_history")
      .select("id, created_at, job_description, skills, resume_text, analysis")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(maxHistoryItems);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ history: (data ?? []).map(toHistoryItem) });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Could not load history.",
      },
      { status: 500 },
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as {
      item?: {
        jobDescription?: string;
        skills?: string;
        resumeText?: string;
        analysis?: AnalysisResult;
      };
    };

    const item = body.item;

    if (!item) {
      return NextResponse.json({ error: "item is required." }, { status: 400 });
    }

    if (
      !item.jobDescription ||
      !item.skills ||
      !item.resumeText ||
      !item.analysis
    ) {
      return NextResponse.json(
        { error: "History item is missing required fields." },
        { status: 400 },
      );
    }

    const cookieStore = await cookies();
    const supabase = createClient(cookieStore);
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const insertPayload = {
      user_id: user.id,
      job_description: item.jobDescription,
      skills: item.skills,
      resume_text: item.resumeText,
      analysis: item.analysis,
    };

    let { data: savedRow, error: saveError } = await supabase
      .from("analysis_history")
      .insert(insertPayload)
      .select("id, created_at, job_description, skills, resume_text, analysis")
      .single();

    const sessionIdRequired =
      !!saveError &&
      /session_id/i.test(saveError.message) &&
      /not-null|null value/i.test(saveError.message);

    if (sessionIdRequired) {
      const legacyInsert = await supabase
        .from("analysis_history")
        .insert({ ...insertPayload, session_id: user.id })
        .select(
          "id, created_at, job_description, skills, resume_text, analysis",
        )
        .single();

      savedRow = legacyInsert.data;
      saveError = legacyInsert.error;
    }

    if (saveError || !savedRow) {
      return NextResponse.json(
        { error: saveError?.message ?? "Could not save history item." },
        { status: 500 },
      );
    }

    const { data: oldRows } = await supabase
      .from("analysis_history")
      .select("id")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .range(maxHistoryItems, 500);

    const idsToDelete = (oldRows ?? []).map((row) => row.id);

    if (idsToDelete.length > 0) {
      await supabase.from("analysis_history").delete().in("id", idsToDelete);
    }

    return NextResponse.json({ saved: toHistoryItem(savedRow) });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not save history item.",
      },
      { status: 500 },
    );
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const cookieStore = await cookies();
    const supabase = createClient(cookieStore);
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
    }

    const { error } = await supabase
      .from("analysis_history")
      .delete()
      .eq("user_id", user.id);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Could not clear history.",
      },
      { status: 500 },
    );
  }
}
