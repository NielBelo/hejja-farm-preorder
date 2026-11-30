"use client";

import { useCallback, useEffect, useRef, useState } from "react";

// E-mail előnézet iframe-ben: a magasság a tartalomhoz igazodik, így nincs
// beágyazott görgetősáv, csak az egész oldal görgethető. A saját, generált
// HTML-t jelenítjük meg szkriptek nélkül, ezért az allow-same-origin
// biztonságos, és csak a magasság méréséhez kell.
export default function AutoHeightIframe({
    title,
    html,
    className,
    fallbackHeight = 760,
}: {
    title: string;
    html: string;
    className?: string;
    fallbackHeight?: number;
}) {
    const ref = useRef<HTMLIFrameElement>(null);
    const [height, setHeight] = useState(fallbackHeight);

    const measure = useCallback(() => {
        const doc = ref.current?.contentDocument;
        if (!doc?.documentElement) return;
        const next = Math.ceil(
            Math.max(doc.documentElement.scrollHeight, doc.body?.scrollHeight ?? 0),
        );
        if (next > 0) setHeight(next);
    }, []);

    useEffect(() => {
        // A szélesség változása (ablakméret) átrendezi a sortöréseket.
        window.addEventListener("resize", measure);
        return () => window.removeEventListener("resize", measure);
    }, [measure]);

    return (
        <iframe
            ref={ref}
            title={title}
            srcDoc={html}
            sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
            scrolling="no"
            onLoad={() => {
                measure();
                // A képek és webfontok betöltése után még változhat a magasság.
                const doc = ref.current?.contentDocument;
                doc?.querySelectorAll("img").forEach((img) =>
                    img.addEventListener("load", measure),
                );
                setTimeout(measure, 300);
            }}
            className={className}
            style={{ height, overflow: "hidden" }}
        />
    );
}
