// Qué demostración mostrar para un ejercicio (dic-2026). Prioridad: video
// propio (MP4 en el bucket "exercise-videos") → GIF de ExerciseDB → video de
// YouTube → nada. Si una fuente falla (sin conexión, archivo borrado), se
// pasa a la siguiente sin romper la pantalla.
//
// El video de YouTube no tiene "falla" propia: es un iframe y no avisa si no
// carga, así que es el último recurso.

export type DemoMedia = {
  videoFileUrl: string | null;
  gifUrl: string | null;
  videoId: string | null;
};

export type DemoFailures = {
  video: boolean;
  gif: boolean;
};

export type DemoSource = "video" | "gif" | "youtube" | null;

export function pickDemoSource(media: DemoMedia, failed: DemoFailures): DemoSource {
  if (media.videoFileUrl && !failed.video) return "video";
  if (media.gifUrl && !failed.gif) return "gif";
  if (media.videoId) return "youtube";
  return null;
}
