"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Clock,
  ExternalLink,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { FleetLogo } from "@/components/FleetLogo";
import { AuthForm, type AuthUserSession } from "@/components/AuthForm";
import { FLEET } from "@/lib/fleet";
import {
  AgencyRecord,
  BookingRecord,
  BookingStatus,
  DEFAULT_ONBOARDING_FLEET,
  findOverlappingBooking,
  isSupabaseConfigured,
  loadLocalAgency,
  loadLocalBookings,
  saveLocalAgency,
  saveLocalBookings,
  supabase,
} from "@/lib/supabase";

const HOURS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20];

const STATUS_META: Record<
  BookingStatus,
  {
    label: string;
    cellClass: string;
    badgeClass: string;
    dotClass: string;
  }
> = {
  requested: {
    label: "Demandée",
    cellClass:
      "border-amber-500/60 bg-amber-500/20 text-amber-200 hover:bg-amber-500/30",
    badgeClass: "border-amber-500/40 bg-amber-500/15 text-amber-300",
    dotClass: "bg-amber-400",
  },
  reserved: {
    label: "Réservée",
    cellClass:
      "border-sky-500/60 bg-sky-500/25 text-sky-100 hover:bg-sky-500/35",
    badgeClass: "border-sky-500/40 bg-sky-500/15 text-sky-300",
    dotClass: "bg-sky-400",
  },
  unavailable: {
    label: "Indisponible",
    cellClass:
      "border-zinc-500/50 bg-zinc-700/40 text-zinc-300 hover:bg-zinc-700/55",
    badgeClass: "border-zinc-500/40 bg-zinc-700/30 text-zinc-300",
    dotClass: "bg-zinc-400",
  },
};

const VEHICLE_LABELS: Record<string, string> = {
  "golf-8-r": "Golf 8 R",
  "porsche-911": "Porsche 911 Turbo S",
  "bmw-m4": "BMW M4",
};

function startOfDay(d: Date): Date {
  const copy = new Date(d);
  copy.setHours(0, 0, 0, 0);
  return copy;
}

function startOfWeekMonday(d: Date): Date {
  const copy = startOfDay(d);
  const day = copy.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  copy.setDate(copy.getDate() + diff);
  return copy;
}

function addDays(d: Date, count: number): Date {
  const copy = new Date(d);
  copy.setDate(copy.getDate() + count);
  return copy;
}

