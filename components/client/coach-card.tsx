"use client";

import type { CSSProperties } from "react";
import { COACH_CARD_ACCENTS } from "@/lib/constants/coach-card-style";
import type { CoachCardSituation } from "@/lib/utils/coach-cards";

// Tarjeta del profe (dic-2026). Ocupa el lugar del video del ejercicio (misma
// caja de 220 px), así no corre los campos de la serie ni tapa la barra de
// descanso. Queda hasta que el alumno toca "Ok profe"; después vuelve el
// video. Emoji y color de acento según la situación; entra con escala y el
// resplandor pulsa una vez (sin animación con prefers-reduced-motion). Sin
// título (frases viejas), muestra solo el texto como protagonista.
export function CoachCard({
  situation,
  title,
  text,
  onDismiss,
}: {
  situation: CoachCardSituation;
  title: string | null;
  text: string;
  onDismiss: () => void;
}) {
  const accent = COACH_CARD_ACCENTS[situation];
  const style = { "--coach-accent": accent.rgb } as CSSProperties;
  return (
    <div
      role="status"
      aria-live="polite"
      style={style}
      className="animate-coach-card-in relative flex h-[220px] w-full flex-col overflow-hidden rounded-3xl border border-[rgba(var(--coach-accent),0.55)] bg-[#0d0d0d] p-4 shadow-[0_0_32px_rgba(var(--coach-accent),0.25)]"
    >
      {/* Degradado suave del acento desde arriba */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(120%_80%_at_50%_0%,rgba(var(--coach-accent),0.28),transparent_70%)]"
      />
      <div className="relative flex min-h-0 flex-1 items-center gap-3">
        <span
          aria-hidden
          className="flex size-14 shrink-0 items-center justify-center rounded-full bg-[rgba(var(--coach-accent),0.16)] text-[32px] leading-none"
        >
          {accent.emoji}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1 text-left">
          {title ? (
            <>
              <p
                className="font-display line-clamp-2 text-[34px] leading-[0.95] tracking-wide uppercase"
                style={{ color: accent.title }}
              >
                {title}
              </p>
              <p className="line-clamp-2 text-[15px] leading-snug text-[#e6e6e6]">{text}</p>
            </>
          ) : (
            <p className="line-clamp-4 text-lg leading-snug font-semibold text-[#f5f5f5]">{text}</p>
          )}
        </div>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        style={{ backgroundColor: accent.button, color: accent.buttonText }}
        className="relative mt-3 min-h-[48px] w-full shrink-0 rounded-2xl text-base font-bold tracking-wide active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0d0d0d] focus-visible:outline-none"
      >
        Ok profe
      </button>
    </div>
  );
}
