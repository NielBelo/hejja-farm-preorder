import { createClient } from "@/lib/supabase/server";
import OrderActions from "@/components/OrderActions";
import { OrderActionsManager } from "@/components/OrderActionsManager";
import EditableOrderCard from "@/components/EditableOrderCard";
import CountdownCard from "@/components/CountdownCard";
import CustomerFooter from "@/components/CustomerFooter";
import Image from "next/image";
import { getPickupDateStatus } from "@/lib/pickupDateStatus";
import { isOrderInActiveSeason } from "@/lib/orderHistoryAccess";



type OrderItem = {
  id: number;
  product_id: number;
  package_id: number;
  quantity: number;
  note: string | null;
  size_preference: string | null;

  products: {
    id: number;
    name: string;
  } | null;

  packages: {
    id: number;
    name: string;
  } | null;
};

type Order = {
  id: number;
  public_order_number: string;
  status: string;
  created_at: string;
  pickup_day_id: number;
  season_parameter_id: number;
  current_version_id: number;
  pickup_days: {
    id: number;
    pickup_date: string;
    available_stock: number | null;
    is_active: boolean;
    kind: "normal" | "dunavecse";
  } | null;
  current_version: {
    id: number;
    version_number: number;
    order_items: OrderItem[];
  } | null;
};

type PickupDay = {
  id: number;
  year: number;
  season: number;
  serial_number: number;
  pickup_date: string;
  planned_stock: number;
  available_stock: number;
  _group: number;
  is_active: boolean;
};

function formatDate(date: string) {
  return new Intl.DateTimeFormat("hu-HU", {
    year: "numeric",
    month: "long",
    day: "numeric",
  }).format(new Date(date));
}

