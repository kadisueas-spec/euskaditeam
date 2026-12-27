// Ícono de play sobre un video pausado (dic-2026). Misma forma que el botón
// de play del reproductor de YouTube que ya se ve en los ejercicios con video
// de YouTube (rectángulo redondeado con triángulo blanco) — ese botón lo
// dibuja YouTube dentro de su iframe, no es un componente nuestro, así que se
// replica la forma con el rojo de la marca. Puramente visual: el elemento
// tocable es el botón que lo contiene.
export function VideoPlayBadge({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 68 48"
      aria-hidden="true"
      focusable="false"
      className={`h-12 w-[68px] drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)] ${className}`}
    >
      <rect x="0" y="0" width="68" height="48" rx="12" fill="#e8001c" />
      <path d="M27 14.5v19l16.5-9.5z" fill="#ffffff" />
    </svg>
  );
}
