import { createClient, SupabaseClient } from "@supabase/supabase-js";

const cleanEnv = (value: string | undefined): string =>
  (value ?? "").trim().replace(/^["']|["']$/g, "").trim();

const RAW_URL = cleanEnv(process.env.NEXT_PUBLIC_SUPABASE_URL).replace(/\/+$/, "");
const RAW_KEY = cleanEnv(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);

const SUPABASE_URL = RAW_URL || "https://placeholder-project.supabase.co";
const SUPABASE_ANON_KEY = RAW_KEY || "placeholder-anon-key";

export const SUPABASE_HOST: string = (() => {
  try {
    return new URL(SUPABASE_URL).host;
  } catch {
    return "URL invalide";
  }
})();
export const isSupabaseConfigured = Boolean(
  RAW_URL &&
    RAW_KEY &&
    !RAW_URL.includes("placeholder-project") &&
    !RAW_URL.includes("your-project")
);

const globalForSupabase = globalThis as unknown as {
  __fleetstudioSupabase?: SupabaseClient;
};

function createBrowserSupabaseClient(): SupabaseClient {
  return createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      ...(typeof window !== "undefined"
        ? { storage: window.localStorage }
        : {}),
    },
  });
}

export const supabase: SupabaseClient =
  typeof window !== "undefined"
    ? (globalForSupabase.__fleetstudioSupabase ??= createBrowserSupabaseClient())
    : createBrowserSupabaseClient();

export type BookingStatus = "requested" | "reserved" | "unavailable";

export interface AgencyFleetItem {
  id: string;
  enabled: boolean;
  pricePerDay: number;
}

export interface OnboardingDraft {
  agencyName: string;
  dialCode: string;
  whatsappNumber: string;
  logoDataUrl: string | null;
  fleet: AgencyFleetItem[];
  updatedAt: string;
}

export interface AgencyRecord {
  id: string;
  user_id: string;
  name: string;
  slug: string;
  whatsapp_phone: string;
  logo_url: string | null;
  fleet: AgencyFleetItem[];
  is_unlocked: boolean;
  stripe_session_id?: string | null;
  subscription_status?: "inactive" | "active" | "trialing" | "past_due" | "canceled";
  subscription_plan?: "starter" | "max" | null;
  stripe_customer_id?: string | null;
  stripe_subscription_id?: string | null;
  created_at?: string;
}

export interface BookingRecord {
  id: string;
  agency_id: string;
  car_id: string;
  car_name: string;
  start_time: string;
  end_time: string;
  status: BookingStatus;
  client_name?: string | null;
  client_phone?: string | null;
  paint?: string | null;
  total_price?: number | null;
  notes?: string | null;
  created_at?: string;
}

export const ONBOARDING_STORAGE_KEY = "fleetstudio_onboarding_draft";
export const LOCAL_AGENCY_STORAGE_KEY = "fleetstudio_active_agency";
export const LOCAL_BOOKINGS_STORAGE_KEY = "fleetstudio_local_bookings";
export const OAUTH_NEXT_STORAGE_KEY = "fleetstudio_oauth_next";

export const DEFAULT_ONBOARDING_FLEET: AgencyFleetItem[] = [
  { id: "golf-8-r", enabled: true, pricePerDay: 290 },
  { id: "porsche-911", enabled: true, pricePerDay: 890 },
  { id: "bmw-m4", enabled: true, pricePerDay: 490 },
];

export function slugifyAgencyName(name: string): string {
  const base = name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || "mon-agence";
}

export function loadOnboardingDraft(): OnboardingDraft {
  if (typeof window === "undefined") {
    return {
      agencyName: "",
      dialCode: "+33",
      whatsappNumber: "",
      logoDataUrl: null,
      fleet: DEFAULT_ONBOARDING_FLEET,
      updatedAt: new Date().toISOString(),
    };
  }
  try {
    const raw = window.localStorage.getItem(ONBOARDING_STORAGE_KEY);
    if (!raw) {
      return {
        agencyName: "",
        dialCode: "+33",
        whatsappNumber: "",
        logoDataUrl: null,
        fleet: DEFAULT_ONBOARDING_FLEET,
        updatedAt: new Date().toISOString(),
      };
    }
    const parsed = JSON.parse(raw) as Partial<OnboardingDraft>;
    return {
      agencyName: parsed.agencyName ?? "",
      dialCode: parsed.dialCode ?? "+33",
      whatsappNumber: parsed.whatsappNumber ?? "",
      logoDataUrl: parsed.logoDataUrl ?? null,
      fleet:
        Array.isArray(parsed.fleet) && parsed.fleet.length > 0
          ? parsed.fleet
          : DEFAULT_ONBOARDING_FLEET,
      updatedAt: parsed.updatedAt ?? new Date().toISOString(),
    };
  } catch {
    return {
      agencyName: "",
      dialCode: "+33",
      whatsappNumber: "",
      logoDataUrl: null,
      fleet: DEFAULT_ONBOARDING_FLEET,
      updatedAt: new Date().toISOString(),
    };
  }
}

export function saveOnboardingDraft(draft: OnboardingDraft): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      ONBOARDING_STORAGE_KEY,
      JSON.stringify({
        ...draft,
        updatedAt: new Date().toISOString(),
      })
    );
  } catch {
    // Ignore quota errors
  }
}

export function clearOnboardingDraft(): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(ONBOARDING_STORAGE_KEY);
  } catch {
    // Ignore
  }
}

