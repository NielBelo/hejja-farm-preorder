// components/CountdownCard.tsx
"use client";

import { useEffect, useState } from "react";
import { getOrderWindowEnd, getOrderWindowStart } from "@/lib/orderWindow";

type Props = {
  startDate?: string | null;
  endDate?: string | null;
  seasonYear?: number | null;
  seasonName?: string | null;
  /**
   * Ha meg van adva (és az előrendelés nyitva van), a szezonkártya helyett
   * ugyanekkora, élénkzöld felhívó doboz jelenik meg "ELŐRENDELÉS" gombbal.
   */
  onStart?: () => void;
  /** "green": a szezonkártya sötétzöld, animáció nélküli stílusban jelenik meg. */
  variant?: "default" | "green";
};

const SEASON_ADJECTIVES: Record<string, string> = {
  tavasz: "Tavaszi",
  ősz: "Őszi",
  nyár: "Nyári",
  tél: "Téli",
};

function getSeasonAdjective(season?: string | null) {
  const name = season?.trim();
  if (!name) return null;

  return (
    SEASON_ADJECTIVES[name.toLowerCase()] ??
    name.charAt(0).toUpperCase() + name.slice(1)
  );
}

function formatSeasonTitle(year?: number | null, season?: string | null) {
  const adjective = getSeasonAdjective(season);
  if (!year || !adjective) return null;

  return `${year} - ${adjective} szezon`;
}

function formatDate(dateString: string) {
  return new Date(dateString).toLocaleString("hu-HU", {
    timeZone: "Europe/Budapest",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getTimeLeft(targetDate: string | Date) {
  const now = new Date();
  const target = new Date(targetDate);

  const diff = target.getTime() - now.getTime();

  if (diff <= 0) return null;

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor(
    (diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)
  );
  const minutes = Math.floor(
    (diff % (1000 * 60 * 60)) / (1000 * 60)
  );

  return `${days} nap ${hours} óra ${minutes} perc`;
}

// "2026-os": az évszám toldalékát az utolsó számjegy dönti el.
function getYearSuffix(year: number) {
  const suffixes = ["-as", "-es", "-es", "-as", "-es", "-ös", "-os", "-es", "-as", "-es"];
  return suffixes[year % 10];
}

// Az előrendelésből hátralévő idő a felhívó dobozhoz: "8 nap 2 órán át".
function getRemainingText(target: Date) {
  const diff = target.getTime() - Date.now();
  if (diff <= 0) return null;

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.max(1, Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60)));

  if (days > 0 && hours > 0) return `${days} nap ${hours} órán át`;
  if (days > 0) return `${days} napon át`;
  if (hours > 0) return `${hours} órán át`;
  return `${minutes} percen át`;
}

export default function CountdownCard({ startDate, endDate, seasonYear, seasonName, onStart, variant = "default" }: Props) {
  const green = variant === "green";
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const interval = setInterval(() => {
      setNow(new Date());
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  if (!startDate || !endDate) {
    return null;
  }

  const start = getOrderWindowStart(startDate);
  const end = getOrderWindowEnd(endDate);

  if (!start || !end) {
    return null;
  }

  const isBeforeStart = now < start;
  const isActive = now >= start && now <= end;
  const isClosed = now > end;

  const seasonTitle = formatSeasonTitle(seasonYear, seasonName);

  const timeLeft = isBeforeStart
    ? getTimeLeft(start)
    : getTimeLeft(end);

  if (onStart && isActive) {
    const adjective = getSeasonAdjective(seasonName);
    const seasonPhrase =
      seasonYear && adjective
        ? `Előrendelés a ${seasonYear}${getYearSuffix(seasonYear)} ${adjective.toLowerCase()} szezonra`
        : "Előrendelés";
    const remainingText = getRemainingText(end);

    return (
      <div className="promo-shine mt-4 flex flex-col gap-3 rounded-xl border border-[#3F6B31] bg-[#4B7A3B] p-4 text-white shadow-md sm:flex-row sm:items-center sm:justify-between sm:gap-6">
        <div className="text-center sm:text-left">
          <h2 className="text-2xl font-bold">{seasonPhrase}</h2>

          {remainingText && (
            <p className="mt-1 text-lg font-medium text-white/90">
              Még {remainingText} adhatja le rendelését.
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={onStart}
          className="cta-pulse w-full shrink-0 rounded-lg bg-white px-8 py-2.5 text-lg font-extrabold tracking-wide text-[#3F6B31] shadow-lg sm:w-auto"
        >
          ELŐRENDELÉS →
        </button>
      </div>
    );
  }

 return (
  <div className={`mt-4 rounded-xl border p-5 ${green ? "border-[#3F6B31] bg-gradient-to-br from-[#5C8A4A] via-[#4F7F3F] to-[#3F6B31] text-white shadow-lg ring-1 ring-inset ring-white/15" : "border-[#C4B49D] bg-[#FAF8F3] text-gray-700 shadow-sm"}`}>

    {seasonTitle && (
      <h2 className={`mb-4 border-b pb-3 text-center text-xl font-bold ${green ? "border-white/35 text-white drop-shadow-sm" : "border-[#D4CCBE] text-[#8A7355]"}`}>
        {seasonTitle}
      </h2>
    )}

    <div className={`grid grid-cols-1 items-center gap-4 text-lg leading-6 sm:grid-cols-3 sm:gap-0 ${green ? "text-white" : "text-gray-600"}`}>
      <div className="text-center">
        <span className={green ? "font-medium text-white/80" : "font-semibold"}>Előrendelés kezdete:</span>
        <br />
        <span className={green ? "text-xl font-extrabold" : "font-bold"}>{formatDate(start.toISOString())}</span>
      </div>

      <div className={`text-center sm:border-x ${green ? "border-white/35" : "border-[#D4CCBE]"}`}>
        <span className={green ? "font-medium text-white/80" : "font-semibold"}>Előrendelés vége:</span>
        <br />
        <span className={green ? "text-xl font-extrabold" : "font-bold"}>{formatDate(end.toISOString())}</span>
      </div>

      <div className={`text-center font-semibold ${green ? "text-white" : "text-gray-700"}`}>
        {isBeforeStart && (
          <>
            Kezdésig hátralévő idő
            <br />
            <span className={`text-xl font-bold ${green ? "text-white" : "text-[#43852D]"}`}>{timeLeft}</span>
          </>
        )}

        {isActive && (
          <>
            Hátralévő idő
            <br />
            <span className={`text-xl font-bold ${green ? "text-white" : "text-[#43852D]"}`}>{timeLeft}</span>
          </>
        )}

        {isClosed && (
          <>
            Az előrendelés
            <br />
            lezárult.
          </>
        )}
      </div>
    </div>
  </div>
);
}
