import { getOrderWindowEnd, getOrderWindowStart } from "@/lib/orderWindow";

type SeasonRow = {
    year: number;
    season: string;
    time_window_end: string | null;
    time_window_start?: string | null;
};

// A szezonok évszak-sorrendje egy éven belül (a season_parameters.season
// szabad szöveg, az ismert értékek: Tavasz, Ősz).
const SEASON_ORDER = ["tavasz", "ősz"] as const;

type SeasonSlot = { year: number; index: number };

const toIndex = (season: string) => {
    const index = SEASON_ORDER.indexOf(season.trim().toLowerCase() as (typeof SEASON_ORDER)[number]);
    return index === -1 ? null : index;
};

const compare = (a: SeasonSlot, b: SeasonSlot) => a.year - b.year || a.index - b.index;

const successor = ({ year, index }: SeasonSlot): SeasonSlot =>
    index + 1 < SEASON_ORDER.length ? { year, index: index + 1 } : { year: year + 1, index: 0 };

// Az aktuális naptári időszak: január-július tavasz, augusztus-december ősz
// (Europe/Budapest szerint).
function currentSlot(now: Date): SeasonSlot {
    const parts = new Intl.DateTimeFormat("en-CA", {
        year: "numeric",
        month: "numeric",
        timeZone: "Europe/Budapest",
    }).formatToParts(now);
    const year = Number(parts.find((part) => part.type === "year")?.value);
    const month = Number(parts.find((part) => part.type === "month")?.value);

    return { year, index: month <= 7 ? 0 : 1 };
}

const format = ({ year, index }: SeasonSlot) => `${year} ${SEASON_ORDER[index]}`;

/**
 * A következő előrendelési szezon ("2027 tavasz"), a nem törölt szezonok és
 * az aktuális dátum alapján:
 * - ha van még le nem zárult szezon (pl. a következő, már felvett), a
 *   legkorábbi ilyen az;
 * - különben a legutóbbi lezárt szezon utáni évszak, ami nem esik a múltba.
 * Ha a szezonokból nem állapítható meg (nincs szezon, ismeretlen évszak),
 * null.
 */
export function getNextSeasonLabel(seasons: SeasonRow[], now = new Date()): string | null {
    const present = currentSlot(now);
    const known = seasons
        .map((row) => {
            const index = toIndex(row.season);
            if (index === null) return null;

            const slot = { year: row.year, index };
            const end = getOrderWindowEnd(row.time_window_end);
            const start = getOrderWindowStart(row.time_window_start);
            // Lezárt: az évszaka múltbeli, az ablaka lejárt, vagy a mai
            // időszakra eső szezon ablaka már elkezdődött (vagy nincs
            // kezdete) - egy jelenlegi, már nyitott/inaktivált szezon nem
            // lehet a "következő". Csak a még meg nem nyílt szezon az.
            const closed =
                compare(slot, present) < 0 ||
                (end !== null && end < now) ||
                (compare(slot, present) === 0 && !(start !== null && start > now));
            return { slot, closed };
        })
        .filter((row): row is { slot: SeasonSlot; closed: boolean } => row !== null);

    const upcoming = known
        .filter((row) => !row.closed)
        .map((row) => row.slot)
        .sort(compare)[0];
    if (upcoming) return format(upcoming);

    const latestClosed = known.map((row) => row.slot).sort(compare).at(-1);
    if (!latestClosed) return null;

    let next = successor(latestClosed);
    while (compare(next, present) < 0) next = successor(next);

    return format(next);
}
