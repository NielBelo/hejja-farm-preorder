// Vezetett előrendelés: az éppen aktív lépés szakaszát (utasítás + választási
// opciók) a képernyő közepére görgeti. Az oldal alján a böngésző magától
// korlátoz, ha nincs elég hely a középre tájoláshoz. Ha a szakasz magasabb a
// látható területnél, a tetejére görget, hogy az utasítás ne csússzon ki.
export function scrollToActiveGuideStep(): boolean {
    if (typeof document === "undefined") return false;

    const heading = document.querySelector<HTMLElement>('[data-guide-active="true"]');
    if (!heading) return false;

    const section = heading.closest<HTMLElement>("[data-guide-section]") ?? heading;
    const tooTall = section.getBoundingClientRect().height > window.innerHeight * 0.85;

    section.scrollIntoView({ behavior: "smooth", block: tooTall ? "start" : "center" });
    return true;
}
