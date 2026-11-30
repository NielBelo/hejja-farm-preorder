"use client";

import OrderingClosedBox from "@/components/OrderingClosedBox";
import { ArchiveBoxIcon } from "@heroicons/react/24/outline";
import GuidedHeading from "@/components/GuidedHeading";
import { isWithinOrderWindow, useOrderWindow } from "@/lib/useOrderWindow";

type PickupDay = {
    id: number;
    year: number;
    season: number;
    serial_number: number;
    pickup_date: string;
    planned_stock: number | null;
    available_stock: number | null;
    _group: number;
    is_active: boolean;
};

export default function PickupDaySelector({
    pickupDays,
    selectedPickupDayId,
    onSelectPickupDay,
    startDate,
    endDate,
    bypassWindow = false,
    guided = false,
    nextSeasonLabel,
}: {
    /** Új előrendelésnél a lépés-utasítás kiemelt, kész állapotban pipás. */
    guided?: boolean;
    /** A zárt időszak dobozában kiírt következő szezon (pl. "2027 tavasz"). */
    nextSeasonLabel?: string | null;
    pickupDays: PickupDay[];
    selectedPickupDayId: number | null;
    onSelectPickupDay: (day: PickupDay) => void;
    startDate?: string | null;
    endDate?: string | null;
    // Admin szerkesztésnél a rendelési időablak nem korlátozza a módosítást,
    // ugyanúgy, ahogy a tételek szerkesztése sem admin esetén.
    bypassWindow?: boolean;
}) {
    const isWindowOpen = useOrderWindow(startDate, endDate);
    const isOrderingOpen = bypassWindow || isWindowOpen;
    const displayedPickupDays = [...pickupDays]
        .sort(
            (first, second) =>
                new Date(first.pickup_date).getTime() -
                new Date(second.pickup_date).getTime()
        )
        .slice(0, 5);

    const getStatus = (availableStock: number) => {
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
    };

    const formatMonth = (date: string) =>
        new Intl.DateTimeFormat("hu-HU", {
            month: "long",
        }).format(new Date(date));

    const formatDay = (date: string) =>
        new Intl.DateTimeFormat("hu-HU", {
            day: "numeric",
        }).format(new Date(date));

    const formatWeekday = (date: string) =>
        new Intl.DateTimeFormat("hu-HU", {
            weekday: "long",
        }).format(new Date(date));

    if (!isOrderingOpen) {
        return <OrderingClosedBox nextSeasonLabel={nextSeasonLabel} />;
    }

    return (
        <section data-guide-section className="mt-4 scroll-mt-24 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
            <GuidedHeading
                as="h2"
                guided={guided}
                active={selectedPickupDayId === null}
                done={selectedPickupDayId !== null}
                marginClass=""
                hint="Válassza ki azt a napot, amelyen a legkényelmesebben át tudja venni a rendelését."
            >
                Válasszon átvételi napot!
            </GuidedHeading>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-5">
                {displayedPickupDays.map((day) => {
                    const selected = selectedPickupDayId === day.id;
                    const status = getStatus(day.available_stock ?? 0);
                    const isFull = (day.available_stock ?? 0) <= 0;
                    const cardBorderClass = isFull
                        ? "border-[#C83D3D]"
                        : selected
                        ? "border-[rgb(67,133,45)]"
                        : "border-[rgb(212,204,190)]";

                    return (
                        <button
                            key={day.id}
                            disabled={isFull}
                            type="button"
                            onClick={() => {
                                if (bypassWindow || isWithinOrderWindow(startDate, endDate)) {
                                    onSelectPickupDay(day);
                                }
                            }}
                            className={`
                                relative flex h-[178px] flex-col items-center justify-start rounded-xl px-3 pt-3 pb-2 text-center transition-all
                                ${
                                    isFull
                                        ? `border-2 ${cardBorderClass}`
                                        : selected
                                        ? `border-2 ${cardBorderClass} bg-[#E0EED4] shadow-md`
                                        : `border-2 ${cardBorderClass} hover:scale-103 hover:bg-gray-50`
                                }
                                ${isFull ? "cursor-not-allowed" : ""}
                            `}
                        >
                            <ArchiveBoxIcon
                                className={`h-10 w-10 shrink-0 ${status.iconClass}`}
                            />

                            <p className="mt-1 whitespace-nowrap text-xl font-bold leading-7 text-gray-700">
                                {formatMonth(day.pickup_date)} {formatDay(day.pickup_date)}.
                            </p>

                            <p className="text-base font-semibold capitalize text-gray-600">
                                {formatWeekday(day.pickup_date)}
                            </p>

                            <div className="mx-auto mt-2 w-4/5 border-t-2 border-black" />

                            <p className={`mt-2 min-h-10 shrink-0 text-center text-base font-medium leading-5 ${status.iconClass}`}>
                                {status.text}
                            </p>
                        </button>
                    );
                })}
            </div>
        </section>
    );
}
