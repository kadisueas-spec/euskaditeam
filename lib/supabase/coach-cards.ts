import { createClient } from "@/lib/supabase/server";
import { getAuthUser } from "@/lib/supabase/auth-user";
import {
  isCoachCardLevel,
  toCoachPhrases,
  type CoachCardLevel,
  type CoachPhrase,
} from "@/lib/utils/coach-cards";

// Tarjetas del profe (dic-2026) — solo lectura.
//
// Ambas funciones devuelven null ante cualquier error (por ejemplo, si la
// migración 20261227_coach_cards.sql todavía no se corrió): la función se
// apaga sola en vez de romper Entrenar o la ficha del alumno.

export type CoachCardsConfig = {
  level: CoachCardLevel;
  phrases: CoachPhrase[];
};

// Alumno logueado: su nivel y las frases activas de su coach (RLS: solo las
// de su coach). Se lee en el servidor junto con la rutina, así queda en la
// página guardada y funciona sin conexión.
export async function getMyCoachCardsConfig(): Promise<CoachCardsConfig | null> {
  const authUser = await getAuthUser();
  if (!authUser) return null;
  const supabase = await createClient();

  const { data: client, error: clientError } = await supabase
    .from("clients")
    .select("coach_id, coach_card_level")
    .eq("user_id", authUser.id)
    .maybeSingle<{ coach_id: string | null; coach_card_level: string }>();
  if (clientError || !client?.coach_id) return null;

  const level = isCoachCardLevel(client.coach_card_level) ? client.coach_card_level : "normal";
  if (level === "off") return { level, phrases: [] };

  const { data: rows, error: phrasesError } = await supabase
    .from("coach_phrases")
    .select("id, situation, level, text")
    .eq("coach_id", client.coach_id)
    .eq("is_active", true)
    .returns<{ id: string; situation: string; level: string; text: string }[]>();
  if (phrasesError) return null;

  return { level, phrases: toCoachPhrases(rows ?? []) };
}

// Ficha del alumno (coach): nivel actual. null = no disponible (sin
// migración o sin permiso) → no se muestra el selector.
export async function getClientCoachCardLevel(clientId: string): Promise<CoachCardLevel | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("clients")
    .select("coach_card_level")
    .eq("id", clientId)
    .maybeSingle<{ coach_card_level: string }>();
  if (error || !data) return null;
  return isCoachCardLevel(data.coach_card_level) ? data.coach_card_level : "normal";
}
