"use client";

import { useState } from "react";
import { ExerciseVideo } from "@/components/client/exercise-video";
import { ExerciseVideoFile } from "@/components/client/exercise-video-file";
import { pickDemoSource } from "@/lib/utils/exercise-demo";

// Demostración del ejercicio en Entrenar y Mi Rutina.
// Prioridad (dic-2026): video propio (video_file_url, bucket
// "exercise-videos") → GIF animado de ExerciseDB (gif_url, bucket
// "exercise-gifs") → video de YouTube → nada (lib/utils/exercise-demo.ts).
// A diferencia de ExerciseVideo solo, acá no se muestra el placeholder
// "Video demostrativo próximamente": en medio del entrenamiento ocupa lugar
// sin aportar.
//
// El GIF es una silueta negra: va sobre fondo claro (#F5F5F5) para que se
// lea contra el fondo oscuro de la app. Si el video o el GIF no cargan (sin
// conexión, archivo borrado), cae a la fuente siguiente.
export function ExerciseDemo({
  videoFileUrl,
  gifUrl,
  videoId,
  exerciseName,
}: {
  videoFileUrl: string | null;
  gifUrl: string | null;
  videoId: string | null;
  exerciseName: string;
}) {
  const [videoFailed, setVideoFailed] = useState(false);
  const [gifFailed, setGifFailed] = useState(false);

  const source = pickDemoSource(
    { videoFileUrl, gifUrl, videoId },
    { video: videoFailed, gif: gifFailed }
  );

  if (source === "video" && videoFileUrl) {
    return (
      <ExerciseVideoFile
        src={videoFileUrl}
        exerciseName={exerciseName}
        onFail={() => setVideoFailed(true)}
      />
    );
  }

  if (source === "gif" && gifUrl) {
    return (
      <div className="flex h-[220px] w-full items-center justify-center overflow-hidden rounded-lg bg-[#F5F5F5]">
        {/* <img> y no next/image: es un GIF animado ya optimizado, servido
            desde Supabase Storage — next/image no lo reprocesa y exigiría
            configurar remotePatterns para ese dominio. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={gifUrl}
          alt={`Demostración: ${exerciseName}`}
          className="h-full w-auto max-w-full object-contain"
          decoding="async"
          onError={() => setGifFailed(true)}
        />
      </div>
    );
  }

  if (source === "youtube") return <ExerciseVideo videoId={videoId} />;

  return null;
}
