"use client";

import React, { useState } from "react";
import { Pencil, Plus, Trash2, Box } from "lucide-react";
import { FLEET, PAINT_SWATCHES } from "@/lib/fleet";
import {
  STATUS_LABELS,
  VehicleInput,
  VehicleRow,
  VehicleStatus,
  createVehicle,
  deleteVehicle,
  updateVehicle,
} from "@/lib/vehicles-db";
import { VehicleDrawer } from "./VehicleDrawer";

const STATUS_STYLES: Record<VehicleStatus, string> = {
  available: "bg-emerald-500/15 text-emerald-300 border-emerald-500/40",
  rented: "bg-sky-500/15 text-sky-300 border-sky-500/40",
  maintenance: "bg-amber-500/15 text-amber-300 border-amber-500/40",
};

export function VehiclePreview({ v }: { v: VehicleRow }) {
  const car = v.model_3d_key ? FLEET.find((c) => c.id === v.model_3d_key) : null;
  const hex = PAINT_SWATCHES.find((s) => s.id === v.default_color)?.hex ?? "#0D0E11";
  if (v.photo_url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={v.photo_url} alt={v.name} className="h-full w-full object-cover" />;
  }
  return (
    <div className="relative flex h-full w-full items-center justify-center bg-[#0A0C10]">
      {car ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={car.previewImage} alt={v.name} className="h-full w-full object-contain p-3" />
      ) : (
        <Box className="h-8 w-8 text-white/30" />
      )}
      <span className="absolute left-2 top-2 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-black/60 px-2 py-0.5 text-[10px] tracking-wider text-white/80">
        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: hex }} />
        3D
      </span>
    </div>
  );
}

