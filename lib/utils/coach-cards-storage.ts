// Tarjetas del profe (dic-2026): qué tarjetas ya salieron en la sesión, en
// localStorage por workoutLogId (igual que el temporizador de descanso).
// Así recargar o cerrar la app no repite frases ni reinicia los topes.
import { EMPTY_COACH_CARDS_STATE, type CoachCardsSessionState } from "@/lib/utils/coach-cards";

function storageKey(workoutLogId: string): string {
  return `coach-cards:${workoutLogId}`;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((v) => typeof v === "string");
}

export function readCoachCardsState(workoutLogId: string): CoachCardsSessionState {
  try {
    const raw = localStorage.getItem(storageKey(workoutLogId));
    if (!raw) return EMPTY_COACH_CARDS_STATE;
    const v = JSON.parse(raw) as Partial<CoachCardsSessionState>;
    return {
      phraseIds: isStringArray(v.phraseIds) ? v.phraseIds : [],
      before: typeof v.before === "number" ? v.before : 0,
      after: typeof v.after === "number" ? v.after : 0,
      beforeExerciseIds: isStringArray(v.beforeExerciseIds) ? v.beforeExerciseIds : [],
    };
  } catch {
    return EMPTY_COACH_CARDS_STATE;
  }
}

export function writeCoachCardsState(workoutLogId: string, state: CoachCardsSessionState): void {
  try {
    localStorage.setItem(storageKey(workoutLogId), JSON.stringify(state));
  } catch {
    // Modo privado o cuota llena: sigue funcionando en memoria.
  }
}
