import type { CoachCardSituation } from "@/lib/utils/coach-cards";

// Tarjetas del profe (dic-2026): emoji y color de acento por situación.
// rgb: para degradado, borde y resplandor (con transparencia); title: color
// del título sobre el fondo oscuro; button/buttonText: botón "Ok profe"
// lleno, con el texto elegido para que se lea bien sobre cada color (blanco
// sobre el rojo de marca, casi negro sobre verde y azul).
export type CoachCardAccent = {
  emoji: string;
  rgb: string;
  title: string;
  button: string;
  buttonText: string;
};

const RED: Omit<CoachCardAccent, "emoji"> = {
  rgb: "232, 0, 28",
  title: "#ff2d45",
  button: "#e8001c",
  buttonText: "#ffffff",
};

export const COACH_CARD_ACCENTS: Record<CoachCardSituation, CoachCardAccent> = {
  first_set_workout: { emoji: "🔥", ...RED },
  first_set_exercise: { emoji: "⚡", ...RED },
  reps_above_max: {
    emoji: "🚀",
    rgb: "34, 197, 94",
    title: "#4ade80",
    button: "#22c55e",
    buttonText: "#080808",
  },
  reps_below_min: {
    emoji: "💪",
    rgb: "59, 130, 246",
    title: "#60a5fa",
    button: "#3b82f6",
    buttonText: "#080808",
  },
};
