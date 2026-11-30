// Ha nincs aktív előrendelési időszak: az "ELŐRENDELÉS" felhívó dobozzal
// azonos formátumú és színű, középre igazított doboz a tájékoztató üzenettel.
export default function OrderingClosedBox({ nextSeasonLabel }: { nextSeasonLabel?: string | null }) {
    return (
        <div className="mt-4 rounded-xl border border-[#3F6B31] bg-[#4B7A3B] p-5 text-center text-white shadow-md">
            <h2 className="text-2xl font-bold">Jelenleg nincs lehetőség előrendelésre!</h2>
            <p className="mt-2 text-lg font-medium text-white/90">
                {nextSeasonLabel
                    ? `A következő szezon (${nextSeasonLabel}) nyitásáról e-mailben értesítjük Önt.`
                    : "A következő előrendelési lehetőségről e-mailben értesítjük Önt."}{" "}
                A korábbi rendeléseit az Előzmények oldalon tudja visszanézni.
            </p>
        </div>
    );
}
