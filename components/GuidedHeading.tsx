import { CheckCircleIcon } from "@heroicons/react/24/solid";
import type { ReactNode } from "react";

// A vezetett előrendelés egyetlen, közös lépés-utasítása: az aktív lépés
// kiemelt hátterű, időnként végigfut rajta egy fény; a kész lépés mellett
// pipa jelenik meg. Vezetés nélkül (guided = false) egyszerű címsor, így a
// szerkesztő nézetek kinézete változatlan.
export default function GuidedHeading({
    as: Tag = "h3",
    guided,
    active = false,
    done = false,
    className = "text-center text-xl font-semibold text-gray-700",
    marginClass = "mb-4",
    hint,
    children,
}: {
    as?: "h2" | "h3";
    guided: boolean;
    active?: boolean;
    done?: boolean;
    className?: string;
    marginClass?: string;
    /** Kisebb betűs magyarázat az utasítás alatt; csak a még kitöltendő (aktív) lépésnél látszik. */
    hint?: string;
    children: ReactNode;
}) {
    if (!guided) {
        return <Tag className={`${className} ${marginClass}`}>{children}</Tag>;
    }

    return (
        <div
            data-guide-active={active ? "true" : undefined}
            className={`guide-step px-4 py-2 ${marginClass} ${active ? "guide-step-active" : done ? "guide-step-done" : ""}`}
        >
            <Tag className={`relative flex items-center justify-center gap-2 ${className}`}>
                <span>{children}</span>
                {done && (
                    <CheckCircleIcon
                        aria-label="Kész"
                        role="img"
                        className="h-7 w-7 shrink-0 text-[rgb(67,133,45)]"
                    />
                )}
            </Tag>
            {active && hint && (
                <p className="mt-1 text-center text-sm font-normal leading-snug text-gray-600 sm:text-base">
                    {hint}
                </p>
            )}
        </div>
    );
}
