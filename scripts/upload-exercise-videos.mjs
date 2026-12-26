// Sube los videos propios de los ejercicios al bucket "exercise-videos" y
// completa exercises.video_file_url (dic-2026). Se corre a mano desde la PC
// del coach — no es parte de la app ni del build.
//
// Requisito: haber corrido supabase/migrations/20261226_exercise_video_file.sql
// (columna video_file_url + bucket exercise-videos).
//
// El mapeo archivo → ejercicio(s) vive en scripts/exercise-videos-map.json,
// agrupado por tanda. Para una tanda nueva se agrega otra entrada ahí, con su
// carpeta, y se corre con --tanda <nombre>.
//
// Qué hace:
//   1. Valida TODOS los archivos de la tanda antes de tocar nada: que existan,
//      que sean MP4 reales (firma "ftyp" en el byte 4) y que no pasen de 5 MB.
//      Si falta o falla uno, frena sin subir nada.
//   2. Con credenciales: verifica que el bucket y cada ID de ejercicio existan.
//   3. Solo con --subir: sube cada video a exercise-videos/<exercise_id>.mp4
//      (upsert) y escribe SOLO exercises.video_file_url, con ?v=<huella del
//      archivo> para que un reemplazo no quede en caché. Si el ejercicio ya
//      tiene ese mismo video, lo saltea: se puede repetir sin duplicar nada.
//
// Por defecto es un ensayo (dry-run): muestra qué archivo va a qué ejercicio
// y no sube ni modifica nada.
//
// Uso (PowerShell, desde C:\Users\Luis\Desktop\fitcoach):
//   node scripts/upload-exercise-videos.mjs --tanda tanda-1           # ensayo
//   node scripts/upload-exercise-videos.mjs --tanda tanda-1 --subir   # de verdad
//
// Credenciales por variables de entorno (SUPABASE_URL y
// SUPABASE_SERVICE_ROLE_KEY): nunca se escriben en este archivo, en el mapeo
// ni se commitean. El script no imprime la clave.

import { createHash } from "node:crypto";
import { readFile, stat, open } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "@supabase/supabase-js";

const BUCKET = "exercise-videos";
const MAX_BYTES = 5 * 1024 * 1024;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Nombre de archivo de origen: solo minúsculas, números, guiones y guion bajo.
const FILE_RE = /^[a-z0-9_-]+\.mp4$/;

const here = path.dirname(fileURLToPath(import.meta.url));
const MAP_PATH = path.join(here, "exercise-videos-map.json");

function fail(message) {
  console.error(`\n✖ ${message}`);
  process.exit(1);
}

function parseArgs(argv) {
  const args = { tanda: null, subir: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--subir") args.subir = true;
    else if (a === "--tanda") args.tanda = argv[++i] ?? null;
    else fail(`Argumento desconocido: ${a}`);
  }
  return args;
}

function formatMb(bytes) {
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

async function loadTanda(name) {
  let map;
  try {
    map = JSON.parse(await readFile(MAP_PATH, "utf8"));
  } catch (error) {
    fail(`No se pudo leer ${MAP_PATH}: ${error.message}`);
  }
  if (!name) {
    fail(`Falta --tanda. Tandas en el mapeo: ${Object.keys(map).join(", ")}`);
  }
  const tanda = map[name];
  if (!tanda) {
    fail(`No existe la tanda "${name}". Tandas en el mapeo: ${Object.keys(map).join(", ")}`);
  }
  if (typeof tanda.carpeta !== "string" || !Array.isArray(tanda.videos) || tanda.videos.length === 0) {
    fail(`La tanda "${name}" tiene que tener "carpeta" y al menos un video.`);
  }

  const problems = [];
  const seenIds = new Set();
  for (const v of tanda.videos) {
    if (typeof v.archivo !== "string" || !FILE_RE.test(v.archivo)) {
      problems.push(`Nombre de archivo no válido: ${JSON.stringify(v.archivo)}`);
    }
    if (!Array.isArray(v.ejercicios) || v.ejercicios.length === 0) {
      problems.push(`${v.archivo}: no tiene ejercicios asignados.`);
      continue;
    }
    for (const id of v.ejercicios) {
      if (typeof id !== "string" || !UUID_RE.test(id)) {
        problems.push(`${v.archivo}: ID de ejercicio no válido: ${JSON.stringify(id)}`);
      } else if (seenIds.has(id.toLowerCase())) {
        problems.push(`${v.archivo}: el ejercicio ${id} aparece en más de un video de la tanda.`);
      } else {
        seenIds.add(id.toLowerCase());
      }
    }
  }
  if (problems.length > 0) {
    fail(`El mapeo tiene problemas, no se hizo nada:\n  - ${problems.join("\n  - ")}`);
  }
  return tanda;
}

// Lee los primeros 12 bytes: un MP4 tiene "ftyp" en los bytes 4 a 7.
async function hasFtypSignature(filePath) {
  const handle = await open(filePath, "r");
  try {
    const buffer = Buffer.alloc(12);
    const { bytesRead } = await handle.read(buffer, 0, 12, 0);
    return bytesRead >= 8 && buffer.toString("latin1", 4, 8) === "ftyp";
  } finally {
    await handle.close();
  }
}

async function validateFiles(tanda) {
  const problems = [];
  const files = [];
  for (const v of tanda.videos) {
    const filePath = path.join(tanda.carpeta, v.archivo);
    let info;
    try {
      info = await stat(filePath);
    } catch {
      problems.push(`No existe: ${filePath}`);
      continue;
    }
    if (!info.isFile()) {
      problems.push(`No es un archivo: ${filePath}`);
      continue;
    }
    if (info.size === 0) {
      problems.push(`Está vacío: ${v.archivo}`);
      continue;
    }
    if (info.size > MAX_BYTES) {
      problems.push(`Pesa ${formatMb(info.size)} (máximo ${formatMb(MAX_BYTES)}): ${v.archivo}`);
      continue;
    }
    if (!(await hasFtypSignature(filePath))) {
      problems.push(`No es un MP4 real (sin firma ftyp): ${v.archivo}`);
      continue;
    }
    const bytes = await readFile(filePath);
    const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 12);
    files.push({ ...v, filePath, size: info.size, bytes, hash });
  }
  if (problems.length > 0) {
    fail(`Hay archivos con problemas, no se subió nada:\n  - ${problems.join("\n  - ")}`);
  }
  return files;
}

