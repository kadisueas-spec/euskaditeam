// Tarjetas del profe (dic-2026): frases del coach que aparecen en Entrenar,
// ANTES de la serie (primera del entrenamiento, primera de cada ejercicio) y
// DESPUÉS de guardarla (más reps que el máximo, menos que el mínimo).
//
// Lógica pura, sin React ni Supabase: decide qué tarjeta mostrar (o
// ninguna) a partir del momento, la serie, las frases y lo que ya se mostró
// en la sesión. El nivel cambia las frases, no las reglas.

export type CoachCardLevel = "off" | "soft" | "normal" | "intense";
export type CoachPhraseLevel = Exclude<CoachCardLevel, "off">;

export const COACH_CARD_LEVELS: CoachCardLevel[] = ["off", "soft", "normal", "intense"];

export const COACH_CARD_LEVEL_LABEL: Record<CoachCardLevel, string> = {
  off: "Apagado",
  soft: "Suave",
  normal: "Normal",
  intense: "Intenso",
};

export type CoachCardSituation =
  | "first_set_workout"
  | "first_set_exercise"
  | "reps_above_max"
  | "reps_below_min";

export type CoachCardMoment = "before" | "after";

// title: corto y grande ("Subileee"); null en frases sin título — la
// tarjeta muestra solo el texto.
export type CoachPhrase = {
  id: string;
  situation: CoachCardSituation;
  level: CoachPhraseLevel;
  title: string | null;
  text: string;
};

// Mismo tope que el CHECK de coach_phrases.title.
export const COACH_PHRASE_TITLE_MAX = 60;

// Topes por sesión: fáciles de cambiar. "Primera serie del entrenamiento"
// sale siempre (no cuenta contra los topes para decidir si sale).
export const COACH_CARDS_MAX_PER_SESSION = 6;
export const COACH_CARDS_MAX_BEFORE = 3;
export const COACH_CARDS_MAX_AFTER = 3;

// Lo que ya se mostró en la sesión (se guarda por workoutLogId).
export type CoachCardsSessionState = {
  phraseIds: string[];
  before: number;
  after: number;
  // Ejercicios que ya tuvieron su tarjeta de "antes" (una sola vez por
  // ejercicio y sesión, aunque el alumno vaya y vuelva sin cargar series).
  beforeExerciseIds: string[];
};

export const EMPTY_COACH_CARDS_STATE: CoachCardsSessionState = {
  phraseIds: [],
  before: 0,
  after: 0,
  beforeExerciseIds: [],
};

export type CoachCardTrackingType =
  | "weight_reps"
  | "bodyweight_reps"
  | "time"
  | "cardio"
  | "check";

export type CoachCardInput =
  | {
      moment: "before";
      exerciseId: string;
      trackingType: CoachCardTrackingType;
      // Series ya guardadas en TODA la sesión y en este ejercicio.
      setsInSession: number;
      setsInExercise: number;
    }
  | {
      moment: "after";
      trackingType: CoachCardTrackingType;
      assisted: boolean;
      reps: number | null;
      repsMin: number | null;
      repsMax: number | null;
    };

export type CoachCardPick = {
  situation: CoachCardSituation;
  phrase: CoachPhrase;
};

// Qué situación corresponde, sin mirar frases ni topes.
export function coachCardSituation(input: CoachCardInput): CoachCardSituation | null {
  if (input.moment === "before") {
    // Antes de la serie: solo en ejercicios con repeticiones (un cardio o un
    // "marcar hecho" no tienen "todas las que puedas").
    if (input.trackingType !== "weight_reps" && input.trackingType !== "bodyweight_reps") return null;
    if (input.setsInExercise > 0) return null;
    return input.setsInSession === 0 ? "first_set_workout" : "first_set_exercise";
  }
  // Después de guardar: solo peso + repeticiones (no peso corporal ni
  // asistidos, por ahora) y con el extremo del rango cargado.
  if (input.trackingType !== "weight_reps" || input.assisted) return null;
  if (input.reps == null) return null;
  if (input.repsMax != null && input.reps > input.repsMax) return "reps_above_max";
  if (input.repsMin != null && input.reps < input.repsMin) return "reps_below_min";
  return null;
}

function pickPhrase(
  phrases: CoachPhrase[],
  situation: CoachCardSituation,
  level: CoachPhraseLevel,
  shown: Set<string>,
  random: () => number
): CoachPhrase | null {
  const fresh = (lvl: CoachPhraseLevel) =>
    phrases.filter((p) => p.situation === situation && p.level === lvl && !shown.has(p.id));
  // Si el nivel no tiene frase (o ya salieron todas), la de "normal".
  let candidates = fresh(level);
  if (candidates.length === 0 && level !== "normal") candidates = fresh("normal");
  if (candidates.length === 0) return null;
  const index = Math.min(candidates.length - 1, Math.floor(random() * candidates.length));
  return candidates[index];
}

export function pickCoachCard(args: {
  input: CoachCardInput;
  level: CoachCardLevel;
  phrases: CoachPhrase[];
  state: CoachCardsSessionState;
  random?: () => number;
}): CoachCardPick | null {
  const { input, level, phrases, state } = args;
  const random = args.random ?? Math.random;
  if (level === "off") return null;

  const situation = coachCardSituation(input);
  if (!situation) return null;

  if (input.moment === "before" && state.beforeExerciseIds.includes(input.exerciseId)) return null;

  if (situation !== "first_set_workout") {
    const total = state.before + state.after;
    if (total >= COACH_CARDS_MAX_PER_SESSION) return null;
    if (input.moment === "before" && state.before >= COACH_CARDS_MAX_BEFORE) return null;
    if (input.moment === "after" && state.after >= COACH_CARDS_MAX_AFTER) return null;
  }

  const phrase = pickPhrase(phrases, situation, level, new Set(state.phraseIds), random);
  if (!phrase) return null;
  return { situation, phrase };
}

// Estado de la sesión después de mostrar una tarjeta.
export function recordCoachCardShown(
  state: CoachCardsSessionState,
  pick: CoachCardPick,
  input: CoachCardInput
): CoachCardsSessionState {
  return {
    phraseIds: [...state.phraseIds, pick.phrase.id],
    before: state.before + (input.moment === "before" ? 1 : 0),
    after: state.after + (input.moment === "after" ? 1 : 0),
    beforeExerciseIds:
      input.moment === "before" ? [...state.beforeExerciseIds, input.exerciseId] : state.beforeExerciseIds,
  };
}

export function isCoachCardLevel(value: unknown): value is CoachCardLevel {
  return typeof value === "string" && (COACH_CARD_LEVELS as string[]).includes(value);
}

const SITUATIONS: CoachCardSituation[] = [
  "first_set_workout",
  "first_set_exercise",
  "reps_above_max",
  "reps_below_min",
];

// Filas de coach_phrases → frases válidas (descarta lo que no reconoce). Un
// título vacío o ausente queda en null.
export function toCoachPhrases(
  rows: { id: string; situation: string; level: string; text: string; title?: string | null }[]
): CoachPhrase[] {
  return rows.flatMap((r) => {
    if (!(SITUATIONS as string[]).includes(r.situation)) return [];
    if (r.level !== "soft" && r.level !== "normal" && r.level !== "intense") return [];
    const text = r.text.trim();
    if (text === "") return [];
    const title = r.title?.trim().slice(0, COACH_PHRASE_TITLE_MAX) || null;
    return [{ id: r.id, situation: r.situation as CoachCardSituation, level: r.level, title, text }];
  });
}
