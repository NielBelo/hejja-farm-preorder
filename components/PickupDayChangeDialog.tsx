"use client";

import type { PickupDayChangePlan } from "@/lib/pickupDayChange";

// Megnevezi, melyik méretből mennyi rendelhető, és mi történik a tételekkel.
function getSizeWarning(plan: Extract<PickupDayChangePlan<unknown>, { type: "fit" }>) {
    const shortages = plan.shortages
        .map(({ size, available }) => {
            const name = size === "small" ? "kisebb méretű" : "nagyobb méretű";
            return available > 0
                ? `${name} csirkéből már csak ${available} db rendelhető`
                : `${name} csirke már nem rendelhető`;
        })
        .join(", és ");

    const changes = [
        plan.reducedCount > 0 ? `${plan.reducedCount} tétel mennyisége csökken` : null,
        plan.removedCount > 0 ? `${plan.removedCount} tétel kimarad a rendelésből` : null,
    ]
        .filter(Boolean)
        .join(", ");

    return `Ezen a napon ${shortages}. Ha folytatja, ${changes}.`;
}

// Minden átvételinap-váltáskor megjelenő megerősítő ablak. Ha a váltás a
// tételeket is érinti (készlet vagy méretkeret), ugyanitt figyelmeztet.
export default function PickupDayChangeDialog({
    pickupDate,
    plan,
    onConfirm,
    onCancel,
}: {
    pickupDate: string;
    plan: PickupDayChangePlan<unknown>;
    onConfirm: () => void;
    onCancel: () => void;
}) {
    const dateLabel = new Intl.DateTimeFormat("hu-HU", { month: "long", day: "numeric" }).format(
        new Date(pickupDate)
    );

    const warning =
        plan.type === "clear"
            ? "Ezen a napon nincs elég készlet a megadott mennyiséghez. Ha folytatja, a tételek törlődnek, és újra fel kell venni őket."
            : plan.type === "fit"
              ? getSizeWarning(plan)
              : null;

    const confirmLabel =
        plan.type === "clear"
            ? "Váltás, tételek törlése"
            : plan.type === "fit"
              ? "Váltás a módosításokkal"
              : "Áthelyezem";

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
            <div
                role="dialog"
                aria-modal="true"
                aria-labelledby="pickup-day-change-title"
                className="w-full max-w-lg rounded-xl bg-white p-8 text-center shadow-xl"
            >
                <h2 id="pickup-day-change-title" className="text-2xl font-semibold text-gray-800">
                    Átvételi nap módosítása
                </h2>

                <p className="mt-4 text-lg leading-7 text-gray-600">
                    {plan.type === "clear" ? (
                        <>
                            A kiválasztott átvételi nap:{" "}
                        </>
                    ) : (
                        <>
                            A rendelés <strong>minden tétele</strong> a kiválasztott napra kerül:{" "}
                        </>
                    )}
                    <strong>{dateLabel}</strong>
                </p>

                <p className="mt-2 text-lg leading-7 text-gray-600">
                    Másik napra is szeretne rendelni? Előbb fejezze be ezt a rendelést, majd adjon le egy újat a másik napra.
                </p>

                {warning && (
                    <p className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-base leading-6 text-amber-800">
                        {warning}
                    </p>
                )}

                <div className="mt-8 flex flex-wrap justify-center gap-3">
                    <button
                        type="button"
                        onClick={onCancel}
                        className="rounded-lg border border-gray-300 px-5 py-3 text-base font-semibold text-gray-700 hover:bg-gray-100"
                    >
                        Mégse
                    </button>

                    <button
                        type="button"
                        onClick={onConfirm}
                        className="rounded-lg bg-[rgb(67,133,45)] px-5 py-3 text-base font-semibold text-white hover:brightness-95"
                    >
                        {confirmLabel}
                    </button>
                </div>
            </div>
        </div>
    );
}
