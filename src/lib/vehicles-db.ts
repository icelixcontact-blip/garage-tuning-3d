import { FLEET, FleetVehicle, PaintKey, PAINT_SWATCHES } from "./fleet";
import { isSupabaseConfigured, supabase } from "./supabase";

export type VehicleStatus = "available" | "rented" | "maintenance";

export interface VehicleRow {
  id: string;
  agency_id: string;
  name: string;
  brand: string;
  model_3d_key: string | null;
  default_color: string;
  photo_url: string | null;
  license_plate: string;
  daily_price: number;
  deposit_amount: number;
  included_km_per_day: number;
  extra_km_price: number;
  status: VehicleStatus;
  show_in_showroom: boolean;
  created_at?: string;
}

export type VehicleInput = Omit<VehicleRow, "id" | "agency_id" | "created_at">;

export const STATUS_LABELS: Record<VehicleStatus, string> = {
  available: "Disponible",
  rented: "Louée",
  maintenance: "Entretien",
};

const NUM_FIELDS = [
  "daily_price",
  "deposit_amount",
  "included_km_per_day",
  "extra_km_price",
] as const;

function normalize(row: VehicleRow): VehicleRow {
  const copy = { ...row };
  for (const f of NUM_FIELDS) copy[f] = Number(copy[f]) || 0;
  return copy;
}

export async function fetchAgencyVehicles(
  agencyId: string
): Promise<{ data: VehicleRow[]; error: string | null }> {
  const { data, error } = await supabase
    .from("vehicles")
    .select("*")
    .eq("agency_id", agencyId)
    .order("created_at", { ascending: true });
  if (error) return { data: [], error: error.message };
  return { data: (data as VehicleRow[]).map(normalize), error: null };
}

export async function createVehicle(
  agencyId: string,
  input: VehicleInput
): Promise<{ data: VehicleRow | null; error: string | null }> {
  const { data, error } = await supabase
    .from("vehicles")
    .insert({ ...input, agency_id: agencyId })
    .select("*")
    .single();
  if (error) return { data: null, error: error.message };
  return { data: normalize(data as VehicleRow), error: null };
}

export async function updateVehicle(
  agencyId: string,
  id: string,
  patch: Partial<VehicleInput>
): Promise<string | null> {
  const { error } = await supabase
    .from("vehicles")
    .update(patch)
    .eq("id", id)
    .eq("agency_id", agencyId);
  return error ? error.message : null;
}

export async function deleteVehicle(
  agencyId: string,
  id: string
): Promise<string | null> {
  const { error } = await supabase
    .from("vehicles")
    .delete()
    .eq("id", id)
    .eq("agency_id", agencyId);
  return error ? error.message : null;
}

/**
 * Showroom public : véhicules 3D visibles de l'agence (table `vehicles`).
 * Retourne `null` si la table est vide / inaccessible => fallback sur l'ancienne flotte.
 */
export async function fetchShowroomFleet(
  agencyId: string
): Promise<FleetVehicle[] | null> {
  if (!isSupabaseConfigured) return null;
  try {
    const { data, error } = await supabase
      .from("vehicles")
      .select(
        "id,name,brand,model_3d_key,default_color,daily_price,show_in_showroom,created_at"
      )
      .eq("agency_id", agencyId)
      .eq("show_in_showroom", true)
      .order("created_at", { ascending: true });
    if (error || !Array.isArray(data) || data.length === 0) return null;

    const out: FleetVehicle[] = [];
    for (const row of data as Pick<
      VehicleRow,
      "id" | "name" | "brand" | "model_3d_key" | "default_color" | "daily_price"
    >[]) {
      const base = FLEET.find((c) => c.id === row.model_3d_key);
      if (!base) continue; // véhicule photo : non affichable dans la scène 3D
      const price = Number(row.daily_price) || base.basePrice;
      const paint = PAINT_SWATCHES.some((s) => s.id === row.default_color)
        ? (row.default_color as PaintKey)
        : base.defaultPaint;
      out.push({
        ...base,
        id: base.id,
        brand: row.brand || base.brand,
        name: row.name || base.name,
        basePrice: price,
        defaultPaint: paint,
        colors: base.colors.includes(paint) ? base.colors : [paint, ...base.colors],
        baseRates: [
          price,
          Math.round((price * 1.88) / 10) * 10,
          Math.round((price * 2.84) / 10) * 10,
        ],
      });
    }
    return out.length > 0 ? out : null;
  } catch {
    return null;
  }
}

/** Réduit une photo en JPEG léger (data URL) sans bucket de stockage. */
export function compressImageToDataUrl(
  file: File,
  maxSize = 720,
  quality = 0.78
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Lecture impossible"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Image invalide"));
      img.onload = () => {
        const ratio = Math.min(1, maxSize / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * ratio);
        canvas.height = Math.round(img.height * ratio);
        const ctx = canvas.getContext("2d");
        if (!ctx) return reject(new Error("Canvas indisponible"));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}