function readCredentials({ required }) {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key) {
    if (required) {
      fail("Faltan SUPABASE_URL y/o SUPABASE_SERVICE_ROLE_KEY en las variables de entorno.");
    }
    return null;
  }
  let parsed;
  try {
    parsed = new URL(url);
  } catch {
    fail("SUPABASE_URL no es una URL válida.");
  }
  if (parsed.protocol !== "https:" || !parsed.hostname.endsWith(".supabase.co")) {
    fail("SUPABASE_URL tiene que ser https://<proyecto>.supabase.co");
  }
  return { url: parsed.origin, key };
}

async function checkRemote(supabase, files) {
  const { data: bucket, error: bucketError } = await supabase.storage.getBucket(BUCKET);
  if (bucketError || !bucket) {
    fail(`No se encontró el bucket "${BUCKET}". ¿Corriste la migración 20261226_exercise_video_file.sql?`);
  }

  const ids = files.flatMap((f) => f.ejercicios);
  const { data, error } = await supabase
    .from("exercises")
    .select("id, name, video_file_url")
    .in("id", ids);
  if (error) {
    fail(`No se pudieron leer los ejercicios (${error.message}). ¿Existe la columna video_file_url?`);
  }
  const byId = new Map(data.map((row) => [row.id.toLowerCase(), row]));
  const missing = ids.filter((id) => !byId.has(id.toLowerCase()));
  if (missing.length > 0) {
    fail(`Estos IDs no existen en exercises, no se subió nada:\n  - ${missing.join("\n  - ")}`);
  }
  return byId;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  console.log(
    args.subir
      ? "=== SUBIDA REAL: se suben los videos y se actualiza exercises.video_file_url ===\n"
      : "=== ENSAYO (dry-run): no se sube ni se modifica nada. Para subir: --subir ===\n"
  );

  const tanda = await loadTanda(args.tanda);
  const files = await validateFiles(tanda);

  const creds = readCredentials({ required: args.subir });
  const supabase = creds
    ? createClient(creds.url, creds.key, { auth: { persistSession: false, autoRefreshToken: false } })
    : null;
  const exercises = supabase ? await checkRemote(supabase, files) : null;

  if (creds) console.log(`Proyecto: ${creds.url}\n`);
  else console.log("Sin credenciales: no se verificaron el bucket ni los IDs en la base.\n");

  for (const f of files) {
    console.log(`${f.archivo}  (${formatMb(f.size)}, huella ${f.hash})`);
    for (const id of f.ejercicios) {
      const name = exercises?.get(id.toLowerCase())?.name;
      console.log(`  → ${BUCKET}/${id}.mp4${name ? `  ·  ${name}` : ""}`);
    }
  }
  const total = files.reduce((n, f) => n + f.ejercicios.length, 0);
  console.log(`\n${files.length} archivos válidos → ${total} ejercicios.`);

  if (!args.subir) {
    console.log("\nEnsayo terminado. Nada se subió ni se modificó.");
    return;
  }

  let uploaded = 0;
  let skipped = 0;
  for (const f of files) {
    for (const id of f.ejercicios) {
      const objectPath = `${id.toLowerCase()}.mp4`;
      const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(objectPath);
      const videoUrl = `${pub.publicUrl}?v=${f.hash}`;

      if (exercises.get(id.toLowerCase())?.video_file_url === videoUrl) {
        console.log(`= ${objectPath}: ya tenía este mismo video, se saltea.`);
        skipped++;
        continue;
      }

      const { error: uploadError } = await supabase.storage
        .from(BUCKET)
        .upload(objectPath, f.bytes, { contentType: "video/mp4", upsert: true, cacheControl: "31536000" });
      if (uploadError) {
        fail(`Falló la subida de ${objectPath} (${uploadError.message}). Subidos hasta acá: ${uploaded}.`);
      }

      const { data: updated, error: updateError } = await supabase
        .from("exercises")
        .update({ video_file_url: videoUrl })
        .eq("id", id)
        .select("id");
      if (updateError || !updated || updated.length !== 1) {
        fail(
          `El video ${objectPath} se subió pero no se pudo actualizar el ejercicio ${id}` +
            `${updateError ? ` (${updateError.message})` : ""}. Volvé a correr el script.`
        );
      }
      console.log(`✓ ${objectPath}`);
      uploaded++;
    }
  }
  console.log(`\nListo: ${uploaded} subidos, ${skipped} ya estaban.`);
}

main().catch((error) => fail(error?.message ?? String(error)));
