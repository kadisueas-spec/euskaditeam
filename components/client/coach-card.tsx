"use client";

// Tarjeta del profe (dic-2026). Ocupa el lugar del video del ejercicio (misma
// caja de 220 px), así no corre los campos de la serie ni tapa la barra de
// descanso. Queda hasta que el alumno toca "Ok profe"; después vuelve el
// video. Misma estética que la tarjeta de récord (borde y glow rojos).
export function CoachCard({ text, onDismiss }: { text: string; onDismiss: () => void }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="animate-fade-in-up flex h-[220px] w-full flex-col items-center justify-center gap-3 overflow-hidden rounded-lg border border-[#e8001c]/50 bg-[#0d0d0d] px-5 text-center shadow-[0_0_32px_rgba(232,0,28,0.2)]"
    >
      <p className="font-display text-xl tracking-wide text-[#e8001c] uppercase">Tu profe</p>
      <p className="line-clamp-4 text-lg leading-snug font-semibold text-[#f5f5f5]">{text}</p>
      <button
        type="button"
        onClick={onDismiss}
        className="min-h-[44px] rounded-full bg-[#e8001c] px-8 text-base font-bold text-white active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-[#0d0d0d] focus-visible:outline-none"
      >
        Ok profe
      </button>
    </div>
  );
}
