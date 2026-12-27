"use client";

import { useState, useTransition } from "react";
import { NativeSelect } from "@/components/ui/native-select";
import {
  COACH_CARD_LEVELS,
  COACH_CARD_LEVEL_LABEL,
  type CoachCardLevel,
} from "@/lib/utils/coach-cards";
import { setCoachCardLevel } from "./actions";

// Tarjetas del profe (dic-2026): nivel de las frases que ve este alumno
// mientras entrena. Solo lo cambia el coach.
export function CoachCardLevelSelect({ clientId, initial }: { clientId: string; initial: CoachCardLevel }) {
  const [level, setLevel] = useState<CoachCardLevel>(initial);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="mt-2 flex flex-col gap-1 border-t border-[#1e1e1e] pt-3 text-[#f5f5f5]">
      <label htmlFor={`coach-card-level-${clientId}`} className="flex min-h-[44px] items-center justify-between gap-3">
        <span>Tarjetas del profe en Entrenar</span>
        <NativeSelect
          id={`coach-card-level-${clientId}`}
          value={level}
          disabled={pending}
          className="h-11 w-36"
          onChange={(e) => {
            const prev = level;
            const next = e.target.value as CoachCardLevel;
            setLevel(next);
            setError(null);
            start(async () => {
              const r = await setCoachCardLevel(clientId, next);
              if (r.error) {
                setLevel(prev);
                setError(r.error);
              }
            });
          }}
        >
          {COACH_CARD_LEVELS.map((l) => (
            <option key={l} value={l}>
              {COACH_CARD_LEVEL_LABEL[l]}
            </option>
          ))}
        </NativeSelect>
      </label>
      {error && <span role="alert" className="text-sm text-[#e8001c]">{error}</span>}
    </div>
  );
}
