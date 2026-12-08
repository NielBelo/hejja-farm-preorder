import { getRequiredQuantity } from "@/lib/orderQuantity";
import { fitItemsToSizeAvailability, type SizeAvailability, type SizeShortage } from "@/lib/sizeAvailability";
import { normalizeSizePreference, SIZE_PREFERENCES } from "@/lib/sizePreferences";

// Átvételi nap váltásának közös szabályai: új rendelés, leadott rendelés
// módosítása és admin szerkesztés is ezt használja.

type ChangeItem = {
    selectedProductId: number | null;
    quantity: number;
    touched: boolean;
    selectedNote: string;
};

export type PickupDayChangePlan<T> =
    /** A tételek változatlanul átkerülnek. */
    | { type: "move" }
    /** Az új napon nincs elég készlet: minden tétel törlődik. */
    | { type: "clear"; items: T[] }
    /** A méretkeret miatt tételek csökkennek vagy kimaradnak. */
    | { type: "fit"; items: T[]; reducedCount: number; removedCount: number; shortages: SizeShortage[] };

export function planPickupDayChange<T extends ChangeItem>(
    items: T[],
    availableStock: number | null,
    sizeAvailability: SizeAvailability | null,
): PickupDayChangePlan<T> {
    if (getRequiredQuantity(items) > (availableStock ?? 0)) {
        return { type: "clear", items: [] };
    }

    const fit = fitItemsToSizeAvailability(items, sizeAvailability);

    return fit.changed
        ? {
              type: "fit",
              items: fit.items,
              reducedCount: fit.reducedCount,
              removedCount: fit.removedCount,
              shortages: fit.shortages,
          }
        : { type: "move" };
}

export type SizeAvailabilityRow = {
    pickup_day_id: number;
    small_remaining: number | null;
    large_remaining: number | null;
};

/**
 * Egy nap méretkerete egy már leadott rendelés szerkesztésekor: a rendelés
 * saját tételei is foglalják a keretet, ezért az eredeti napján visszaadódnak.
 * null = az adott napon nincs korlát.
 */
export function getSizeAvailabilityForDay(
    rows: SizeAvailabilityRow[],
    dayId: number,
    orderDayId: number,
    savedItems: { quantity: number; size_preference: string | null }[],
): SizeAvailability | null {
    const row = rows.find((entry) => entry.pickup_day_id === dayId);
    if (!row) return null;

    const own = (size: string) =>
        dayId !== orderDayId
            ? 0
            : savedItems.reduce(
                  (sum, item) => (normalizeSizePreference(item.size_preference) === size ? sum + item.quantity : sum),
                  0,
              );

    return {
        small: row.small_remaining === null ? null : row.small_remaining + own(SIZE_PREFERENCES[1]),
        large: row.large_remaining === null ? null : row.large_remaining + own(SIZE_PREFERENCES[2]),
    };
}
