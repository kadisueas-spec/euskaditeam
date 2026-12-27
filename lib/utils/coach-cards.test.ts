import { test } from "node:test";
import assert from "node:assert/strict";
import {
  COACH_CARDS_MAX_AFTER,
  COACH_CARDS_MAX_BEFORE,
  COACH_CARDS_MAX_PER_SESSION,
  EMPTY_COACH_CARDS_STATE,
  coachCardSituation,
  pickCoachCard,
  recordCoachCardShown,
  toCoachPhrases,
  type CoachCardInput,
  type CoachPhrase,
} from "@/lib/utils/coach-cards";

const phrases: CoachPhrase[] = [
  { id: "w1", situation: "first_set_workout", level: "normal", title: "Reventá tus límites", text: "Primera de hoy" },
  { id: "e1", situation: "first_set_exercise", level: "normal", title: "Rompela", text: "Primera del ejercicio A" },
  { id: "e2", situation: "first_set_exercise", level: "normal", title: null, text: "Primera del ejercicio B" },
  { id: "e3", situation: "first_set_exercise", level: "intense", title: null, text: "Primera intensa" },
  { id: "a1", situation: "reps_above_max", level: "normal", title: "Subileee", text: "No te limites" },
  { id: "a2", situation: "reps_above_max", level: "normal", title: null, text: "Subile más" },
  { id: "a3", situation: "reps_above_max", level: "normal", title: null, text: "Subile todo" },
  { id: "a4", situation: "reps_above_max", level: "normal", title: null, text: "Subile otra" },
];

const before = (over: Partial<Extract<CoachCardInput, { moment: "before" }>> = {}): CoachCardInput => ({
  moment: "before",
  exerciseId: "ex1",
  trackingType: "weight_reps",
  setsInSession: 0,
  setsInExercise: 0,
  ...over,
});

const after = (over: Partial<Extract<CoachCardInput, { moment: "after" }>> = {}): CoachCardInput => ({
  moment: "after",
  trackingType: "weight_reps",
  assisted: false,
  reps: 12,
  repsMin: 8,
  repsMax: 10,
  ...over,
});

const first = () => 0;

test("situación: primera serie del entrenamiento gana sobre la del ejercicio", () => {
  assert.equal(coachCardSituation(before()), "first_set_workout");
  assert.equal(coachCardSituation(before({ setsInSession: 3 })), "first_set_exercise");
  assert.equal(coachCardSituation(before({ setsInSession: 3, setsInExercise: 1 })), null);
});

test("situación: antes solo en ejercicios con repeticiones", () => {
  assert.equal(coachCardSituation(before({ trackingType: "bodyweight_reps" })), "first_set_workout");
  assert.equal(coachCardSituation(before({ trackingType: "cardio" })), null);
  assert.equal(coachCardSituation(before({ trackingType: "time" })), null);
  assert.equal(coachCardSituation(before({ trackingType: "check" })), null);
});

test("situación: después compara contra el rango, solo peso + reps sin asistencia", () => {
  assert.equal(coachCardSituation(after({ reps: 11 })), "reps_above_max");
  assert.equal(coachCardSituation(after({ reps: 10 })), null);
  assert.equal(coachCardSituation(after({ reps: 8 })), null);
  assert.equal(coachCardSituation(after({ reps: 7 })), "reps_below_min");
  assert.equal(coachCardSituation(after({ reps: null })), null);
  assert.equal(coachCardSituation(after({ repsMax: null, reps: 30 })), null);
  assert.equal(coachCardSituation(after({ trackingType: "bodyweight_reps", reps: 20 })), null);
  assert.equal(coachCardSituation(after({ assisted: true, reps: 20 })), null);
});

test("pickCoachCard: apagado nunca muestra nada", () => {
  assert.equal(pickCoachCard({ input: before(), level: "off", phrases, state: EMPTY_COACH_CARDS_STATE }), null);
});

test("pickCoachCard: el nivel sin frase usa la de normal", () => {
  const soft = pickCoachCard({ input: before(), level: "soft", phrases, state: EMPTY_COACH_CARDS_STATE, random: first });
  assert.equal(soft?.phrase.id, "w1");
  const intense = pickCoachCard({
    input: before({ setsInSession: 2 }),
    level: "intense",
    phrases,
    state: EMPTY_COACH_CARDS_STATE,
    random: first,
  });
  assert.equal(intense?.phrase.id, "e3");
});

test("pickCoachCard: sin frase para la situación no sale nada", () => {
  assert.equal(
    pickCoachCard({ input: after({ reps: 5 }), level: "normal", phrases, state: EMPTY_COACH_CARDS_STATE }),
    null
  );
});

test("pickCoachCard: nunca repite una frase en la sesión", () => {
  let state = EMPTY_COACH_CARDS_STATE;
  const seen: string[] = [];
  for (const ex of ["ex1", "ex2"]) {
    const input = before({ exerciseId: ex, setsInSession: 1 });
    const pick = pickCoachCard({ input, level: "normal", phrases, state, random: first });
    assert.ok(pick);
    seen.push(pick.phrase.id);
    state = recordCoachCardShown(state, pick, input);
  }
  assert.deepEqual(seen, ["e1", "e2"]);
  // Ya salieron las dos frases de "primera del ejercicio": no hay más.
  const third = before({ exerciseId: "ex3", setsInSession: 2 });
  assert.equal(pickCoachCard({ input: third, level: "normal", phrases, state, random: first }), null);
});

