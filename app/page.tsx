"use client";

import { useEffect, useRef, useState } from "react";

type RiskLevel = "alto" | "medio" | "bajo";

type Screen = "menu" | "scenario" | "role" | "game" | "result";
type Phase = "idle" | "deciding" | "loading" | "evaluated" | "done";

interface Role {
  id: string;
  name: string;
  title: string;
  icon: string;
  description: string;
  style: string;
}

interface Scenario {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  color: string;
  accent: string;
  roles: Role[];
}

interface Option {
  id: string;
  texto: string;
  riesgo: RiskLevel;
}

interface Indicators {
  liquidez: number;
  confianza_mercado: number;
  capital: number;
}

interface GameState {
  situacion: string;
  contexto_tecnico: string;
  opciones: Option[];
  indicadores: Indicators;
  crisis_level: number;
}

interface EvaluationState {
  evaluacion: string;
  consecuencia: string;
  puntos: number;
  nueva_situacion: string;
  contexto_tecnico: string;
  opciones: Option[];
  indicadores: Indicators;
  crisis_level: number;
  game_over: boolean;
  game_over_reason: string;
}

interface EvaluationPayload extends Partial<EvaluationState> {
  situacion?: string;
}

interface HistoryItem {
  round: number;
  decision: string;
}

const SCENARIOS: Record<string, Scenario> = {
  lehman: {
    id: "lehman",
    title: "LEHMAN BROTHERS",
    subtitle: "Septiembre 2008",
    description:
      "La crisis de crédito estructurado amenaza al mayor banco de inversión del mundo.",
    color: "#c0392b",
    accent: "#e74c3c",
    roles: [
      {
        id: "ceo",
        name: "Richard Fuld",
        title: "CEO — Lehman Brothers",
        icon: "👔",
        description:
          "Tu firma lleva 158 años en pie. No puedes dejar que caiga.",
        style: "Decisivo, optimista, ego institucional fuerte.",
      },
      {
        id: "cro",
        name: "Chief Risk Officer",
        title: "CRO — Gestión de Riesgos",
        icon: "⚠️",
        description:
          "Llevas meses advirtiendo sobre el apalancamiento excesivo y Repo 105.",
        style: "Técnico, cauteloso, frustrado con la dirección.",
      },
      {
        id: "reg",
        name: "Timothy Geithner",
        title: "Presidente — NY Fed",
        icon: "🏛️",
        description:
          "Debes decidir si el gobierno interviene o deja caer a Lehman.",
        style: "Político, pragmático, consciente del riesgo sistémico.",
      },
    ],
  },
  svb: {
    id: "svb",
    title: "SILICON VALLEY BANK",
    subtitle: "Marzo 2023",
    description:
      "Una corrida bancaria en la era digital. Miles de millones en horas.",
    color: "#1a6b8a",
    accent: "#2980b9",
    roles: [
      {
        id: "cfo",
        name: "Daniel Beck",
        title: "CFO — Silicon Valley Bank",
        icon: "📊",
        description:
          "Firmaste la venta de bonos con pérdidas. El mercado entra en pánico.",
        style:
          "Analítico, bajo presión extrema, intentando controlar la narrativa.",
      },
      {
        id: "founder",
        name: "CEO de Startup",
        title: "Depositante — $12M en SVB",
        icon: "🚀",
        description:
          "Tu startup tiene toda su caja en SVB. El grupo de WhatsApp dice: retira ya.",
        style:
          "Pragmático, urgido por inversionistas, cada minuto cuenta.",
      },
      {
        id: "fdic",
        name: "Martin Gruenberg",
        title: "Chairman — FDIC",
        icon: "🛡️",
        description:
          "Debes decidir cómo intervenir para evitar el contagio al sistema.",
        style: "Institucional, consciente del precedente regulatorio.",
      },
    ],
  },
};

