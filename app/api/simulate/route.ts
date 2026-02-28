import { NextRequest, NextResponse } from "next/server";

const SYSTEM_PROMPT = `You are the game engine for a financial crisis simulator for EAFIT's Risk Management graduate program (Colombia). Cases: Lehman Brothers 2008, Silicon Valley Bank 2023. Key concepts: credit risk, liquidity risk, maturity mismatch, ALM, bank runs, Basel III, LCR, NSFR, Repo 105, fire sales.

CRITICAL: Always respond with ONLY valid JSON. No markdown, no text outside the JSON object.

Schema for NEW SITUATION:
{"situacion":"<dramatic present-tense narrative in Spanish, max 60 words>","contexto_tecnico":"<risk concept in Spanish, max 30 words>","opciones":[{"id":"A","texto":"<action in Spanish, max 15 words>","riesgo":"alto"},{"id":"B","texto":"<action, max 15 words>","riesgo":"medio"},{"id":"C","texto":"<action, max 15 words>","riesgo":"bajo"}],"indicadores":{"liquidez":70,"confianza_mercado":65,"capital":75},"crisis_level":2}

Schema for DECISION EVALUATION:
{"evaluacion":"<technical assessment in Spanish, max 40 words>","consecuencia":"<market consequence in Spanish, max 40 words>","puntos":<integer -20 to 30>,"nueva_situacion":"<next scene in Spanish, max 50 words>","contexto_tecnico":"<risk concept, max 30 words>","opciones":[{"id":"A","texto":"<action, max 15 words>","riesgo":"alto"},{"id":"B","texto":"<action, max 15 words>","riesgo":"medio"},{"id":"C","texto":"<action, max 15 words>","riesgo":"bajo"}],"indicadores":{"liquidez":<0-100>,"confianza_mercado":<0-100>,"capital":<0-100>},"crisis_level":<1-5>,"game_over":<boolean>,"game_over_reason":"<if game_over true: final outcome in Spanish, max 40 words, else empty string>"}

All fields required. Keep text SHORT to avoid truncation.`;

function extractJson(raw: string) {
  const trimmed = raw.trim();

  try {
    return JSON.parse(trimmed);
  } catch {
    // Continue to fenced/substring strategies
  }

  const fence = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  if (fence) {
    try {
      return JSON.parse(fence[1].trim());
    } catch {
      // Continue
    }
  }

  let depth = 0;
  let start = -1;

  for (let i = 0; i < trimmed.length; i += 1) {
    if (trimmed[i] === "{") {
      if (depth === 0) start = i;
      depth += 1;
      continue;
    }

    if (trimmed[i] === "}") {
      depth -= 1;
      if (depth === 0 && start !== -1) {
        try {
          return JSON.parse(trimmed.slice(start, i + 1));
        } catch {
          // Continue scanning
        }
      }
    }
  }

  throw new Error("No valid JSON found in model response");
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { prompt?: string };
    const prompt = body.prompt?.trim();

    if (!prompt) {
      return NextResponse.json({ error: "Prompt requerido" }, { status: 400 });
    }

    const apiKey = process.env.ANTHROPIC_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "Falta ANTHROPIC_API_KEY en variables de entorno" },
        { status: 500 }
      );
    }

    const response = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 1500,
        system: SYSTEM_PROMPT,
        messages: [{ role: "user", content: prompt }],
      }),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => "");
      return NextResponse.json(
        { error: `Anthropic ${response.status}: ${errText.slice(0, 160)}` },
        { status: 502 }
      );
    }

    const data = (await response.json()) as {
      content?: Array<{ type?: string; text?: string }>;
    };

    const raw = (data.content || [])
      .map((block) => block.text || "")
      .join("")
      .trim();

    const parsed = extractJson(raw);
    return NextResponse.json(parsed);
  } catch (error) {
    return NextResponse.json(
      {
        error:
          error instanceof Error ? error.message : "Error inesperado al procesar la solicitud",
      },
      { status: 500 }
    );
  }
}