/**
 * Vérifie si un créneau [startTime, endTime] chevauche un créneau existant
 * pour la même voiture (`car_id`).
 */
export function findOverlappingBooking(
  existingBookings: BookingRecord[],
  candidate: {
    car_id: string;
    start_time: string;
    end_time: string;
  },
  excludeBookingId?: string
): BookingRecord | undefined {
  const newStart = new Date(candidate.start_time).getTime();
  const newEnd = new Date(candidate.end_time).getTime();
  if (!Number.isFinite(newStart) || !Number.isFinite(newEnd) || newEnd <= newStart) {
    return undefined;
  }

  return existingBookings.find((b) => {
    if (excludeBookingId && b.id === excludeBookingId) return false;
    if (b.car_id !== candidate.car_id) return false;
    const bStart = new Date(b.start_time).getTime();
    const bEnd = new Date(b.end_time).getTime();
    return bStart < newEnd && bEnd > newStart;
  });
}

export function loadLocalBookings(): BookingRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(LOCAL_BOOKINGS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalBookings(bookings: BookingRecord[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(
      LOCAL_BOOKINGS_STORAGE_KEY,
      JSON.stringify(bookings)
    );
  } catch {
    // Ignore
  }
}

export function loadLocalAgency(): AgencyRecord | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(LOCAL_AGENCY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AgencyRecord & { owner_id?: string };
    if (!parsed.user_id && parsed.owner_id) {
      parsed.user_id = parsed.owner_id;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveLocalAgency(agency: AgencyRecord): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(LOCAL_AGENCY_STORAGE_KEY, JSON.stringify(agency));
  } catch {
    // Ignore
  }
}

/**
 * Récupère en direct tous les créneaux de la table `bookings` (Supabase + cache local)
 * afin d'alimenter le mini-calendrier du configurateur 3D et le planning.
 */
export async function fetchLiveBookings(params?: {
  agencyId?: string | null;
  carId?: string;
}): Promise<BookingRecord[]> {
  const localRows = loadLocalBookings();
  const mergedMap = new Map<string, BookingRecord>();
  for (const row of localRows) {
    if (params?.carId && row.car_id !== params.carId) continue;
    mergedMap.set(row.id, row);
  }

  if (isSupabaseConfigured) {
    try {
      let query = supabase
        .from("bookings")
        .select("*")
        .order("start_time", { ascending: true });

      if (params?.agencyId) {
        query = query.eq("agency_id", params.agencyId);
      }
      if (params?.carId) {
        query = query.eq("car_id", params.carId);
      }

      const { data, error } = await query;
      if (!error && Array.isArray(data)) {
        for (const row of data as BookingRecord[]) {
          mergedMap.set(row.id, row);
        }
      }
    } catch {
      // Fallback local
    }
  }

  return Array.from(mergedMap.values()).sort(
    (a, b) => new Date(a.start_time).getTime() - new Date(b.start_time).getTime()
  );
}

/**
 * Insère une demande de réservation issue du clic sur "Réserver sur WhatsApp"
 * dans la table `bookings` de Supabase avec `status: 'requested'`.
 */
export async function insertWhatsAppBookingRequest(params: {
  agencyId?: string | null;
  carId: string;
  carName: string;
  startTime: string;
  endTime: string;
  paint?: string;
  totalPrice?: number;
  clientName?: string;
  clientPhone?: string;
}): Promise<{ data: BookingRecord | null; error: string | null }> {
  const localAgency = loadLocalAgency();
  const resolvedAgencyId =
    params.agencyId ||
    localAgency?.id ||
    process.env.NEXT_PUBLIC_DEFAULT_AGENCY_ID ||
    "00000000-0000-0000-0000-000000000001";

  const payload = {
    agency_id: resolvedAgencyId,
    car_id: params.carId,
    car_name: params.carName,
    start_time: params.startTime,
    end_time: params.endTime,
    status: "requested" as BookingStatus,
    paint: params.paint ?? null,
    total_price: params.totalPrice ?? null,
    client_name: params.clientName ?? "Client WhatsApp",
    client_phone: params.clientPhone ?? null,
  };

  if (isSupabaseConfigured) {
    const { data, error } = await supabase
      .from("bookings")
      .insert(payload)
      .select("*")
      .single();

    if (!error && data) {
      const saved = data as BookingRecord;
      const currentLocal = loadLocalBookings();
      saveLocalBookings([
        ...currentLocal.filter((b) => b.id !== saved.id),
        saved,
      ]);
      return { data: saved, error: null };
    }
    if (error) {
      if (error.message?.includes("DOUBLE_BOOKING")) {
        return {
          data: null,
          error: "Ce véhicule est déjà demandé ou réservé sur ce créneau horaire.",
        };
      }
    }
  }

  // Stockage local synchronisé pour le mode aperçu / démo locale
  const current = loadLocalBookings();
  const conflict = findOverlappingBooking(current, {
    car_id: payload.car_id,
    start_time: payload.start_time,
    end_time: payload.end_time,
  });
  if (conflict) {
    return {
      data: null,
      error: "Ce véhicule est déjà demandé ou réservé sur ce créneau horaire.",
    };
  }

  const created: BookingRecord = {
    id:
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `bk_${Date.now()}`,
    ...payload,
    created_at: new Date().toISOString(),
  };
  saveLocalBookings([...current, created]);
  return { data: created, error: null };
}