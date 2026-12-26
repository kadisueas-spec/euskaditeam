"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";

// Video propio del ejercicio (dic-2026): MP4 720p sin audio del bucket
// público "exercise-videos". Se comporta como un GIF — automático, en bucle,
// silenciado — dentro de la misma caja que el GIF (220 px de alto, ancho
// completo, sin recortar).
//
// - Carga diferida: el <video> recién se monta cuando la caja entra en
//   pantalla (Mi Rutina lista muchos ejercicios; no se baja ninguno que el
//   alumno no vea). Fuera de pantalla se pausa.
// - preload="metadata" + "#t=0.001": Safari iOS no muestra ningún cuadro con
//   preload metadata si no se le pide un instante; así se ve el primer cuadro
//   aunque no arranque solo.
// - prefers-reduced-motion: no arranca solo; se muestran los controles para
//   reproducirlo a mano.
// - Si el navegador bloquea el autoplay (iOS en modo ahorro de energía), se
//   muestran los controles en vez de dejar una caja quieta sin explicación.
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
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const reducedMotion = usePrefersReducedMotion();
  const onFailRef = useRef(onFail);

  useEffect(() => {
    onFailRef.current = onFail;
  }, [onFail]);

  // Visibilidad: activa el video la primera vez que se ve y lo pausa/reanuda
  // según esté en pantalla. Sin conexión al momento de activarse, cae al GIF
  // directamente sin intentar la descarga.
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

  const showControls = reducedMotion || autoplayBlocked;

  // Reproducir / pausar. muted se fuerza como propiedad: React no siempre
  // escribe el atributo, y sin él iOS no permite el autoplay.
  useEffect(() => {
    const video = videoRef.current;
    if (!activated || !video) return;
    video.muted = true;
    video.defaultMuted = true;
    if (reducedMotion || !inView) {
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
  }, [activated, inView, reducedMotion]);

  return (
    <div
      ref={boxRef}
      className="flex h-[220px] w-full items-center justify-center overflow-hidden rounded-lg bg-black"
    >
      {activated && (
        <video
          ref={videoRef}
          src={`${src}#t=0.001`}
          preload="metadata"
          muted
          loop
          playsInline
          disablePictureInPicture
          controls={showControls}
          controlsList="nodownload noremoteplayback"
          aria-label={`Demostración: ${exerciseName}`}
          className="h-full w-full object-contain"
          onError={() => onFailRef.current()}
        />
      )}
    </div>
  );
}
