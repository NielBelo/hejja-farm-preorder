"use client";

import { useState } from "react";
import { planPickupDayChange, type PickupDayChangePlan } from "@/lib/pickupDayChange";
import type { SizeAvailability } from "@/lib/sizeAvailability";

export type PickupDay = {
    id: number;
    year: number;
    season: number;
    season_parameter_id?: number | null;
    serial_number: number;
    pickup_date: string;
    planned_stock: number | null;
    available_stock: number | null;
    _group: number;
    is_active: boolean;
};

// A rendelés szerkesztésekor megjelenő "Átvételi nap módosítása" kártya
// közös állapot- és logikakezelése. Az Előzmények oldalon bevezetett
// viselkedést használja fel az admin rendelésszerkesztés is.
export function usePickupDayChange<
    T extends { selectedProductId: number | null; quantity: number; touched: boolean; selectedNote: string },
>({
    pickupDayId,
    pickupDays,
    originalQuantity,
}: {
    pickupDayId: number;
    pickupDays: PickupDay[];
    originalQuantity: number;
}) {
    const [selectedPickupDayId, setSelectedPickupDayId] = useState(pickupDayId);
    const [pickupDayCardOpen, setPickupDayCardOpen] = useState(false);
    const [collapseAllSignal, setCollapseAllSignal] = useState(0);
    const [pendingChange, setPendingChange] = useState<{
        day: PickupDay;
        plan: PickupDayChangePlan<T>;
    } | null>(null);
    // Napváltáskor törölt vagy a méretkerethez igazított tételek (null = a
    // szerkesztő az eredeti tételekből indul).
    const [adjustedItems, setAdjustedItems] = useState<T[] | null>(null);

    // A jelenleg foglalt napnál a rendelés saját mennyiségét vissza kell adni
    // a készlethez, enélkül a saját napja tűnne tévesen betelt(ebb)nek.
    const pickupDaysForPicker = pickupDays.map((day) =>
        day.id === pickupDayId
            ? { ...day, available_stock: (day.available_stock ?? 0) + originalQuantity }
            : day
    );

    const pickupDayForDisplay = pickupDaysForPicker.find(
        (day) => day.id === selectedPickupDayId
    );

    const handleTogglePickupDayCard = () => {
        if (!pickupDayCardOpen) {
            setCollapseAllSignal((n) => n + 1);
        }

        setPickupDayCardOpen((open) => !open);
    };

    const closePickupDayCard = () => setPickupDayCardOpen(false);

    // Minden napváltás megerősítést kér; a váltás csak ez után történik meg.
    const requestPickupDayChange = (
        day: PickupDay,
        items: T[],
        sizeAvailability: SizeAvailability | null,
    ) => {
        if (day.id === selectedPickupDayId) return;

        setPendingChange({
            day,
            plan: planPickupDayChange(items, day.available_stock, sizeAvailability),
        });
    };

    const confirmPickupDayChange = () => {
        if (!pendingChange) return;

        setSelectedPickupDayId(pendingChange.day.id);
        if (pendingChange.plan.type !== "move") {
            setAdjustedItems(pendingChange.plan.items);
        }
        setPendingChange(null);
    };

    const cancelPickupDayChange = () => setPendingChange(null);

    const reset = () => {
        setSelectedPickupDayId(pickupDayId);
        setPickupDayCardOpen(false);
        setPendingChange(null);
        setAdjustedItems(null);
    };

    return {
        selectedPickupDayId,
        pickupDayCardOpen,
        collapseAllSignal,
        pendingChange,
        adjustedItems,
        pickupDaysForPicker,
        pickupDayForDisplay,
        pickupDayChanged: selectedPickupDayId !== pickupDayId,
        handleTogglePickupDayCard,
        requestPickupDayChange,
        confirmPickupDayChange,
        cancelPickupDayChange,
        closePickupDayCard,
        reset,
    };
}
