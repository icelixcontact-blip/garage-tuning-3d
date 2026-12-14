"use client";

import React, { useEffect, useState } from "react";
import { Camera, Loader2, Box, X } from "lucide-react";
import { FLEET, PAINT_SWATCHES, PaintKey } from "@/lib/fleet";
import {
  STATUS_LABELS,
  VehicleInput,
  VehicleRow,
  VehicleStatus,
  compressImageToDataUrl,
} from "@/lib/vehicles-db";

type Kind = "catalog" | "photo";

const inputCls =
  "h-11 w-full rounded-lg border border-white/12 bg-[#0A0C10] px-3 text-base text-white placeholder:text-white/30 focus:border-white/50 focus:outline-none sm:h-10 sm:text-[13px]";
const labelCls = "mb-1.5 block text-[11px] uppercase tracking-[0.14em] text-[#8A8A8E]";

export function VehicleDrawer({
  open,
  vehicle,
  onClose,
  onSave,
}: {
  open: boolean;
  vehicle: VehicleRow | null;
  onClose: () => void;
  onSave: (input: VehicleInput) => Promise<string | null>;
}) {
  const [kind, setKind] = useState<Kind>("catalog");
  const [modelKey, setModelKey] = useState<string>(FLEET[0]?.id ?? "");
  const [color, setColor] = useState<PaintKey>("black");
  const [photo, setPhoto] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [brand, setBrand] = useState("");
  const [plate, setPlate] = useState("");
  const [daily, setDaily] = useState("");
  const [deposit, setDeposit] = useState("");
  const [km, setKm] = useState("200");
  const [extraKm, setExtraKm] = useState("");
  const [status, setStatus] = useState<VehicleStatus>("available");
  const [show, setShow] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (vehicle) {
      setKind(vehicle.model_3d_key ? "catalog" : "photo");
      setModelKey(vehicle.model_3d_key ?? FLEET[0]?.id ?? "");
      setColor(
        (PAINT_SWATCHES.find((s) => s.id === vehicle.default_color)?.id ??
          "black") as PaintKey
      );
      setPhoto(vehicle.photo_url);
      setName(vehicle.name);
      setBrand(vehicle.brand);
      setPlate(vehicle.license_plate);
      setDaily(String(vehicle.daily_price));
      setDeposit(String(vehicle.deposit_amount));
      setKm(String(vehicle.included_km_per_day));
      setExtraKm(String(vehicle.extra_km_price));
      setStatus(vehicle.status);
      setShow(vehicle.show_in_showroom);
    } else {
      setKind("catalog");
      const first = FLEET[0];
      setModelKey(first?.id ?? "");
      setColor(first?.defaultPaint ?? "black");
      setPhoto(null);
      setName(first ? `${first.brand} ${first.name}` : "");
      setBrand(first?.brand ?? "");
      setPlate("");
      setDaily(first ? String(first.basePrice) : "");
      setDeposit("");
      setKm("200");
      setExtraKm("");
      setStatus("available");
      setShow(true);
    }
  }, [open, vehicle]);

  const pickModel = (id: string) => {
    const car = FLEET.find((c) => c.id === id);
    if (!car) return;
    setModelKey(id);
    setColor(car.defaultPaint);
    if (!vehicle) {
      setName(`${car.brand} ${car.name}`);
      setBrand(car.brand);
      setDaily(String(car.basePrice));
    }
  };

  const onFile = async (file: File | undefined) => {
    if (!file) return;
    try {
      setPhoto(await compressImageToDataUrl(file));
    } catch {
      setError("Image illisible. Essayez un autre fichier.");
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return setError("Le nom du véhicule est requis.");
    if (kind === "photo" && !photo) return setError("Ajoutez une photo du véhicule.");
    setSaving(true);
    setError(null);
    const err = await onSave({
      name: name.trim(),
      brand: brand.trim(),
      model_3d_key: kind === "catalog" ? modelKey : null,
      default_color: color,
      photo_url: kind === "photo" ? photo : null,
      license_plate: plate.trim().toUpperCase(),
      daily_price: Number(daily) || 0,
      deposit_amount: Number(deposit) || 0,
      included_km_per_day: Math.round(Number(km) || 0),
      extra_km_price: Number(extraKm) || 0,
      status,
      show_in_showroom: show,
    });
    setSaving(false);
    if (err) setError(err);
  };

  return (
    <div
      className={`fixed inset-0 z-50 ${open ? "" : "pointer-events-none"}`}
      aria-hidden={!open}
    >
      <div
        onClick={onClose}
        className={`absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity duration-300 ${
          open ? "opacity-100" : "opacity-0"
        }`}
      />
      <form
        onSubmit={submit}
        className={`absolute right-0 top-0 flex h-dvh w-full flex-col border-l-0 border-white/10 bg-[#050608] transition-transform duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] sm:max-w-[440px] sm:border-l ${
          open ? "translate-x-0" : "translate-x-full"
        }`}
      >
        <div className="flex h-16 shrink-0 items-center justify-between border-b border-white/10 px-4 sm:px-6">
          <h2 className="text-[16px] font-medium text-white sm:text-[15px]">
            {vehicle ? "Modifier le véhicule" : "Ajouter un véhicule"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="-mr-2 flex h-11 w-11 items-center justify-center rounded-full text-white/60 hover:text-white sm:mr-0 sm:h-9 sm:w-9"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto overscroll-contain px-4 py-5 sm:space-y-6 sm:px-6 sm:py-6">
          <div className="grid grid-cols-2 gap-2 rounded-xl border border-white/10 p-1">
            {(
              [
                ["catalog", "Modèle 3D", Box],
                ["photo", "Avec photo", Camera],
              ] as const
            ).map(([k, label, Icon]) => (
              <button
                key={k}
                type="button"
                onClick={() => setKind(k)}
                className={`inline-flex h-11 items-center justify-center gap-2 rounded-lg text-[13px] transition-colors sm:h-9 sm:text-[12px] ${
                  kind === k ? "bg-white font-semibold text-[#050608]" : "text-white/65 hover:text-white"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                {label}
              </button>
            ))}
          </div>

          {kind === "catalog" ? (
            <div className="space-y-4">
              <div className="grid grid-cols-3 gap-2">
                {FLEET.map((car) => (
                  <button
                    key={car.id}
                    type="button"
                    onClick={() => pickModel(car.id)}
                    className={`overflow-hidden rounded-xl border p-2 text-left transition-colors ${
                      modelKey === car.id
                        ? "border-white bg-white/5"
                        : "border-white/10 hover:border-white/30"
                    }`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={car.previewImage} alt={car.name} className="h-14 w-full object-contain" />
                    <span className="mt-1 block truncate text-[11px] text-white/80">{car.name}</span>
                  </button>
                ))}
              </div>
              <div>
                <span className={labelCls}>Couleur par défaut</span>
                <div className="flex items-center gap-3">
                  {PAINT_SWATCHES.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setColor(s.id)}
                      style={{ backgroundColor: s.hex }}
                      aria-label={s.id}
                      className={`h-9 w-9 rounded-full transition-transform sm:h-7 sm:w-7 ${
                        color === s.id
                          ? "scale-110 ring-2 ring-white ring-offset-2 ring-offset-[#050608]"
                          : "ring-1 ring-white/20 opacity-80 hover:opacity-100"
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>
          ) : (
            <div>
              <span className={labelCls}>Photo du véhicule</span>
              <label className="flex h-40 cursor-pointer items-center justify-center overflow-hidden rounded-xl border border-dashed border-white/20 bg-[#0A0C10] text-[12px] text-white/50 hover:border-white/40">
                {photo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={photo} alt="Aperçu" className="h-full w-full object-cover" />
                ) : (
                  <span className="inline-flex items-center gap-2">
                    <Camera className="h-4 w-4" /> Choisir une image
                  </span>
                )}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => onFile(e.target.files?.[0])}
                />
              </label>
            </div>
          )}

          <div className="space-y-4">
            <div>
              <label className={labelCls}>Nom / version</label>
              <input className={inputCls} value={name} onChange={(e) => setName(e.target.value)} placeholder="Porsche 911 Turbo S" />
            </div>
            {kind === "photo" && (
              <div>
                <label className={labelCls}>Marque</label>
                <input className={inputCls} value={brand} onChange={(e) => setBrand(e.target.value)} placeholder="Porsche" />
              </div>
            )}
            <div>
              <label className={labelCls}>Plaque (privée)</label>
              <input className={inputCls} value={plate} onChange={(e) => setPlate(e.target.value)} placeholder="AB-123-CD" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className={labelCls}>Tarif / jour (€)</label>
                <input type="number" min={0} className={inputCls} value={daily} onChange={(e) => setDaily(e.target.value)} />
              </div>
              <div>
                <label className={labelCls}>Caution (€)</label>
                <input type="number" min={0} className={inputCls} value={deposit} onChange={(e) => setDeposit(e.target.value)} />
              </div>
              <div>
                <label className={labelCls}>Km inclus / jour</label>
                <input type="number" min={0} className={inputCls} value={km} onChange={(e) => setKm(e.target.value)} />
              </div>
              <div>
                <label className={labelCls}>Prix km supp. (€)</label>
                <input type="number" min={0} step="0.01" className={inputCls} value={extraKm} onChange={(e) => setExtraKm(e.target.value)} />
              </div>
            </div>
            <div>
              <label className={labelCls}>Statut initial</label>
              <select
                className={inputCls}
                value={status}
                onChange={(e) => setStatus(e.target.value as VehicleStatus)}
              >
                {(Object.keys(STATUS_LABELS) as VehicleStatus[]).map((s) => (
                  <option key={s} value={s}>{STATUS_LABELS[s]}</option>
                ))}
              </select>
            </div>
            <label className="flex cursor-pointer items-center justify-between rounded-lg border border-white/10 px-3 py-3 text-[13px] text-white/85">
              Afficher dans le showroom public
              <input
                type="checkbox"
                checked={show}
                onChange={(e) => setShow(e.target.checked)}
                className="h-4 w-4 accent-white"
              />
            </label>
          </div>

          {error && (
            <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-[12px] text-red-300">
              {error}
            </p>
          )}
        </div>

        <div className="shrink-0 border-t border-white/10 bg-[#050608] p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-white text-[14px] font-semibold text-[#050608] transition-all hover:bg-white/90 active:scale-[0.98] disabled:opacity-50 sm:h-11 sm:text-[13px]"
          >
            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
            {vehicle ? "Enregistrer" : "Ajouter à la flotte"}
          </button>
        </div>
      </form>
    </div>
  );
}
