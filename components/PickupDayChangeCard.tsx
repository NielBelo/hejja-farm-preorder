"use client";

import {
    ChevronDownIcon,
    ChevronRightIcon,
} from "@heroicons/react/24/outline";
import PickupDaySelector from "@/components/PickupDaySelector";
import type { PickupDay } from "@/lib/usePickupDayChange";

function getStockStatus(availableStock: number) {
    if (availableStock <= 0) {
        return {
            text: "Előrendelés betelt!",
            iconClass: "text-[#C83D3D]",
        };
    }

    if (availableStock <= 30) {
        return {
            text: `Már csak ${availableStock} db csirke elérhető!`,
            iconClass: "text-[#B57418]",
        };
    }

    return {
        text: "Még több, mint 30 db csirke elérhető!",
        iconClass: "text-[rgb(67,133,45)]",
    };
}

// Az "Átvételi nap módosítása" összecsukható kártya. Az Előzmények oldal és az admin rendelésszerkesztés
// is ugyanezt a megjelenést és viselkedést használja.
export default function PickupDayChangeCard({
    isOpen,
    onToggle,
    pickupDaysForPicker,
    selectedPickupDayId,
    pickupDayForDisplay,
    onSelectPickupDay,
    seasonStartDate,
    seasonEndDate,
    bypassWindow = false,
}: {
    isOpen: boolean;
    onToggle: () => void;
    pickupDaysForPicker: PickupDay[];
    selectedPickupDayId: number;
    pickupDayForDisplay?: PickupDay;
    onSelectPickupDay: (day: PickupDay) => void;
    seasonStartDate?: string | null;
    seasonEndDate?: string | null;
    bypassWindow?: boolean;
}) {
    const stockStatus = getStockStatus(
        pickupDayForDisplay?.available_stock ?? 0
    );

    return (
        <>
            {/* Átvételi nap módosítása - önálló rendelési beállítás, nem tétel */}
            <div className="mb-4 overflow-hidden rounded-xl border border-[rgb(138,115,85)] bg-white">
                <div
                    role="button"
                    tabIndex={0}
                    onClick={onToggle}
                    onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                            event.preventDefault();
                            onToggle();
                        }
                    }}
                    className={`
        relative flex cursor-pointer items-center justify-center gap-2 px-10 py-3
        ${isOpen ? "border-b border-[rgba(138,115,85,0.25)]" : ""}
        text-gray-700 transition hover:bg-[rgba(138,115,85,0.06)]
    `}
                >
                    <div className="text-center">
                        <span className="block text-lg font-semibold">
                            Átvételi nap módosítása
                        </span>

                        {pickupDayForDisplay && (
                            <span className="mt-1 inline-block rounded-md bg-[#E0EED4] px-2.5 py-1 text-base font-normal text-[#477D35]">
                                Jelenlegi választás:{" "}
                                <span className="font-semibold">
                                    {new Intl.DateTimeFormat("hu-HU", {
                                        month: "long",
                                        day: "numeric",
                                    }).format(new Date(pickupDayForDisplay.pickup_date))}
                                </span>
                                {" "}- <span className={stockStatus.iconClass}>{stockStatus.text}</span>
                            </span>
                        )}
                    </div>

                    <span className="absolute right-4">
                        {isOpen ? (
                            <ChevronDownIcon className="h-5 w-5 shrink-0 text-gray-400" />
                        ) : (
                            <ChevronRightIcon className="h-5 w-5 shrink-0 text-gray-400" />
                        )}
                    </span>
                </div>

                {isOpen && (
                    <div className="bg-white p-4">
                        <PickupDaySelector
                            startDate={seasonStartDate}
                            endDate={seasonEndDate}
                            pickupDays={pickupDaysForPicker}
                            selectedPickupDayId={selectedPickupDayId}
                            onSelectPickupDay={onSelectPickupDay}
                            bypassWindow={bypassWindow}
                        />
                    </div>
                )}
            </div>
        </>
    );
}