export function FleetTab({
  agencyId,
  vehicles,
  setVehicles,
  drawerOpen,
  setDrawerOpen,
}: {
  agencyId: string;
  vehicles: VehicleRow[];
  setVehicles: React.Dispatch<React.SetStateAction<VehicleRow[]>>;
  drawerOpen: boolean;
  setDrawerOpen: (v: boolean) => void;
}) {
  const [editing, setEditing] = useState<VehicleRow | null>(null);
  const [toDelete, setToDelete] = useState<VehicleRow | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const patchLocal = (id: string, patch: Partial<VehicleRow>) =>
    setVehicles((list) => list.map((v) => (v.id === id ? { ...v, ...patch } : v)));

  const quickUpdate = async (v: VehicleRow, patch: Partial<VehicleInput>) => {
    const previous = { status: v.status, show_in_showroom: v.show_in_showroom };
    patchLocal(v.id, patch);
    const err = await updateVehicle(agencyId, v.id, patch);
    if (err) {
      patchLocal(v.id, previous);
      setFeedback(err);
    }
  };

  const handleSave = async (input: VehicleInput): Promise<string | null> => {
    if (editing) {
      const err = await updateVehicle(agencyId, editing.id, input);
      if (err) return err;
      patchLocal(editing.id, input);
    } else {
      const { data, error } = await createVehicle(agencyId, input);
      if (error || !data) return error ?? "Création impossible.";
      setVehicles((list) => [...list, data]);
    }
    setDrawerOpen(false);
    setEditing(null);
    return null;
  };

  const confirmDelete = async () => {
    if (!toDelete) return;
    const err = await deleteVehicle(agencyId, toDelete.id);
    if (err) setFeedback(err);
    else setVehicles((list) => list.filter((v) => v.id !== toDelete.id));
    setToDelete(null);
  };

  return (
    <div>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[22px] font-normal text-white">Flotte</h1>
          <p className="text-[13px] text-[#8A8A8E]">{vehicles.length} véhicule(s)</p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditing(null);
            setDrawerOpen(true);
          }}
          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full bg-white px-5 text-[13px] font-semibold text-[#050608] transition-all hover:bg-white/90 active:scale-[0.98] sm:h-10 sm:w-auto sm:text-[12px]"
        >
          <Plus className="h-4 w-4" /> Ajouter un véhicule
        </button>
      </div>

      {feedback && (
        <p className="mb-4 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-[12px] text-red-300">
          {feedback}
        </p>
      )}

      {vehicles.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-white/15 px-6 py-16 text-center">
          <p className="text-[14px] text-white/80">Aucun véhicule pour l&apos;instant</p>
          <p className="mt-1 text-[12px] text-[#8A8A8E]">
            Ajoutez votre première voiture pour alimenter votre showroom.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {vehicles.map((v) => (
            <article key={v.id} className="overflow-hidden rounded-2xl border border-white/10 bg-[#07090C]">
              <div className="h-40 border-b border-white/10">
                <VehiclePreview v={v} />
              </div>
              <div className="space-y-4 p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="truncate text-[15px] text-white">{v.name}</h3>
                    <p className="text-[12px] tracking-wider text-[#8A8A8E]">
                      {v.license_plate || "Plaque non renseignée"}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <button
                      type="button"
                      aria-label="Modifier"
                      onClick={() => {
                        setEditing(v);
                        setDrawerOpen(true);
                      }}
                      className="flex h-11 w-11 items-center justify-center rounded-lg text-white/60 hover:bg-white/5 hover:text-white sm:h-8 sm:w-8"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      aria-label="Supprimer"
                      onClick={() => setToDelete(v)}
                      className="flex h-11 w-11 items-center justify-center rounded-lg text-white/60 hover:bg-red-500/10 hover:text-red-300 sm:h-8 sm:w-8"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <dl className="grid grid-cols-3 gap-2 text-[12px]">
                  {[
                    ["Tarif/jour", `${v.daily_price} €`],
                    ["Caution", `${v.deposit_amount} €`],
                    ["Km/jour", `${v.included_km_per_day}`],
                  ].map(([k, val]) => (
                    <div key={k}>
                      <dt className="text-[#8A8A8E]">{k}</dt>
                      <dd className="mt-0.5 text-white tabular-nums">{val}</dd>
                    </div>
                  ))}
                </dl>

                <div className="flex gap-1">
                  {(Object.keys(STATUS_LABELS) as VehicleStatus[]).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => v.status !== s && quickUpdate(v, { status: s })}
                      className={`min-h-[44px] flex-1 rounded-full border px-2 py-2 text-[12px] transition-colors sm:min-h-0 sm:py-1 sm:text-[11px] ${
                        v.status === s
                          ? STATUS_STYLES[s]
                          : "border-white/10 text-white/50 hover:border-white/30 hover:text-white"
                      }`}
                    >
                      {STATUS_LABELS[s]}
                    </button>
                  ))}
                </div>

                <label className="flex min-h-[44px] cursor-pointer items-center justify-between text-[13px] text-white/75 sm:min-h-0 sm:text-[12px]">
                  Visible sur le showroom
                  <button
                    type="button"
                    role="switch"
                    aria-checked={v.show_in_showroom}
                    onClick={() => quickUpdate(v, { show_in_showroom: !v.show_in_showroom })}
                    className={`relative h-5 w-9 rounded-full transition-colors ${
                      v.show_in_showroom ? "bg-white" : "bg-white/15"
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 h-4 w-4 rounded-full transition-all ${
                        v.show_in_showroom ? "left-[18px] bg-[#050608]" : "left-0.5 bg-white/70"
                      }`}
                    />
                  </button>
                </label>
              </div>
            </article>
          ))}
        </div>
      )}

      <VehicleDrawer
        open={drawerOpen}
        vehicle={editing}
        onClose={() => {
          setDrawerOpen(false);
          setEditing(null);
        }}
        onSave={handleSave}
      />

      {toDelete && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-white/10 bg-[#050608] p-6">
            <h3 className="text-[16px] text-white">Supprimer ce véhicule ?</h3>
            <p className="mt-2 text-[13px] text-[#8A8A8E]">
              « {toDelete.name} » sera définitivement retiré de votre flotte et du showroom.
            </p>
            <div className="mt-6 flex gap-2 sm:justify-end">
              <button
                type="button"
                onClick={() => setToDelete(null)}
                className="h-11 flex-1 rounded-full border border-white/15 px-4 text-[13px] text-white/80 hover:border-white/40 sm:h-9 sm:flex-initial sm:text-[12px]"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className="h-11 flex-1 rounded-full bg-red-500 px-4 text-[13px] font-semibold text-white hover:bg-red-400 sm:h-9 sm:flex-initial sm:text-[12px]"
              >
                Supprimer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
