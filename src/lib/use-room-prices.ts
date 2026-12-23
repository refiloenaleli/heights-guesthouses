import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

type RoomPrice = Tables<"room_prices">;

const cacheKey = (house: string) => `heights-room-prices-v1:${house}`;

export function useRoomPrices(house: string) {
  const [prices, setPrices] = useState<RoomPrice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    setPrices([]);
    setLoading(true);
    setError("");

    try {
      const cached = window.localStorage.getItem(cacheKey(house));
      if (cached) {
        const rows: unknown = JSON.parse(cached);
        if (Array.isArray(rows)) setPrices(rows as RoomPrice[]);
      }
    } catch (cacheError) {
      console.warn("Could not load cached room prices:", cacheError);
    }

    const refresh = async () => {
      try {
        const { data, error: queryError } = await supabase
          .from("room_prices")
          .select("*")
          .eq("guest_house", house)
          .order("display_order");
        if (queryError) throw queryError;
        if (cancelled) return;
        const rows = data || [];
        setPrices(rows);
        try {
          window.localStorage.setItem(cacheKey(house), JSON.stringify(rows));
        } catch (cacheError) {
          console.warn("Could not cache room prices:", cacheError);
        }
      } catch (queryError) {
        if (!cancelled) {
          const message =
            queryError instanceof Error ? queryError.message : "The room prices could not be refreshed.";
          setError(message);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void refresh();
    return () => {
      cancelled = true;
    };
  }, [house]);

  return { prices, loading, error };
}