function safeGame(r: Partial<GameState>): GameState {
  const sourceIndicators: Partial<Indicators> = r.indicadores ?? {};

  const defaultOptions: Option[] = [
    {
      id: "A",
      texto: "Actuar de forma conservadora, reducir exposición",
      riesgo: "bajo",
    },
    {
      id: "B",
      texto: "Mantener posición y comunicar calma al mercado",
      riesgo: "medio",
    },
    {
      id: "C",
      texto: "Tomar medidas agresivas para recuperar confianza",
      riesgo: "alto",
    },
  ];

  return {
    situacion: r.situacion ?? "La crisis se desarrolla. El tiempo es crítico.",
    contexto_tecnico:
      r.contexto_tecnico ??
      "Riesgo de liquidez: incapacidad de cumplir obligaciones inmediatas.",
    opciones:
      Array.isArray(r.opciones) && r.opciones.length >= 2
        ? r.opciones.slice(0, 3)
        : defaultOptions,
    indicadores: {
      liquidez: Number(sourceIndicators.liquidez) || 65,
      confianza_mercado: Number(sourceIndicators.confianza_mercado) || 60,
      capital: Number(sourceIndicators.capital) || 70,
    },
    crisis_level: Number(r.crisis_level) || 1,
  };
}

async function callApiWithRetry(prompt: string, attempt = 0): Promise<Record<string, unknown>> {
  try {
    const res = await fetch("/api/simulate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ prompt }),
    });

    if (!res.ok) {
      const payload = (await res.json().catch(() => ({}))) as { error?: string };
      throw new Error(payload.error ?? `HTTP ${res.status}`);
    }

    return (await res.json()) as Record<string, unknown>;
  } catch (err) {
    if (attempt < 1) {
      await new Promise((resolve) => setTimeout(resolve, 800));
      return callApiWithRetry(prompt, attempt + 1);
    }
    throw err;
  }
}

function Bar({ label, value }: { label: string; value: number }) {
  const v = Math.max(0, Math.min(100, Number(value) || 0));
  const c = v > 60 ? "#10b981" : v > 30 ? "#f59e0b" : "#ef4444";

  return (
    <div style={{ marginBottom: "10px" }}>
      <div
        style={{ display: "flex", justifyContent: "space-between", marginBottom: "3px" }}
      >
        <span
          style={{
            fontFamily: "monospace",
            fontSize: "9px",
            color: "#52525b",
            letterSpacing: "0.1em",
          }}
        >
          {label.toUpperCase()}
        </span>
        <span
          style={{
            fontFamily: "monospace",
            fontSize: "10px",
            fontWeight: "bold",
            color: c,
          }}
        >
          {v}%
        </span>
      </div>
      <div style={{ height: "4px", background: "#1f1f1f", borderRadius: "2px" }}>
        <div
          style={{
            width: `${v}%`,
            height: "100%",
            background: c,
            borderRadius: "2px",
            transition: "width 1.2s ease, background 1s",
          }}
        />
      </div>
    </div>
  );
}

function LoadingBar({ color, label }: { color?: string; label: string }) {
  const [pct, setPct] = useState(0);
  const [elapsed, setElapsed] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setPct((p) => {
        if (p < 85) return p + (85 - p) * 0.06;
        return p;
      });
      setElapsed((e) => e + 0.3);
    }, 300);

    return () => clearInterval(interval);
  }, []);

  return (
    <div
      style={{
        padding: "14px 16px",
        background: "rgba(255,255,255,0.02)",
        border: "1px solid #1f1f1f",
      }}
    >
      <div
        style={{ display: "flex", justifyContent: "space-between", marginBottom: "8px" }}
      >
        <span style={{ fontFamily: "monospace", fontSize: "10px", color: "#52525b" }}>
          {label}
        </span>
        <span style={{ fontFamily: "monospace", fontSize: "10px", color: "#3f3f46" }}>
          {elapsed.toFixed(1)}s
        </span>
      </div>
      <div
        style={{
          height: "3px",
          background: "#1f1f1f",
          borderRadius: "2px",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            width: `${pct}%`,
            height: "100%",
            background: color || "#71717a",
            borderRadius: "2px",
            transition: "width 0.3s ease",
          }}
        />
      </div>
      <div
        style={{
          marginTop: "8px",
          fontFamily: "monospace",
          fontSize: "10px",
          color: "#3f3f46",
          display: "flex",
          gap: "6px",
          alignItems: "center",
        }}
      >
        {
          ["Analizando decisión", "Calculando consecuencias", "Generando escenario"][
            Math.floor(elapsed / 2) % 3
          ]
        }
        <span style={{ animation: "pulse 1s infinite" }}>...</span>
      </div>
    </div>
  );
}