export default async function HistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ focusOrder?: string | string[] }>;
}) {
  const supabase = await createClient();
  const rawFocusOrder = (await searchParams).focusOrder;
  const focusOrderValue = Array.isArray(rawFocusOrder)
    ? rawFocusOrder[0]
    : rawFocusOrder;
  const focusedOrderId = focusOrderValue && /^\d+$/.test(focusOrderValue)
    ? Number(focusOrderValue)
    : null;

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return null;
  }

  const { data: season } = await supabase
    .from("season_parameters")
    .select("*")
    .eq("is_active", true)
    .single();

  const { data, error } = await supabase
    .from("orders")
    .select(`
            id,
            public_order_number,
            status,
            created_at,
            pickup_day_id,
            season_parameter_id,
            current_version_id,

            pickup_days (
    id,
    pickup_date,
    available_stock,
    is_active,
    kind
),
            current_version:order_versions!orders_current_version_id_fkey (
                id,
                version_number,

                order_items (
    id,
    product_id,
    package_id,
    quantity,
    note,
    size_preference,

    products (
                        id,
                        name
                    ),

                    packages (
                        id,
                        name
                    )
                )
            )
        `)
    .eq("user_id", user.id)
    .neq("status", "cancelled")
    .is("archived_at", null)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("History query error:", error);

    return (
      <div className="mx-auto max-w-4xl px-4 py-8">
        <p className="text-base text-red-600">
          Hiba történt a rendelések betöltése közben.
        </p>
      </div>
    );
  }

  const { data: products } = await supabase
    .from("products")
    .select("id, name, description, image_url")
    .order("id");

  const { data: packages } = await supabase
    .from("packages")
    .select("id, name, description")
    .order("id");

  // A DUNAVECSE technikai nap sosem szerepelhet az "Átvételi nap módosítása"
  // napválasztóban - sem normál, sem DUNAVECSE rendelésnél nem lehet erre
  // átváltani (lásd components/OrderActions.tsx).
  const { data: rawPickupDays } = await supabase
    .from("pickup_days")
    .select("*")
    .eq("is_active", true)
    .eq("kind", "normal")
    .eq("season_parameter_id", season?.id ?? -1)
    .order("_group")
    .order("serial_number");

  // Naponként a még rendelhető kisebb/nagyobb méretű csirkék, és az aktív
  // szezon termékenkénti árai (Ft/kg) a rendelés szerkesztőjéhez.
  const { data: sizeAvailabilityRows } = await supabase.rpc("get_pickup_day_size_availability");
  const { data: priceRows } = await supabase
    .from("season_product_prices")
    .select("product_id, price")
    .eq("season_parameter_id", season?.id ?? -1);
  const productPrices = Object.fromEntries(
    (priceRows ?? []).map((row) => [row.product_id as number, row.price as number])
  );

  const orders = (data ?? []) as unknown as Order[];

  // A rendelések megtekintésénél a rendelés saját szezonjának árai (Ft/kg).
  const orderSeasonIds = [...new Set(orders.map((order) => order.season_parameter_id))];
  const { data: orderPriceRows } = orderSeasonIds.length
    ? await supabase
        .from("season_product_prices")
        .select("season_parameter_id, product_id, price")
        .in("season_parameter_id", orderSeasonIds)
    : { data: [] };
  const pricesBySeason = new Map<number, Map<number, number>>();
  for (const row of orderPriceRows ?? []) {
    const seasonId = row.season_parameter_id as number;
    if (!pricesBySeason.has(seasonId)) pricesBySeason.set(seasonId, new Map());
    pricesBySeason.get(seasonId)!.set(row.product_id as number, row.price as number);
  }

  const pickupDays = (rawPickupDays ?? []) as unknown as PickupDay[];

  const { data: historyPic } = await supabase
    .from("page_contents")
    .select("image_url")
    .eq("key", "history_pic")
    .single();

  

  return (
    <>
    <main className="mx-auto mt-4 w-full max-w-5xl">
      {/* Tájékoztató rész */}
      <div className="mt-4 mb-6 w-full">
        <div className="flex flex-col gap-8 md:flex-row md:items-center">

          {/* Kép */}
          {historyPic?.image_url && (
            <div className="relative w-full shrink-0 overflow-hidden rounded-xl md:w-[380px] aspect-[4/3]">
              <Image
                src={historyPic.image_url}
                alt="Csirkék a Héjja-farmon"
                fill
                className="object-cover"
                priority
              />
            </div>
          )}

          {/* Tájékoztató felsorolás */}
          <div className="flex-1 md:pl-6">
            <ul className="text-lg leading-7 text-gray-600">

              <li className="flex items-start gap-3">
                <span className="mt-[11px] h-1.5 w-1.5 shrink-0 bg-gray-600" />

                <span>
                  Itt tekintheti át aktuális és korábbi
                  előrendeléseit, beleértve a még teljesítésre
                  váró és a már teljesített rendeléseket is.
                </span>
              </li>

              <li className="flex items-start gap-3">
                <span className="mt-[11px] h-1.5 w-1.5 shrink-0 bg-gray-600" />

                <span>
                  A rendelési időszak végéig lehetősége van
                  előrendelése módosítására vagy lemondására.
                </span>
              </li>

              <li className="flex items-start gap-3">
                <span className="mt-[11px] h-1.5 w-1.5 shrink-0 bg-gray-600" />

                <span>
                  Módosításkor megváltoztathatja a rendelési
                  tételek termékét, mennyiségét, csomagolását
                  és egyéb részleteit, valamint új tételt is
                  hozzáadhat. A változtatások a „Módosítás
                  mentése” gombbal válnak véglegessé.
                </span>
              </li>

              <li className="flex items-start gap-3">
                <span className="mt-[11px] h-1.5 w-1.5 shrink-0 bg-gray-600" />

                <span>
                  Módosításkor az átvételi napot is
                  megváltoztathatja, ha az új napon elegendő
                  készlet áll rendelkezésre a rendeléséhez.
                </span>
              </li>

            </ul>
          </div>

        </div>
      </div>
      {/* Rendelési időszak */}
      {season && (
        <div className="mb-10">
          <CountdownCard
            startDate={season?.time_window_start}
            endDate={season?.time_window_end}
            seasonYear={season?.year}
            seasonName={season?.season}
            variant="green"
          />
        </div>
      )}

      {/* Rendelési előzmények elválasztó */}
      <div className="mx-auto mt-4 mb-4 flex w-full max-w-4xl items-center gap-4">
        <div className="h-[1.5px] flex-1 bg-[#D4CCBE]" />

        <h2 className="shrink-0 text-xl font-semibold tracking-wider text-[#8A7355]">
          RENDELÉSI ELŐZMÉNYEK
        </h2>

        <div className="h-[1.5px] flex-1 bg-[#D4CCBE]" />
      </div>


      <OrderActionsManager>
        {orders.length === 0 ? (
          <div className="rounded-xl border border-gray-200 bg-white p-8 text-center">
            <p className="text-base text-gray-500">
              Még nincs korábbi rendelése.
            </p>
          </div>
        ) : (
          <div className="space-y-5">
            {orders.map((order) => {
              const pickupDate = order.pickup_days?.pickup_date;

              const isCurrent =
                !!pickupDate &&
                getPickupDateStatus(pickupDate) === "current";

              const items =
                order.current_version?.order_items ?? [];

              const totalQuantity = items.reduce(
                (sum, item) => sum + item.quantity,
                0
              );

              return (
                <EditableOrderCard
                  key={order.id}
                  orderId={order.id}
                  focusOnMount={order.id === focusedOrderId}
                >
                  {/* Fejléc */}
                  <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-4 pb-2">

                    {/* Átvételi nap - bal oldal */}
                    <span className="inline-block rounded-md bg-[#E8DFD0] px-2.5 py-1 text-lg font-semibold text-[#604D35]">
                      Átvétel:{" "}
                      {pickupDate ? formatDate(pickupDate) : "Nincs megadva"}
                    </span>

                    {/* Aktualitás - jobb oldal */}
                    <div className="flex items-center gap-3">
                      <span
                        className={`
        h-2.5 w-2.5 rounded-full
        ${isCurrent
                            ? "bg-[#43852D]"
                            : "bg-[#737B80]"
                          }
      `}
                      />

                      <span
                        className={`
        text-base font-semibold uppercase tracking-wide
        ${isCurrent
                            ? "text-[#43852D]"
                            : "text-[#737B80]"
                          }
      `}
                      >
                        {isCurrent ? "Aktuális" : "Teljesített"}
                      </span>
                    </div>

                  </div>

                  {/* Tartalom */}
                  <div className="px-5 pb-4 pt-1">

                    {/* Rendelési dátumok */}
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-b-4 border-double border-gray-200 pb-2">


                      <div className="flex items-baseline gap-2 text-base">
                        <span className="text-gray-500">
                          Rendelés kelte:
                        </span>

                        <span className="text-gray-700">
                          {formatDate(order.created_at)}
                        </span>
                      </div>


                      <div className="flex items-baseline gap-2">
                        <span className="text-base text-gray-500">
                          Rendelési azonosító:
                        </span>

                        <span className="text-base text-gray-700">
                          {order.public_order_number}
                        </span>
                      </div>
                    </div>

                    {/* Tételek */}
                    <div className="grid gap-3 sm:grid-cols-2">
                      {items.map((item, index) => (
                        <div
                          key={item.id}
                          className="rounded-lg border border-[rgba(138,115,85,0.35)] bg-[rgba(138,115,85,0.07)] p-3 text-base text-gray-700"
                        >
                          {/* 1. sor: termék + mennyiség */}
                          <p className="text-lg font-semibold text-[rgb(84,70,52)]">
                            {index + 1}. tétel: {item.products?.name ?? "Ismeretlen termék"}
                          </p>

                          {/* 2. sor: részletek */}
                          <p className="mt-1 text-base">
                            {item.quantity} db · {item.packages?.name ?? "Nincs csomagolás"}
                            {item.size_preference && <> · {item.size_preference}</>}
                            {item.note && <> · Megjegyzés: {item.note}</>}
                          </p>

                          {/* 3. sor: kilogrammonkénti ár */}
                          {pricesBySeason.get(order.season_parameter_id)?.get(item.product_id) !== undefined && (
                            <p className="mt-1 text-base font-medium text-[#604D35]">
                              {pricesBySeason
                                .get(order.season_parameter_id)!
                                .get(item.product_id)!
                                .toLocaleString("hu-HU")}{" "}
                              Ft/kg
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                    {/* Összesítés + műveletek */}
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 pt-3">
                      <div className="text-base">
                        <span className="font-medium text-gray-700">
                          Összesen:
                        </span>{" "}
                        <span className="font-semibold text-gray-700">
                          {totalQuantity} db
                        </span>
                      </div>

                      {isCurrent && isOrderInActiveSeason(order.season_parameter_id, season?.id) && (
                        <OrderActions
                          orderId={order.id}
                          publicOrderNumber={order.public_order_number}
                          items={items}
                          products={products ?? []}
                          packages={packages ?? []}
                          availableStock={order.pickup_days?.available_stock ?? 0}
                          pickupDayId={order.pickup_day_id}
                          pickupDate={order.pickup_days?.pickup_date ?? ""}
                          pickupDayKind={order.pickup_days?.kind ?? "normal"}
                          pickupDays={pickupDays}
                          sizeAvailabilityRows={sizeAvailabilityRows ?? []}
                          productPrices={productPrices}
                          isPickupDayActive={order.pickup_days?.is_active ?? true}
                          seasonStartDate={season?.time_window_start}
                          seasonEndDate={season?.time_window_end}
                        />
                      )}
                    </div>

                  </div>
                </EditableOrderCard>
              );
            })}
          </div>
        )}
      </OrderActionsManager>
    </main>
    <CustomerFooter />
    </>
  );
}
