"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { MouseEvent } from "react";
import { VideoPlayBadge } from "@/components/client/video-play-badge";
import { videoWantsToPlay } from "@/lib/utils/exercise-demo";

// Video propio del ejercicio (dic-2026): MP4 720p sin audio del bucket
// público "exercise-videos". Compartido por Entrenar y Mi Rutina (vía
// ExerciseDemo). Misma caja que el GIF (220 px de alto, ancho completo, sin
// recortar).
//
// - Arranca solo, en bucle y silenciado. Mientras se reproduce no hay ningún
//   botón a la vista; tocar el video lo pausa y aparece el play centrado;
//   tocarlo de nuevo lo reanuda. Toda el área es un <button> (Enter/espacio
//   funcionan solos) con aria-label "Pausar video" / "Reproducir video".
// - Una pausa del alumno se respeta siempre: salir y volver a entrar en
//   pantalla no lo reanuda.
// - Carga diferida: el <video> recién se monta cuando la caja entra en
//   pantalla y se pausa al salir (sin pisar la pausa del alumno).
// - prefers-reduced-motion: arranca pausado, con el play visible.
// - Si el navegador bloquea el autoplay (iOS en modo ahorro de energía),
//   queda pausado con el play visible; el toque lo arranca.
// - preload="metadata". Sin el truco "#t=0.001" a propósito: algún WebKit lo
//   manda como parte del nombre del archivo (404) y cae al GIF. Contra: con
//   movimiento reducido la caja puede verse negra, con el play, hasta tocarla.
// - Sin conexión o si el archivo falla → onFail, y ExerciseDemo cae al GIF.
//   El service worker no cachea estos videos (worker/index.js, NetworkOnly).

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeReducedMotion(onChange: () => void) {
  const mql = window.matchMedia(REDUCED_MOTION_QUERY);
  mql.addEventListener("change", onChange);
  return () => mql.removeEventListener("change", onChange);
}

function usePrefersReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCED_MOTION_QUERY).matches,
    // En el servidor no se sabe: se asume movimiento reducido para no
    // renderizar un autoplay que después haya que cortar.
    () => true
  );
}

export function ExerciseVideoFile({
  src,
  exerciseName,
  onFail,
}: {
  src: string;
  exerciseName: string;
  onFail: () => void;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [activated, setActivated] = useState(false);
  const [inView, setInView] = useState(false);
  // null = el alumno todavía no tocó el video (manda la preferencia del
  // sistema); true/false = lo pausó / lo reanudó a mano.
  const [userPaused, setUserPaused] = useState<boolean | null>(null);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const reducedMotion = usePrefersReducedMotion();
  const onFailRef = useRef(onFail);

  useEffect(() => {
    onFailRef.current = onFail;
  }, [onFail]);

  const wantsToPlay = videoWantsToPlay({ userPaused, reducedMotion, autoplayBlocked });

  // Visibilidad: activa el video la primera vez que se ve y avisa si está en
  // pantalla. Sin conexión al activarse, cae al GIF sin intentar la descarga.
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        const visible = entry.isIntersecting;
        setInView(visible);
        if (!visible) return;
        if (typeof navigator !== "undefined" && navigator.onLine === false) {
          onFailRef.current();
          return;
        }
        setActivated(true);
      },
      { threshold: 0.25 }
    );
    observer.observe(box);
    return () => observer.disconnect();
  }, []);

  // Reproducir / pausar según visibilidad e intención. muted se fuerza como
  // propiedad: React no siempre escribe el atributo, y sin él iOS no permite
  // el autoplay.
  useEffect(() => {
    const video = videoRef.current;
    if (!activated || !video) return;
    video.muted = true;
    video.defaultMuted = true;
    if (!inView || !wantsToPlay) {
      video.pause();
      return;
    }
    video.play().catch((error: unknown) => {
      // NotAllowedError = el navegador bloqueó el autoplay. AbortError = se
      // pausó antes de arrancar (salió de pantalla): no es una falla.
      if (error instanceof DOMException && error.name === "NotAllowedError") {
        setAutoplayBlocked(true);
      }
    });
  }, [activated, inView, wantsToPlay]);

  function handleToggle(event: MouseEvent<HTMLButtonElement>) {
    // El toque es solo del video: no abre/cierra tarjetas ni navega.
    event.preventDefault();
    event.stopPropagation();
    const video = videoRef.current;
    if (wantsToPlay) {
      setUserPaused(true);
      video?.pause();
      return;
    }
    setUserPaused(false);
    setAutoplayBlocked(false);
    // play() dentro del mismo toque: iOS lo exige si había bloqueado el
    // autoplay.
    video?.play().catch(() => {});
  }

  return (
    <div
      ref={boxRef}
      className="relative flex h-[220px] w-full items-center justify-center overflow-hidden rounded-lg bg-black"
    >
      {activated && (
        <>
          <video
            ref={videoRef}
            src={src}
            preload="metadata"
            muted
            loop
            playsInline
            disablePictureInPicture
            aria-label={`Demostración: ${exerciseName}`}
            className="pointer-events-none h-full w-full object-contain"
            onError={() => onFailRef.current()}
          />
          {/* touch-manipulation: deja pasar el desplazamiento de la página
              (un arrastre no es un toque, no pausa) y saca la demora del
              doble toque. */}
          <button
            type="button"
            onClick={handleToggle}
            aria-label={wantsToPlay ? "Pausar video" : "Reproducir video"}
            className="absolute inset-0 flex touch-manipulation items-center justify-center rounded-lg outline-none select-none [-webkit-tap-highlight-color:transparent] focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-inset"
          >
            {!wantsToPlay && <VideoPlayBadge />}
          </button>
        </>
      )}
    </div>
  );
}