test("pickCoachCard: una sola tarjeta de antes por ejercicio", () => {
  const input = before({ setsInSession: 1 });
  const pick = pickCoachCard({ input, level: "normal", phrases, state: EMPTY_COACH_CARDS_STATE, random: first });
  assert.ok(pick);
  const state = recordCoachCardShown(EMPTY_COACH_CARDS_STATE, pick, input);
  assert.equal(pickCoachCard({ input, level: "normal", phrases, state, random: first }), null);
});

test("pickCoachCard: respeta los topes de antes, después y total", () => {
  const fullBefore = { ...EMPTY_COACH_CARDS_STATE, before: COACH_CARDS_MAX_BEFORE };
  assert.equal(
    pickCoachCard({ input: before({ setsInSession: 1 }), level: "normal", phrases, state: fullBefore }),
    null
  );
  const fullAfter = { ...EMPTY_COACH_CARDS_STATE, after: COACH_CARDS_MAX_AFTER };
  assert.equal(pickCoachCard({ input: after(), level: "normal", phrases, state: fullAfter }), null);
  const fullTotal = {
    ...EMPTY_COACH_CARDS_STATE,
    before: COACH_CARDS_MAX_PER_SESSION - 1,
    after: 1,
  };
  assert.equal(pickCoachCard({ input: after(), level: "normal", phrases, state: fullTotal }), null);
});

test("pickCoachCard: la primera serie del entrenamiento sale aunque haya topes", () => {
  const full = { ...EMPTY_COACH_CARDS_STATE, before: COACH_CARDS_MAX_BEFORE, after: COACH_CARDS_MAX_AFTER };
  assert.equal(pickCoachCard({ input: before(), level: "normal", phrases, state: full })?.phrase.id, "w1");
});

test("recordCoachCardShown: cuenta por momento y guarda el ejercicio de antes", () => {
  const pickA = { situation: "reps_above_max" as const, phrase: phrases[4] };
  const s1 = recordCoachCardShown(EMPTY_COACH_CARDS_STATE, pickA, after());
  assert.deepEqual(s1, { phraseIds: ["a1"], before: 0, after: 1, beforeExerciseIds: [] });
  const pickB = { situation: "first_set_workout" as const, phrase: phrases[0] };
  const s2 = recordCoachCardShown(s1, pickB, before({ exerciseId: "ex9" }));
  assert.deepEqual(s2, { phraseIds: ["a1", "w1"], before: 1, after: 1, beforeExerciseIds: ["ex9"] });
});

test("toCoachPhrases: descarta situaciones, niveles o textos inválidos", () => {
  const out = toCoachPhrases([
    { id: "1", situation: "reps_above_max", level: "normal", text: "  Dale  " },
    { id: "2", situation: "otra", level: "normal", text: "x" },
    { id: "3", situation: "reps_above_max", level: "off", text: "x" },
    { id: "4", situation: "reps_above_max", level: "soft", text: "   " },
  ]);
  assert.deepEqual(out, [{ id: "1", situation: "reps_above_max", level: "normal", title: null, text: "Dale" }]);
});

test("toCoachPhrases: título recortado, vacío o ausente → null, tope de 60", () => {
  const base = { situation: "reps_above_max", level: "normal", text: "Ese peso no es nada" };
  const out = toCoachPhrases([
    { id: "1", ...base, title: "  Subileee  " },
    { id: "2", ...base, title: "   " },
    { id: "3", ...base, title: null },
    { id: "4", ...base },
    { id: "5", ...base, title: "x".repeat(80) },
  ]);
  assert.deepEqual(
    out.map((p) => p.title),
    ["Subileee", null, null, null, "x".repeat(60)]
  );
});

test("pickCoachCard: devuelve el título de la frase elegida", () => {
  const pick = pickCoachCard({ input: before(), level: "normal", phrases, state: EMPTY_COACH_CARDS_STATE, random: first });
  assert.equal(pick?.phrase.title, "Reventá tus límites");
  assert.equal(pick?.phrase.text, "Primera de hoy");
});

test("pickCoachCard: elige al azar entre las frases activas no mostradas", () => {
  const input = after();
  const ids = [0, 0.3, 0.6, 0.99].map(
    (r) => pickCoachCard({ input, level: "normal", phrases, state: EMPTY_COACH_CARDS_STATE, random: () => r })?.phrase.id
  );
  assert.deepEqual(ids, ["a1", "a2", "a3", "a4"]);
  const state = { ...EMPTY_COACH_CARDS_STATE, phraseIds: ["a1", "a3"] };
  const left = [0, 0.99].map(
    (r) => pickCoachCard({ input, level: "normal", phrases, state, random: () => r })?.phrase.id
  );
  assert.deepEqual(left, ["a2", "a4"]);
});