export default function Home() {
  const [screen, setScreen] = useState<Screen>("menu");
  const [sid, setSid] = useState<string | null>(null);
  const [rid, setRid] = useState<string | null>(null);
  const [game, setGame] = useState<GameState | null>(null);
  const [eval_, setEval] = useState<EvaluationState | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [score, setScore] = useState(0);
  const [round, setRound] = useState(1);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [err, setErr] = useState<string | null>(null);
  const [errDetail, setErrDetail] = useState("");
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const sc = sid ? SCENARIOS[sid] : null;
  const role = sc && rid ? sc.roles.find((r) => r.id === rid) : null;
  const ind = eval_?.indicadores || game?.indicadores || {
    liquidez: 70,
    confianza_mercado: 65,
    capital: 75,
  };
  const cl = eval_?.crisis_level || game?.crisis_level || 1;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [phase, eval_, game, err]);

  const buildHistStr = (hist: HistoryItem[]) =>
    hist
      .slice(-3)
      .map((h) => `R${h.round}:"${h.decision}"`)
      .join("|");

  async function startGame() {
    if (!sc || !role) return;

    setErr(null);
    setErrDetail("");
    setPhase("loading");
    setScore(0);
    setRound(1);
    setHistory([]);
    setEval(null);
    setGame(null);

    try {
      const response = await callApiWithRetry(
        `START GAME. Scenario: ${sc.title} (${sc.subtitle}). Player role: ${role.name} — ${role.title}. Style: ${role.style}. Generate the opening crisis situation. JSON for new situation only.`
      );
      setGame(safeGame(response as Partial<GameState>));
      setScreen("game");
      setPhase("deciding");
    } catch (error) {
      setErr("No se pudo iniciar la simulación.");
      setErrDetail(error instanceof Error ? error.message : "Error desconocido");
      setPhase("idle");
    }
  }

  async function decide(opt: Option) {
    if (phase !== "deciding" || !role || !game) return;

    setErr(null);
    setErrDetail("");
    setPhase("loading");

    const previousHistory = history;
    const newHist = [...history, { round, decision: opt.texto }];
    setHistory(newHist);

    const isLast = round >= 6;
    const histStr = buildHistStr(newHist);
    const prompt = `EVALUATE DECISION. Role: ${role.name}. Decision taken: "${opt.texto}". Previous situation: "${game.situacion.slice(0, 120)}". History(last 3): ${histStr}. Round: ${round}/6. Score: ${score}.${isLast ? " FINAL ROUND: set game_over=true." : ""} JSON for decision evaluation only.`;

    try {
      const response = await callApiWithRetry(prompt);
      const parsed = response as EvaluationPayload;
      const pts = typeof parsed.puntos === "number" ? parsed.puntos : 0;
      const newScore = Math.max(0, Math.min(100, score + pts));
      setScore(newScore);

      const safe: EvaluationState = {
        evaluacion: parsed.evaluacion || "Decisión registrada.",
        consecuencia: parsed.consecuencia || "El mercado reacciona.",
        puntos: pts,
        nueva_situacion:
          parsed.nueva_situacion || parsed.situacion || "La situación evoluciona.",
        contexto_tecnico: parsed.contexto_tecnico || "",
        opciones:
          Array.isArray(parsed.opciones) && parsed.opciones.length >= 2
            ? (parsed.opciones as Option[])
            : game.opciones,
        indicadores: {
          liquidez: Number(parsed.indicadores?.liquidez) || ind.liquidez,
          confianza_mercado:
            Number(parsed.indicadores?.confianza_mercado) || ind.confianza_mercado,
          capital: Number(parsed.indicadores?.capital) || ind.capital,
        },
        crisis_level: Number(parsed.crisis_level) || cl,
        game_over: Boolean(parsed.game_over) || isLast,
        game_over_reason: parsed.game_over_reason || "",
      };

      setEval(safe);
      setPhase(safe.game_over ? "done" : "evaluated");
    } catch (error) {
      setErr("Error al evaluar la decisión. Intenta otra opción.");
      setErrDetail(error instanceof Error ? error.message : "Error desconocido");
      setHistory(previousHistory);
      setPhase("deciding");
    }
  }

  function nextRound() {
    if (!eval_) return;
    setGame(safeGame({ ...eval_, situacion: eval_.nueva_situacion }));
    setEval(null);
    setRound((r) => r + 1);
    setPhase("deciding");
  }

  function reset() {
    setScreen("menu");
    setSid(null);
    setRid(null);
    setGame(null);
    setEval(null);
    setPhase("idle");
    setScore(0);
    setRound(1);
    setHistory([]);
    setErr(null);
    setErrDetail("");
  }

  const M = { fontFamily: "monospace" };
  const G = { fontFamily: "Georgia,serif" };

  if (screen === "menu")
    return (
      <div
        style={{
          minHeight: "100vh",
          background: "#09090b",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px",
          position: "relative",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            opacity: 0.03,
            backgroundImage:
              "repeating-linear-gradient(0deg,transparent,transparent 39px,#ffffff 39px,#ffffff 40px),repeating-linear-gradient(90deg,transparent,transparent 39px,#ffffff 39px,#ffffff 40px)",
          }}
        />
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: "3px",
            background: "linear-gradient(90deg,#c0392b,#f59e0b,#1a6b8a)",
          }}
        />
        <div style={{ position: "relative", zIndex: 1, textAlign: "center", maxWidth: "460px" }}>
          <div
            style={{
              ...M,
              fontSize: "10px",
              letterSpacing: "0.35em",
              color: "#52525b",
              marginBottom: "12px",
            }}
          >
            EAFIT · MAESTRÍA EN GESTIÓN DE RIESGOS
          </div>
          <h1
            style={{
              ...G,
              fontSize: "72px",
              fontWeight: 700,
              color: "#fff",
              margin: "0 0 6px",
              lineHeight: 1,
            }}
          >
            CRISIS
          </h1>
          <p
            style={{
              ...G,
              fontSize: "16px",
              color: "#71717a",
              fontStyle: "italic",
              marginBottom: "32px",
              margin: "0 0 32px",
            }}
          >
            Simulador de Toma de Decisiones Financieras
          </p>
          <div style={{ ...M, fontSize: "11px", color: "#3f3f46", lineHeight: 1.9, marginBottom: "36px" }}>
            Lehman Brothers 2008 &nbsp;·&nbsp; Silicon Valley Bank 2023
            <br />
            Riesgo de crédito &nbsp;·&nbsp; Liquidez &nbsp;·&nbsp; ALM &nbsp;·&nbsp;
            Corridas bancarias
          </div>
          <button
            onClick={() => setScreen("scenario")}
            style={{
              ...M,
              padding: "13px 44px",
              background: "rgba(255,255,255,0.05)",
              border: "1px solid #3f3f46",
              color: "#fff",
              fontSize: "12px",
              letterSpacing: "0.22em",
              cursor: "pointer",
            }}
          >
            INICIAR SIMULACIÓN →
          </button>
        </div>
        <style>{"@keyframes pulse{0%,100%{opacity:1}50%{opacity:.4}}"}</style>
      </div>
    );

  if (screen === "scenario")
    return (
      <div
        style={{
          minHeight: "100vh",
          background: "#09090b",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: "3px",
            background: "linear-gradient(90deg,#c0392b,#f59e0b,#1a6b8a)",
          }}
        />
        <div style={{ maxWidth: "600px", width: "100%", position: "relative", zIndex: 1 }}>
          <div style={{ textAlign: "center", marginBottom: "28px" }}>
            <div
              style={{
                ...M,
                fontSize: "10px",
                letterSpacing: "0.3em",
                color: "#52525b",
                marginBottom: "6px",
              }}
            >
              PASO 1 DE 2
            </div>
            <h2 style={{ ...G, fontSize: "26px", color: "#fff", margin: 0 }}>
              Elige el Escenario
            </h2>
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "14px" }}>
            {Object.values(SCENARIOS).map((s) => (
              <button
                key={s.id}
                onClick={() => {
                  setSid(s.id);
                  setScreen("role");
                }}
                style={{
                  padding: "22px",
                  textAlign: "left",
                  background: sid === s.id ? `${s.color}18` : "rgba(255,255,255,0.02)",
                  border: `1px solid ${s.color}35`,
                  cursor: "pointer",
                  position: "relative",
                }}
              >
                <div
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    bottom: 0,
                    width: "3px",
                    background: s.color,
                  }}
                />
                <div
                  style={{
                    ...M,
                    fontSize: "10px",
                    color: s.accent,
                    letterSpacing: "0.12em",
                    marginBottom: "6px",
                  }}
                >
                  {s.subtitle}
                </div>
                <div style={{ ...G, fontSize: "18px", color: "#fff", marginBottom: "8px" }}>
                  {s.title}
                </div>
                <div style={{ ...M, fontSize: "11px", color: "#71717a", lineHeight: 1.5 }}>
                  {s.description}
                </div>
              </button>
            ))}
          </div>
          <div style={{ marginTop: "16px", textAlign: "center" }}>
            <button
              onClick={() => setScreen("menu")}
              style={{
                ...M,
                padding: "10px 22px",
                background: "transparent",
                border: "1px solid #27272a",
                color: "#71717a",
                fontSize: "11px",
                cursor: "pointer",
              }}
            >
              ← VOLVER
            </button>
          </div>
        </div>
      </div>
    );

  if (screen === "role")
    return (
      <div
        style={{
          minHeight: "100vh",
          background: "#09090b",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: "3px",
            background: "linear-gradient(90deg,#c0392b,#f59e0b,#1a6b8a)",
          }}
        />
        <div style={{ maxWidth: "540px", width: "100%", position: "relative", zIndex: 1 }}>
          <div style={{ textAlign: "center", marginBottom: "28px" }}>
            <div
              style={{
                ...M,
                fontSize: "10px",
                letterSpacing: "0.3em",
                color: "#52525b",
                marginBottom: "6px",
              }}
            >
              PASO 2 DE 2 &nbsp;·&nbsp; {sc?.title}
            </div>
            <h2 style={{ ...G, fontSize: "26px", color: "#fff", margin: 0 }}>
              Elige tu Rol
            </h2>
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: "10px" }}>
            {sc?.roles.map((r) => (
              <button
                key={r.id}
                onClick={() => setRid(r.id)}
                style={{
                  padding: "16px 18px",
                  textAlign: "left",
                  background: rid === r.id ? `${sc.color}18` : "rgba(255,255,255,0.02)",
                  border: `1px solid ${rid === r.id ? sc.accent : "#27272a"}`,
                  cursor: "pointer",
                  display: "flex",
                  gap: "14px",
                  alignItems: "flex-start",
                }}
              >
                <span style={{ fontSize: "26px", lineHeight: 1, flexShrink: 0 }}>{r.icon}</span>
                <div>
                  <div
                    style={{
                      ...M,
                      fontSize: "9px",
                      color: sc.accent,
                      letterSpacing: "0.12em",
                      marginBottom: "2px",
                    }}
                  >
                    {r.title}
                  </div>
                  <div style={{ ...G, fontSize: "16px", color: "#fff", marginBottom: "4px" }}>
                    {r.name}
                  </div>
                  <div style={{ ...M, fontSize: "11px", color: "#71717a", lineHeight: 1.4 }}>
                    {r.description}
                  </div>
                </div>
              </button>
            ))}
          </div>
          {err && (
            <div
              style={{
                marginTop: "12px",
                padding: "10px 12px",
                background: "#ef444410",
                border: "1px solid #ef444440",
                color: "#ef4444",
                ...M,
                fontSize: "11px",
              }}
            >
              {err}{" "}
              {errDetail && (
                <span style={{ color: "#ef4444aa", fontSize: "10px" }}>({errDetail})</span>
              )}
            </div>
          )}
          <div style={{ display: "flex", gap: "10px", marginTop: "14px" }}>
            <button
              onClick={() => setScreen("scenario")}
              style={{
                ...M,
                padding: "12px 22px",
                background: "transparent",
                border: "1px solid #27272a",
                color: "#71717a",
                fontSize: "11px",
                cursor: "pointer",
              }}
            >
              ← VOLVER
            </button>
            <button
              onClick={startGame}
              disabled={!rid || phase === "loading"}
              style={{
                flex: 1,
                padding: "12px",
                background: rid && phase !== "loading" ? sc?.color : "#27272a",
                color: "#fff",
                border: "none",
                ...M,
                fontSize: "12px",
                letterSpacing: "0.15em",
                cursor: rid && phase !== "loading" ? "pointer" : "not-allowed",
                opacity: !rid || phase === "loading" ? 0.6 : 1,
              }}
            >
              {phase === "loading" ? "INICIANDO IA..." : "COMENZAR →"}
            </button>
          </div>
        </div>
      </div>
    );

  if (screen === "result") {
    const pct = Math.min(100, Math.max(0, score));
    const grade =
      pct >= 75 ? "GESTIÓN SÓLIDA" : pct >= 45 ? "GESTIÓN ACEPTABLE" : "GESTIÓN EN CRISIS";
    const gc = pct >= 75 ? "#10b981" : pct >= 45 ? "#f59e0b" : "#ef4444";

    return (
      <div
        style={{
          minHeight: "100vh",
          background: "#09090b",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px",
        }}
      >
        <div
          style={{
            position: "absolute",
            top: 0,
            left: 0,
            right: 0,
            height: "3px",
            background: "linear-gradient(90deg,#c0392b,#f59e0b,#1a6b8a)",
          }}
        />
        <div
          style={{
            maxWidth: "500px",
            width: "100%",
            textAlign: "center",
            position: "relative",
            zIndex: 1,
          }}
        >
          <div
            style={{
              ...M,
              fontSize: "10px",
              letterSpacing: "0.3em",
              color: "#52525b",
              marginBottom: "16px",
            }}
          >
            SIMULACIÓN COMPLETADA &nbsp;·&nbsp; {sc?.title}
          </div>
          <div
            style={{
              ...G,
              fontSize: "96px",
              fontWeight: 700,
              color: gc,
              lineHeight: 1,
              marginBottom: "4px",
            }}
          >
            {pct}
          </div>
          <div
            style={{
              ...M,
              fontSize: "12px",
              letterSpacing: "0.22em",
              color: gc,
              marginBottom: "32px",
            }}
          >
            {grade}
          </div>
          <div
            style={{
              padding: "18px",
              marginBottom: "16px",
              background: "rgba(255,255,255,0.02)",
              border: "1px solid #1f1f1f",
              textAlign: "left",
            }}
          >
            <div
              style={{
                ...M,
                fontSize: "9px",
                letterSpacing: "0.2em",
                color: "#3f3f46",
                marginBottom: "12px",
              }}
            >
              REGISTRO DE DECISIONES
            </div>
            {history.map((h, i) => (
              <div key={i} style={{ display: "flex", gap: "10px", marginBottom: "8px" }}>
                <span style={{ ...M, fontSize: "10px", color: sc?.accent, minWidth: "22px" }}>
                  R{h.round}
                </span>
                <span style={{ ...M, fontSize: "11px", color: "#a1a1aa", lineHeight: 1.4 }}>
                  {h.decision}
                </span>
              </div>
            ))}
          </div>
          {eval_?.game_over_reason && (
            <div
              style={{
                padding: "14px",
                marginBottom: "16px",
                background: "#ef444408",
                border: "1px solid #ef444425",
                textAlign: "left",
              }}
            >
              <div style={{ ...M, fontSize: "9px", color: "#ef4444", marginBottom: "6px" }}>
                DESENLACE FINAL
              </div>
              <p
                style={{
                  ...G,
                  fontSize: "13px",
                  color: "#d4d4d8",
                  margin: 0,
                  lineHeight: 1.5,
                  fontStyle: "italic",
                }}
              >
                {eval_.game_over_reason}
              </p>
            </div>
          )}
          <button
            onClick={reset}
            style={{
              width: "100%",
              padding: "13px",
              background: sc?.color,
              color: "#fff",
              border: "none",
              ...M,
              fontSize: "12px",
              letterSpacing: "0.15em",
              cursor: "pointer",
            }}
          >
            JUGAR DE NUEVO
          </button>
        </div>
      </div>
    );
  }

  if (screen === "game")
    return (
      <div style={{ minHeight: "100vh", background: "#09090b", display: "flex", flexDirection: "column" }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "9px 18px",
            borderBottom: "1px solid #1a1a1a",
            background: "#080808",
            flexShrink: 0,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <div
              style={{
                width: "7px",
                height: "7px",
                borderRadius: "50%",
                background: sc?.accent,
                animation: "pulse 2s infinite",
              }}
            />
            <span style={{ ...M, fontSize: "10px", letterSpacing: "0.15em", color: "#52525b" }}>
              {sc?.title} &nbsp;·&nbsp; {sc?.subtitle}
            </span>
          </div>
          <div style={{ display: "flex", gap: "16px", alignItems: "center" }}>
            <span style={{ ...M, fontSize: "10px", color: "#3f3f46" }}>RONDA {round}/6</span>
            <span
              style={{
                ...M,
                fontSize: "13px",
                fontWeight: "bold",
                color: score >= 50 ? "#10b981" : "#ef4444",
              }}
            >
              {score} pts
            </span>
          </div>
        </div>

        <div style={{ display: "flex", flex: 1, overflow: "hidden" }}>
          <div
            style={{
              width: "164px",
              borderRight: "1px solid #1a1a1a",
              padding: "16px 13px",
              background: "#080808",
              flexShrink: 0,
              display: "flex",
              flexDirection: "column",
              gap: "18px",
              overflowY: "auto",
            }}
          >
            <div>
              <div style={{ fontSize: "22px", marginBottom: "5px" }}>{role?.icon}</div>
              <div style={{ ...M, fontSize: "9px", color: sc?.accent, letterSpacing: "0.1em", marginBottom: "2px" }}>
                {role?.title}
              </div>
              <div style={{ ...G, fontSize: "13px", color: "#e4e4e7" }}>{role?.name}</div>
            </div>
            <div>
              <div style={{ ...M, fontSize: "9px", letterSpacing: "0.15em", color: "#3f3f46", marginBottom: "10px" }}>
                INDICADORES
              </div>
              <Bar label="Liquidez" value={ind.liquidez} />
              <Bar label="Confianza" value={ind.confianza_mercado} />
              <Bar label="Capital" value={ind.capital} />
            </div>
            <div>
              <div style={{ ...M, fontSize: "9px", letterSpacing: "0.15em", color: "#3f3f46", marginBottom: "6px" }}>
                NIVEL CRISIS
              </div>
              <div style={{ display: "flex", gap: "3px" }}>
                {[1, 2, 3, 4, 5].map((i) => (
                  <div
                    key={i}
                    style={{
                      flex: 1,
                      height: "5px",
                      borderRadius: "2px",
                      background: i <= cl ? "#ef4444" : "#1f1f1f",
                      transition: "background 0.5s",
                    }}
                  />
                ))}
              </div>
            </div>
            <div style={{ ...M, fontSize: "8px", color: "#27272a", borderTop: "1px solid #1a1a1a", paddingTop: "8px" }}>
              <div>phase: {phase}</div>
              <div>round: {round}</div>
            </div>
          </div>

          <div
            style={{
              flex: 1,
              padding: "18px 20px",
              overflowY: "auto",
              display: "flex",
              flexDirection: "column",
              gap: "12px",
            }}
          >
            <div style={{ padding: "15px", background: `${sc?.color}07`, border: `1px solid ${sc?.color}22` }}>
              <div style={{ ...M, fontSize: "9px", letterSpacing: "0.2em", color: sc?.accent, marginBottom: "8px" }}>
                {phase === "evaluated" || phase === "done" ? "CONSECUENCIA" : "SITUACIÓN ACTUAL"}
              </div>
              <p style={{ ...G, fontSize: "14px", color: "#e4e4e7", lineHeight: 1.65, margin: 0 }}>
                {phase === "evaluated" || phase === "done" ? eval_?.consecuencia : game?.situacion}
              </p>
            </div>

            <div style={{ padding: "11px 13px", background: "rgba(255,255,255,0.015)", border: "1px solid #1a1a1a" }}>
              <div style={{ ...M, fontSize: "9px", letterSpacing: "0.15em", color: "#3f3f46", marginBottom: "5px" }}>
                ⚡ CONCEPTO DE RIESGO
              </div>
              <p style={{ ...M, fontSize: "11px", color: "#71717a", lineHeight: 1.5, margin: 0 }}>
                {(phase === "evaluated" || phase === "done" ? eval_?.contexto_tecnico : game?.contexto_tecnico) || "—"}
              </p>
            </div>

            {phase === "loading" && <LoadingBar color={sc?.accent} label="Motor de IA procesando..." />}

            {(phase === "evaluated" || phase === "done") && eval_ && (
              <div
                style={{
                  padding: "15px",
                  background: eval_.puntos >= 0 ? "#10b98108" : "#ef444408",
                  border: `1px solid ${eval_.puntos >= 0 ? "#10b98125" : "#ef444430"}`,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: "8px",
                  }}
                >
                  <div
                    style={{
                      ...M,
                      fontSize: "9px",
                      letterSpacing: "0.15em",
                      color: eval_.puntos >= 0 ? "#10b981" : "#ef4444",
                    }}
                  >
                    {eval_.puntos >= 0 ? "✓ EVALUACIÓN TÉCNICA" : "✗ EVALUACIÓN TÉCNICA"}
                  </div>
                  <span
                    style={{
                      ...M,
                      fontSize: "14px",
                      fontWeight: "bold",
                      color: eval_.puntos >= 0 ? "#10b981" : "#ef4444",
                    }}
                  >
                    {eval_.puntos >= 0 ? "+" : ""}
                    {eval_.puntos} pts
                  </span>
                </div>
                <p style={{ ...M, fontSize: "11px", color: "#a1a1aa", lineHeight: 1.6, margin: "0 0 12px" }}>
                  {eval_.evaluacion}
                </p>
                {phase === "evaluated" && (
                  <button
                    onClick={nextRound}
                    style={{
                      padding: "9px 20px",
                      background: sc?.color,
                      color: "#fff",
                      border: "none",
                      ...M,
                      fontSize: "11px",
                      letterSpacing: "0.15em",
                      cursor: "pointer",
                    }}
                  >
                    SIGUIENTE RONDA →
                  </button>
                )}
                {phase === "done" && (
                  <button
                    onClick={() => setScreen("result")}
                    style={{
                      padding: "9px 20px",
                      background: "#27272a",
                      color: "#fff",
                      border: "none",
                      ...M,
                      fontSize: "11px",
                      letterSpacing: "0.15em",
                      cursor: "pointer",
                    }}
                  >
                    VER RESULTADO FINAL →
                  </button>
                )}
              </div>
            )}

            {phase === "deciding" && game?.opciones && (
              <div>
                <div style={{ ...M, fontSize: "9px", letterSpacing: "0.2em", color: "#3f3f46", marginBottom: "8px" }}>
                  TU DECISIÓN
                </div>
                {game.opciones.map((opt) => {
                  const riskColor =
                    opt.riesgo === "alto" ? "#ef4444" : opt.riesgo === "medio" ? "#f59e0b" : "#10b981";

                  return (
                    <button
                      key={opt.id}
                      onClick={() => decide(opt)}
                      style={{
                        display: "flex",
                        gap: "12px",
                        alignItems: "flex-start",
                        width: "100%",
                        padding: "13px 15px",
                        textAlign: "left",
                        background: "rgba(255,255,255,0.02)",
                        border: "1px solid #1f1f1f",
                        cursor: "pointer",
                        marginBottom: "8px",
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.borderColor = sc?.color || "#1f1f1f";
                        e.currentTarget.style.background = `${sc?.color || "#1f1f1f"}10`;
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.borderColor = "#1f1f1f";
                        e.currentTarget.style.background = "rgba(255,255,255,0.02)";
                      }}
                    >
                      <span
                        style={{
                          ...M,
                          fontSize: "14px",
                          fontWeight: "bold",
                          color: sc?.accent,
                          minWidth: "16px",
                          flexShrink: 0,
                        }}
                      >
                        {opt.id}
                      </span>
                      <div style={{ flex: 1 }}>
                        <div style={{ ...M, fontSize: "12px", color: "#e4e4e7", lineHeight: 1.4, marginBottom: "5px" }}>
                          {opt.texto}
                        </div>
                        <div style={{ display: "flex", alignItems: "center", gap: "5px" }}>
                          <div
                            style={{
                              width: "5px",
                              height: "5px",
                              borderRadius: "50%",
                              background: riskColor,
                              flexShrink: 0,
                            }}
                          />
                          <span style={{ ...M, fontSize: "9px", color: "#52525b", letterSpacing: "0.1em" }}>
                            RIESGO {opt.riesgo.toUpperCase()}
                          </span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {err && (
              <div style={{ padding: "12px 14px", background: "#ef444410", border: "1px solid #ef444430" }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div>
                    <div style={{ ...M, fontSize: "11px", color: "#ef4444", marginBottom: "3px" }}>
                      ⚠ {err}
                    </div>
                    {errDetail && (
                      <div style={{ ...M, fontSize: "9px", color: "#ef4444aa" }}>
                        Detalle técnico: {errDetail.slice(0, 120)}
                      </div>
                    )}
                  </div>
                  <button
                    onClick={() => {
                      setErr(null);
                      setErrDetail("");
                    }}
                    style={{
                      background: "transparent",
                      border: "none",
                      color: "#ef4444",
                      cursor: "pointer",
                      fontSize: "16px",
                      lineHeight: 1,
                      padding: "0 0 0 8px",
                      flexShrink: 0,
                    }}
                  >
                    ×
                  </button>
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </div>
        </div>

        <style>{"@keyframes pulse{0%,100%{opacity:1}50%{opacity:.3}}"}</style>
      </div>
    );

  return null;
}