function toDateTimeLocalValue(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(
    d.getHours()
  )}:${pad(d.getMinutes())}`;
}
export default function DashboardPage() {
  const [activeTab, setActiveTab] = useState<"planning" | "flotte">("planning");
  const [viewMode, setViewMode] = useState<"day" | "week">("day");
  const [anchorDate, setAnchorDate] = useState<Date>(() => startOfDay(new Date()));

  const [authUser, setAuthUser] = useState<AuthUserSession | null>(null);
  const [agency, setAgency] = useState<AgencyRecord | null>(null);
  const [bookings, setBookings] = useState<BookingRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAuthModal, setShowAuthModal] = useState(false);

  // Modale d'ajout / édition de créneau en un clic
  const [modalOpen, setModalOpen] = useState(false);
  const [editingBooking, setEditingBooking] = useState<BookingRecord | null>(null);
  const [formCarId, setFormCarId] = useState<string>(FLEET[0]?.id || "golf-8-r");
  const [formStatus, setFormStatus] = useState<BookingStatus>("reserved");
  const [formStart, setFormStart] = useState<string>("");
  const [formEnd, setFormEnd] = useState<string>("");
  const [formClientName, setFormClientName] = useState<string>("");
  const [formClientPhone, setFormClientPhone] = useState<string>("");
  const [formNotes, setFormNotes] = useState<string>("");
  const [modalError, setModalError] = useState<string | null>(null);
  const [savingSlot, setSavingSlot] = useState(false);

  const loadAgencyAndBookings = useCallback(async () => {
    setLoading(true);
    try {
      let currentAgency = loadLocalAgency();

      if (isSupabaseConfigured) {
        const { data: userRes } = await supabase.auth.getUser();
        if (userRes?.user) {
          setAuthUser({
            id: userRes.user.id,
            email: userRes.user.email || "",
          });

          const { data: agencyRow } = await supabase
            .from("agencies")
            .select("*")
            .eq("user_id", userRes.user.id)
            .maybeSingle();

          if (agencyRow) {
            currentAgency = agencyRow as AgencyRecord;
            saveLocalAgency(currentAgency);
          }
        }
      }

      if (!currentAgency) {
        currentAgency = {
          id:
            process.env.NEXT_PUBLIC_DEFAULT_AGENCY_ID ||
            "00000000-0000-0000-0000-000000000001",
          user_id: "00000000-0000-0000-0000-000000000001",
          name: "Mon Agence FleetStudio",
          slug: "mon-agence",
          whatsapp_phone: "+33600000000",
          logo_url: null,
          fleet: DEFAULT_ONBOARDING_FLEET,
          is_unlocked: true,
        };
      }

      setAgency(currentAgency);

      if (isSupabaseConfigured) {
        const { data: rows, error } = await supabase
          .from("bookings")
          .select("*")
          .eq("agency_id", currentAgency.id)
          .order("start_time", { ascending: true });

        if (!error && Array.isArray(rows)) {
          const localRows = loadLocalBookings();
          const mergedMap = new Map<string, BookingRecord>();
          for (const r of localRows) mergedMap.set(r.id, r);
          for (const r of rows as BookingRecord[]) mergedMap.set(r.id, r);
          const merged = Array.from(mergedMap.values());
          setBookings(merged);
          setLoading(false);
          return;
        }
      }

      setBookings(loadLocalBookings());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAgencyAndBookings();
  }, [loadAgencyAndBookings]);

  const agencyVehicles = useMemo(() => {
    const fleetConfig = agency?.fleet ?? DEFAULT_ONBOARDING_FLEET;
    const enabledMap = new Map(
      fleetConfig.filter((f) => f.enabled).map((f) => [f.id, f.pricePerDay])
    );
    const list = FLEET.filter((c) => enabledMap.has(c.id)).map((c) => ({
      ...c,
      pricePerDay: enabledMap.get(c.id) ?? c.basePrice,
      displayTitle: VEHICLE_LABELS[c.id] ?? `${c.brand} ${c.name}`,
    }));
    return list.length > 0
      ? list
      : FLEET.map((c) => ({
          ...c,
          pricePerDay: c.basePrice,
          displayTitle: VEHICLE_LABELS[c.id] ?? `${c.brand} ${c.name}`,
        }));
  }, [agency]);

  const weekDays = useMemo(() => {
    const monday = startOfWeekMonday(anchorDate);
    return Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  }, [anchorDate]);

  const handleNavigateDate = (direction: -1 | 1) => {
    setAnchorDate((prev) =>
      addDays(prev, viewMode === "day" ? direction : direction * 7)
    );
  };

  const openCreateModalAt = (carId: string, slotStart: Date, slotEnd: Date) => {
    setEditingBooking(null);
    setFormCarId(carId);
    setFormStatus("reserved");
    setFormStart(toDateTimeLocalValue(slotStart.toISOString()));
    setFormEnd(toDateTimeLocalValue(slotEnd.toISOString()));
    setFormClientName("");
    setFormClientPhone("");
    setFormNotes("");
    setModalError(null);
    setModalOpen(true);
  };

  const openEditModal = (booking: BookingRecord) => {
    setEditingBooking(booking);
    setFormCarId(booking.car_id);
    setFormStatus(booking.status);
    setFormStart(toDateTimeLocalValue(booking.start_time));
    setFormEnd(toDateTimeLocalValue(booking.end_time));
    setFormClientName(booking.client_name || "");
    setFormClientPhone(booking.client_phone || "");
    setFormNotes(booking.notes || "");
    setModalError(null);
    setModalOpen(true);
  };

  const handleSaveSlot = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);

    const startDate = new Date(formStart);
    const endDate = new Date(formEnd);
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
      setModalError("Veuillez renseigner des dates et heures valides.");
      return;
    }
    if (endDate <= startDate) {
      setModalError("L'heure de fin doit être postérieure à l'heure de début.");
      return;
    }

    const startIso = startDate.toISOString();
    const endIso = endDate.toISOString();

    // Empêche les doubles réservations sur la même voiture au même horaire
    const conflict = findOverlappingBooking(
      bookings,
      {
        car_id: formCarId,
        start_time: startIso,
        end_time: endIso,
      },
      editingBooking?.id
    );

    if (conflict) {
      setModalError(
        `Double réservation refusée : ce véhicule possède déjà un créneau (${STATUS_META[conflict.status].label}) sur cette plage horaire.`
      );
      return;
    }

    setSavingSlot(true);
    try {
      const carObj =
        agencyVehicles.find((c) => c.id === formCarId) ?? FLEET[0];
      const carName = carObj
        ? VEHICLE_LABELS[carObj.id] ?? `${carObj.brand} ${carObj.name}`
        : formCarId;
      const targetAgencyId =
        agency?.id || "00000000-0000-0000-0000-000000000001";

      if (editingBooking) {
        const updatedRecord: BookingRecord = {
          ...editingBooking,
          car_id: formCarId,
          car_name: carName,
          start_time: startIso,
          end_time: endIso,
          status: formStatus,
          client_name: formClientName.trim() || null,
          client_phone: formClientPhone.trim() || null,
          notes: formNotes.trim() || null,
        };

        if (isSupabaseConfigured) {
          const { error } = await supabase
            .from("bookings")
            .update({
              car_id: updatedRecord.car_id,
              car_name: updatedRecord.car_name,
              start_time: updatedRecord.start_time,
              end_time: updatedRecord.end_time,
              status: updatedRecord.status,
              client_name: updatedRecord.client_name,
              client_phone: updatedRecord.client_phone,
              notes: updatedRecord.notes,
            })
            .eq("id", editingBooking.id)
            .eq("agency_id", targetAgencyId);

          if (error && error.message?.includes("DOUBLE_BOOKING")) {
            setModalError(
              "Double réservation refusée par Supabase : créneau déjà occupé."
            );
            return;
          }
        }

        const nextList = bookings.map((b) =>
          b.id === editingBooking.id ? updatedRecord : b
        );
        setBookings(nextList);
        saveLocalBookings(nextList);
      } else {
        const payload = {
          agency_id: targetAgencyId,
          car_id: formCarId,
          car_name: carName,
          start_time: startIso,
          end_time: endIso,
          status: formStatus,
          client_name: formClientName.trim() || null,
          client_phone: formClientPhone.trim() || null,
          notes: formNotes.trim() || null,
        };

        let createdRecord: BookingRecord = {
          id:
            typeof crypto !== "undefined" && "randomUUID" in crypto
              ? crypto.randomUUID()
              : `bk_${Date.now()}`,
          ...payload,
          created_at: new Date().toISOString(),
        };

        if (isSupabaseConfigured) {
          const { data, error } = await supabase
            .from("bookings")
            .insert(payload)
            .select("*")
            .single();

          if (error && error.message?.includes("DOUBLE_BOOKING")) {
            setModalError(
              "Double réservation refusée par Supabase : créneau déjà occupé."
            );
            return;
          }
          if (!error && data) {
            createdRecord = data as BookingRecord;
          }
        }

        const nextList = [...bookings, createdRecord];
        setBookings(nextList);
        saveLocalBookings(nextList);
      }

      setModalOpen(false);
    } finally {
      setSavingSlot(false);
    }
  };

  const handleDeleteSlot = async () => {
    if (!editingBooking) return;
    setSavingSlot(true);
    try {
      if (isSupabaseConfigured && agency?.id) {
        await supabase
          .from("bookings")
          .delete()
          .eq("id", editingBooking.id)
          .eq("agency_id", agency.id);
      }
      const nextList = bookings.filter((b) => b.id !== editingBooking.id);
      setBookings(nextList);
      saveLocalBookings(nextList);
      setModalOpen(false);
    } finally {
      setSavingSlot(false);
    }
  };
  // Trouve le créneau actif pour une voiture sur l'intervalle [slotStart, slotEnd]
  const findSlotBooking = useCallback(
    (carId: string, slotStart: Date, slotEnd: Date): BookingRecord | undefined => {
      const s = slotStart.getTime();
      const e = slotEnd.getTime();
      return bookings.find((b) => {
        if (b.car_id !== carId) return false;
        const bs = new Date(b.start_time).getTime();
        const be = new Date(b.end_time).getTime();
        return bs < e && be > s;
      });
    },
    [bookings]
  );

  const formattedDateHeader = useMemo(() => {
    if (viewMode === "day") {
      return anchorDate.toLocaleDateString("fr-FR", {
        weekday: "long",
        day: "numeric",
        month: "long",
        year: "numeric",
      });
    }
    const first = weekDays[0];
    const last = weekDays[6];
    return `Semaine du ${first.toLocaleDateString("fr-FR", {
      day: "numeric",
      month: "short",
    })} au ${last.toLocaleDateString("fr-FR", {
      day: "numeric",
      month: "short",
      year: "numeric",
    })}`;
  }, [viewMode, anchorDate, weekDays]);

  return (
    <div className="min-h-dvh overflow-x-hidden bg-[#050608] text-white selection:bg-white selection:text-[#050608]">
      {/* Barre de navigation supérieure Dashboard Agence */}
      <header className="border-b border-white/10 bg-[#07090D]/90 backdrop-blur-md">
        <div className="mx-auto flex min-h-16 max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-2.5 sm:flex-nowrap sm:px-8 sm:py-0">
          <div className="flex items-center gap-4">
            <Link href="/" className="inline-flex items-center gap-2">
              <FleetLogo />
            </Link>
            <span className="hidden text-white/20 sm:inline">|</span>
            <div className="hidden items-center gap-2.5 sm:flex">
              {agency?.logo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={agency.logo_url}
                  alt={agency.name}
                  className="h-7 w-7 rounded-md border border-white/15 bg-black object-contain p-0.5"
                />
              ) : null}
              <span className="text-[13px] font-medium tracking-tight text-white">
                {agency?.name || "Dashboard Agence"}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <div className="flex rounded-full border border-white/10 bg-[#0A0C10] p-1 text-[11px] uppercase tracking-[0.16em]">
              <button
                type="button"
                onClick={() => setActiveTab("planning")}
                className={`rounded-full px-4 py-1.5 font-medium transition-colors ${
                  activeTab === "planning"
                    ? "bg-white text-[#050608]"
                    : "text-white/60 hover:text-white"
                }`}
              >
                Planning
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("flotte")}
                className={`rounded-full px-4 py-1.5 font-medium transition-colors ${
                  activeTab === "flotte"
                    ? "bg-white text-[#050608]"
                    : "text-white/60 hover:text-white"
                }`}
              >
                Flotte & Showroom
              </button>
            </div>

            <Link
              href={`/showroom/${agency?.slug || "mon-agence"}`}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-white/15 px-3.5 py-1.5 text-[11px] uppercase tracking-[0.15em] text-white/80 transition-colors hover:border-white/40 hover:text-white"
            >
              <span>Showroom 3D</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>

            {!authUser ? (
              <button
                type="button"
                onClick={() => setShowAuthModal(true)}
                className="rounded-full border border-white/15 px-3.5 py-1.5 text-[11px] uppercase tracking-[0.15em] text-white/75 hover:border-white/40 hover:text-white"
              >
                Connexion
              </button>
            ) : (
              <span className="hidden md:inline text-[11px] text-white/50">
                {authUser.email}
              </span>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8">
        {activeTab === "planning" ? (
          <div className="flex flex-col gap-6">
            {/* Barre d'outils Planning : Sélecteur Jour / Semaine + Navigation date + Bouton ajout */}
            <div className="flex flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-[#0A0C10] p-5 lg:flex-row lg:items-center">
              <div>
                <p className="text-[11px] uppercase tracking-[0.24em] text-white/45">
                  Planning Interactif · Synchronisé Supabase & WhatsApp
                </p>
                <h1 className="mt-1 text-xl font-medium capitalize text-white sm:text-2xl">
                  {formattedDateHeader}
                </h1>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {/* Sélecteur Jour / Semaine */}
                <div
                  role="group"
                  aria-label="Mode d'affichage du planning"
                  className="flex rounded-full border border-white/15 bg-[#050608] p-1 text-[11px] uppercase tracking-[0.16em]"
                >
                  <button
                    type="button"
                    onClick={() => setViewMode("day")}
                    className={`rounded-full px-4 py-1.5 font-medium transition-colors ${
                      viewMode === "day"
                        ? "bg-white text-[#050608]"
                        : "text-white/60 hover:text-white"
                    }`}
                  >
                    Jour
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("week")}
                    className={`rounded-full px-4 py-1.5 font-medium transition-colors ${
                      viewMode === "week"
                        ? "bg-white text-[#050608]"
                        : "text-white/60 hover:text-white"
                    }`}
                  >
                    Semaine
                  </button>
                </div>

                {/* Navigation Précédent / Aujourd'hui / Suivant */}
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleNavigateDate(-1)}
                    aria-label="Période précédente"
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#050608] text-white/75 hover:border-white/40 hover:text-white"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setAnchorDate(startOfDay(new Date()))}
                    className="h-9 rounded-full border border-white/15 bg-[#050608] px-3.5 text-[11px] uppercase tracking-[0.14em] text-white/80 hover:border-white/40 hover:text-white"
                  >
                    Aujourd&apos;hui
                  </button>
                  <button
                    type="button"
                    onClick={() => handleNavigateDate(1)}
                    aria-label="Période suivante"
                    className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#050608] text-white/75 hover:border-white/40 hover:text-white"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>

                {/* Bouton Nouveau Créneau */}
                <button
                  type="button"
                  onClick={() => {
                    const start = new Date(anchorDate);
                    start.setHours(9, 0, 0, 0);
                    const end = new Date(anchorDate);
                    end.setHours(18, 0, 0, 0);
                    openCreateModalAt(
                      agencyVehicles[0]?.id || "golf-8-r",
                      start,
                      end
                    );
                  }}
                  className="inline-flex h-11 w-full items-center justify-center gap-1.5 rounded-full bg-white px-4 text-[12px] font-semibold uppercase tracking-[0.14em] text-[#050608] transition-all hover:bg-white/90 sm:h-9 sm:w-auto sm:text-[11px] sm:tracking-[0.16em]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Ajouter un créneau</span>
                </button>
              </div>
            </div>

            {/* Légende Code Couleur sur fond sombre */}
            <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-white/10 bg-[#0A0C10]/70 px-4 py-3 text-[12px]">
              <div className="flex flex-wrap items-center gap-5">
                <div className="flex items-center gap-2">
                  <span className="h-3.5 w-3.5 rounded border border-white/15 bg-[#050608]" />
                  <span className="text-white/70">Vide = Libre</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-3.5 w-3.5 rounded border border-amber-500/60 bg-amber-500/25" />
                  <span className="text-amber-300">
                    Jaune/Orange = Demandée (WhatsApp)
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-3.5 w-3.5 rounded border border-sky-500/60 bg-sky-500/25" />
                  <span className="text-sky-300">Bleu = Réservée</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-3.5 w-3.5 rounded border border-zinc-500/50 bg-zinc-700/45" />
                  <span className="text-zinc-300">Gris = Indisponible</span>
                </div>
              </div>
              <span className="text-[11px] text-white/45">
                Cliquez sur une case vide pour ajouter · Cliquez sur un créneau pour modifier/supprimer
              </span>
            </div>
            {/* MOBILE : Cartes empilées par véhicule (pas de tableau coupé) */}
            <div className="flex flex-col gap-3 md:hidden">
              {agencyVehicles.map((car) => {
                const rangeStart = viewMode === "day" ? startOfDay(anchorDate) : weekDays[0];
                const rangeEnd = viewMode === "day" ? addDays(startOfDay(anchorDate), 1) : addDays(weekDays[6], 1);
                const carBookings = bookings.filter((b) => {
                  if (b.car_id !== car.id) return false;
                  const bs = new Date(b.start_time).getTime();
                  const be = new Date(b.end_time).getTime();
                  return bs < rangeEnd.getTime() && be > rangeStart.getTime();
                });

                return (
                  <article
                    key={car.id}
                    className="rounded-2xl border border-white/10 bg-[#0A0C10] p-4"
                  >
                    <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-3">
                      <div className="flex min-w-0 items-center gap-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={car.frontImage}
                          alt={car.displayTitle}
                          className="h-10 w-16 shrink-0 object-contain"
                        />
                        <div className="min-w-0">
                          <p className="text-[10px] uppercase tracking-[0.18em] text-white/45">
                            {car.brand}
                          </p>
                          <p className="truncate text-[15px] font-medium text-white">
                            {car.displayTitle}
                          </p>
                          <p className="text-[12px] text-white/55">
                            {car.pricePerDay} € / j
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const s = new Date(anchorDate);
                          s.setHours(9, 0, 0, 0);
                          const e = new Date(anchorDate);
                          e.setHours(18, 0, 0, 0);
                          openCreateModalAt(car.id, s, e);
                        }}
                        className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-full border border-white/15 bg-[#050608] px-3.5 text-[12px] font-medium text-white hover:border-white/40"
                      >
                        <Plus className="h-4 w-4" />
                        <span>Créneau</span>
                      </button>
                    </div>

                    {carBookings.length === 0 ? (
                      <p className="mt-3 text-[12px] text-white/45">
                        Libre sur cette période.
                      </p>
                    ) : (
                      <div className="mt-3 flex flex-col gap-2">
                        {carBookings.map((booking) => (
                          <button
                            key={booking.id}
                            type="button"
                            onClick={() => openEditModal(booking)}
                            className={`flex min-h-[44px] w-full items-center justify-between gap-3 rounded-xl border px-3 py-2.5 text-left transition-all ${STATUS_META[booking.status].cellClass}`}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`h-2 w-2 shrink-0 rounded-full ${STATUS_META[booking.status].dotClass}`}
                                />
                                <span className="text-[11px] font-semibold uppercase tracking-[0.12em]">
                                  {STATUS_META[booking.status].label}
                                </span>
                              </div>
                              <p className="mt-0.5 truncate text-[13px] font-medium">
                                {booking.client_name || "Client"}
                              </p>
                            </div>
                            <span className="shrink-0 text-[11px] tabular-nums opacity-85">
                              {new Date(booking.start_time).toLocaleDateString("fr-FR", {
                                day: "2-digit",
                                month: "short",
                              })}{" "}
                              {new Date(booking.start_time).toLocaleTimeString("fr-FR", {
                                hour: "2-digit",
                                minute: "2-digit",
                              })}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>

            {/* DESKTOP : GRILLE / TIMELINE PAR VOITURE */}
            <div className="hidden overflow-x-auto rounded-2xl border border-white/10 bg-[#0A0C10] md:block">
              <table className="w-full min-w-[920px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-white/10 bg-[#07090D]">
                    <th className="sticky left-0 z-20 w-56 border-r border-white/10 bg-[#07090D] px-4 py-3.5 text-[11px] font-medium uppercase tracking-[0.2em] text-white/50">
                      Véhicule ({agencyVehicles.length})
                    </th>
                    {viewMode === "day"
                      ? HOURS.map((hour) => (
                          <th
                            key={hour}
                            className="border-r border-white/10 px-2 py-3 text-center text-[11px] font-normal tabular-nums text-white/60 last:border-r-0"
                          >
                            {String(hour).padStart(2, "0")}:00
                          </th>
                        ))
                      : weekDays.map((day) => {
                          const isToday =
                            startOfDay(new Date()).getTime() === day.getTime();
                          return (
                            <th
                              key={day.toISOString()}
                              className={`border-r border-white/10 px-3 py-3 text-center last:border-r-0 ${
                                isToday ? "bg-white/5" : ""
                              }`}
                            >
                              <div className="text-[10px] uppercase tracking-[0.18em] text-white/50">
                                {day.toLocaleDateString("fr-FR", {
                                  weekday: "short",
                                })}
                              </div>
                              <div className="mt-0.5 text-[13px] font-medium tabular-nums text-white">
                                {day.toLocaleDateString("fr-FR", {
                                  day: "2-digit",
                                  month: "short",
                                })}
                              </div>
                            </th>
                          );
                        })}
                  </tr>
                </thead>

                <tbody className="divide-y divide-white/10">
                  {agencyVehicles.map((car) => (
                    <tr key={car.id} className="group">
                      {/* Colonne Véhicule */}
                      <td className="sticky left-0 z-10 border-r border-white/10 bg-[#0A0C10] px-4 py-3">
                        <div className="flex items-center gap-3">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={car.frontImage}
                            alt={car.displayTitle}
                            className="h-10 w-16 object-contain"
                          />
                          <div>
                            <p className="text-[10px] uppercase tracking-[0.18em] text-white/45">
                              {car.brand}
                            </p>
                            <p className="text-[14px] font-medium text-white">
                              {car.displayTitle}
                            </p>
                            <p className="text-[11px] text-white/55">
                              {car.pricePerDay} € / j
                            </p>
                          </div>
                        </div>
                      </td>

                      {/* Colonnes Heures (mode Jour) ou Jours (mode Semaine) */}
                      {viewMode === "day"
                        ? HOURS.map((hour) => {
                            const slotStart = new Date(anchorDate);
                            slotStart.setHours(hour, 0, 0, 0);
                            const slotEnd = new Date(anchorDate);
                            slotEnd.setHours(hour + 1, 0, 0, 0);
                            const booking = findSlotBooking(
                              car.id,
                              slotStart,
                              slotEnd
                            );

                            return (
                              <td
                                key={hour}
                                className="h-16 border-r border-white/10 p-1 last:border-r-0"
                              >
                                {booking ? (
                                  <button
                                    type="button"
                                    onClick={() => openEditModal(booking)}
                                    className={`flex h-full w-full flex-col justify-between rounded-lg border px-2 py-1.5 text-left transition-all ${STATUS_META[booking.status].cellClass}`}
                                  >
                                    <div className="flex items-center gap-1.5">
                                      <span
                                        className={`h-1.5 w-1.5 shrink-0 rounded-full ${STATUS_META[booking.status].dotClass}`}
                                      />
                                      <span className="truncate text-[10px] font-semibold uppercase tracking-[0.1em]">
                                        {STATUS_META[booking.status].label}
                                      </span>
                                    </div>
                                    <span className="truncate text-[10px] opacity-85">
                                      {booking.client_name || "Créneau"}
                                    </span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    aria-label={`Ajouter un créneau ${car.displayTitle} à ${hour}h`}
                                    onClick={() =>
                                      openCreateModalAt(
                                        car.id,
                                        slotStart,
                                        slotEnd
                                      )
                                    }
                                    className="flex h-full w-full items-center justify-center rounded-lg border border-transparent bg-[#050608]/50 text-white/0 transition-all hover:border-white/25 hover:bg-white/5 hover:text-white/60"
                                  >
                                    <Plus className="h-3.5 w-3.5" />
                                  </button>
                                )}
                              </td>
                            );
                          })
                        : weekDays.map((day) => {
                            const slotStart = new Date(day);
                            slotStart.setHours(0, 0, 0, 0);
                            const slotEnd = new Date(day);
                            slotEnd.setHours(23, 59, 59, 999);
                            const booking = findSlotBooking(
                              car.id,
                              slotStart,
                              slotEnd
                            );

                            return (
                              <td
                                key={day.toISOString()}
                                className="h-20 border-r border-white/10 p-1.5 last:border-r-0"
                              >
                                {booking ? (
                                  <button
                                    type="button"
                                    onClick={() => openEditModal(booking)}
                                    className={`flex h-full w-full flex-col justify-between rounded-xl border p-2.5 text-left transition-all ${STATUS_META[booking.status].cellClass}`}
                                  >
                                    <div className="flex items-center gap-1.5">
                                      <span
                                        className={`h-2 w-2 shrink-0 rounded-full ${STATUS_META[booking.status].dotClass}`}
                                      />
                                      <span className="truncate text-[11px] font-semibold uppercase tracking-[0.12em]">
                                        {STATUS_META[booking.status].label}
                                      </span>
                                    </div>
                                    <div className="truncate text-[11px] font-medium">
                                      {booking.client_name || "Client"}
                                    </div>
                                    <div className="text-[10px] opacity-75 tabular-nums">
                                      {new Date(
                                        booking.start_time
                                      ).toLocaleTimeString("fr-FR", {
                                        hour: "2-digit",
                                        minute: "2-digit",
                                      })}{" "}
                                      →{" "}
                                      {new Date(
                                        booking.end_time
                                      ).toLocaleTimeString("fr-FR", {
                                        hour: "2-digit",
                                        minute: "2-digit",
                                      })}
                                    </div>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      const s = new Date(day);
                                      s.setHours(9, 0, 0, 0);
                                      const e = new Date(day);
                                      e.setHours(18, 0, 0, 0);
                                      openCreateModalAt(car.id, s, e);
                                    }}
                                    className="flex h-full w-full items-center justify-center rounded-xl border border-transparent bg-[#050608]/50 text-white/0 transition-all hover:border-white/25 hover:bg-white/5 hover:text-white/60"
                                  >
                                    <Plus className="h-4 w-4" />
                                  </button>
                                )}
                              </td>
                            );
                          })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {loading && (
              <p className="text-center text-[12px] text-white/45">
                Synchronisation des créneaux avec Supabase...
              </p>
            )}
          </div>
        ) : (
          /* ONGLET FLOTTE & LIEN SHOWROOM 3D */
          <div className="flex flex-col gap-6 rounded-2xl border border-white/10 bg-[#0A0C10] p-6 sm:p-8">
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div>
                <p className="text-[11px] uppercase tracking-[0.24em] text-white/50">
                  Showroom 3D Personnalisé
                </p>
                <h2 className="mt-1 text-2xl font-medium text-white">
                  {agency?.name || "Mon Agence"}
                </h2>
                <p className="mt-1 text-[13px] text-white/60">
                  WhatsApp connecté : {agency?.whatsapp_phone || "+33600000000"}
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/onboarding"
                  className="inline-flex h-10 items-center justify-center rounded-full border border-white/15 px-5 text-[11px] uppercase tracking-[0.18em] text-white/80 hover:border-white/40 hover:text-white"
                >
                  Modifier l&apos;onboarding
                </Link>
                <Link
                  href={`/showroom/${agency?.slug || "mon-agence"}`}
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-full bg-white px-6 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#050608] hover:bg-white/90"
                >
                  <span>Ouvrir mon Showroom 3D</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              {agencyVehicles.map((car) => (
                <div
                  key={car.id}
                  className="flex flex-col items-center rounded-2xl border border-white/10 bg-[#050608] p-5 text-center"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={car.frontImage}
                    alt={car.displayTitle}
                    className="h-24 w-40 object-contain"
                  />
                  <p className="mt-3 text-[10px] uppercase tracking-[0.2em] text-white/45">
                    {car.brand}
                  </p>
                  <h3 className="mt-0.5 text-lg font-medium text-white">
                    {car.displayTitle}
                  </h3>
                  <p className="mt-1 text-sm font-semibold text-white/85">
                    {car.pricePerDay} € / jour
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>
      {/* MODALE 1-CLIC : AJOUTER OU MODIFIER / SUPPRIMER UN CRÉNEAU */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
        >
          <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-3xl border border-white/15 bg-[#080A0F] p-5 shadow-2xl sm:p-7">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-[0.22em] text-white/45">
                  {editingBooking ? "Modifier le créneau" : "Nouveau créneau"}
                </p>
                <h3 className="mt-1 text-xl font-medium text-white">
                  {editingBooking
                    ? editingBooking.car_name
                    : "Planifier une réservation"}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Fermer"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 text-white/60 hover:border-white/40 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSlot} className="flex flex-col gap-4">
              {/* Sélection voiture */}
              <div className="flex flex-col gap-1.5">
                <label className="text-[11px] uppercase tracking-[0.16em] text-white/60">
                  Véhicule
                </label>
                <select
                  value={formCarId}
                  onChange={(e) => setFormCarId(e.target.value)}
                  className="h-11 w-full rounded-xl border border-white/15 bg-[#050608] px-3.5 text-base text-white focus:border-white/50 focus:outline-none sm:text-[13px]"
                >
                  {agencyVehicles.map((c) => (
                    <option key={c.id} value={c.id} className="bg-[#050608]">
                      {c.displayTitle} ({c.pricePerDay} €/j)
                    </option>
                  ))}
                </select>
              </div>

              {/* Sélection Statut (Code couleur) */}
              <div className="flex flex-col gap-1.5">
                <span className="text-[11px] uppercase tracking-[0.16em] text-white/60">
                  Statut du créneau
                </span>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    ["requested", "reserved", "unavailable"] as BookingStatus[]
                  ).map((st) => {
                    const selected = formStatus === st;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setFormStatus(st)}
                        className={`flex items-center justify-center gap-2 rounded-xl border py-2.5 text-[12px] font-medium transition-all ${
                          selected
                            ? STATUS_META[st].cellClass
                            : "border-white/10 bg-[#050608] text-white/55 hover:border-white/25 hover:text-white"
                        }`}
                      >
                        <span
                          className={`h-2 w-2 rounded-full ${STATUS_META[st].dotClass}`}
                        />
                        <span>{STATUS_META[st].label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Horaires Début / Fin */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <label className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] text-white/60">
                    <Calendar className="h-3.5 w-3.5" />
                    <span>Début</span>
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={formStart}
                    onChange={(e) => setFormStart(e.target.value)}
                    className="h-11 w-full rounded-xl border border-white/15 bg-[#050608] px-3 text-base text-white focus:border-white/50 focus:outline-none sm:text-[13px]"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.16em] text-white/60">
                    <Clock className="h-3.5 w-3.5" />
                    <span>Fin</span>
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={formEnd}
                    onChange={(e) => setFormEnd(e.target.value)}
                    className="h-11 w-full rounded-xl border border-white/15 bg-[#050608] px-3 text-base text-white focus:border-white/50 focus:outline-none sm:text-[13px]"
                  />
                </div>
              </div>

              {/* Infos client (optionnel) */}
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] uppercase tracking-[0.16em] text-white/60">
                    Nom client (optionnel)
                  </label>
                  <input
                    type="text"
                    value={formClientName}
                    onChange={(e) => setFormClientName(e.target.value)}
                    placeholder="Ex : Karim B."
                    className="h-11 w-full rounded-xl border border-white/15 bg-[#050608] px-3.5 text-base text-white placeholder:text-white/30 focus:border-white/50 focus:outline-none sm:text-[13px]"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-[11px] uppercase tracking-[0.16em] text-white/60">
                    Téléphone WhatsApp
                  </label>
                  <input
                    type="tel"
                    value={formClientPhone}
                    onChange={(e) => setFormClientPhone(e.target.value)}
                    placeholder="+33 6 00 00 00 00"
                    className="h-11 w-full rounded-xl border border-white/15 bg-[#050608] px-3.5 text-base text-white placeholder:text-white/30 focus:border-white/50 focus:outline-none sm:text-[13px]"
                  />
                </div>
              </div>

              {modalError && (
                <p className="rounded-xl border border-red-500/35 bg-red-500/10 px-3.5 py-2.5 text-[12px] text-red-300">
                  {modalError}
                </p>
              )}

              <div className="mt-2 flex items-center justify-between gap-3">
                {editingBooking ? (
                  <button
                    type="button"
                    disabled={savingSlot}
                    onClick={handleDeleteSlot}
                    className="inline-flex h-11 items-center gap-1.5 rounded-full border border-red-500/35 bg-red-500/10 px-4 text-[11px] font-medium uppercase tracking-[0.14em] text-red-300 transition-colors hover:bg-red-500/20 disabled:opacity-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Supprimer</span>
                  </button>
                ) : (
                  <div />
                )}

                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="h-11 rounded-full border border-white/15 px-5 text-[11px] uppercase tracking-[0.16em] text-white/75 hover:border-white/40 hover:text-white"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    disabled={savingSlot}
                    className="h-11 rounded-full bg-white px-6 text-[11px] font-semibold uppercase tracking-[0.18em] text-[#050608] transition-all hover:bg-white/90 disabled:opacity-50"
                  >
                    {savingSlot ? "Enregistrement..." : "Enregistrer"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODALE CONNEXION AGENCE AVEC TURNSTILE */}
      {showAuthModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-md rounded-3xl border border-white/15 bg-[#080A0F] p-6 shadow-2xl sm:p-7">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-medium text-white">
                Connexion Agence
              </h3>
              <button
                type="button"
                onClick={() => setShowAuthModal(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 text-white/60 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <AuthForm
              defaultMode="signin"
              onAuthenticated={(user) => {
                setAuthUser(user);
                setShowAuthModal(false);
                loadAgencyAndBookings();
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}