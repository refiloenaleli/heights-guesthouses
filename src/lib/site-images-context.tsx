/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { supabase } from "@/integrations/supabase/client";
import { imageLoadingPlaceholder } from "@/lib/image-placeholder";

/**
 * Site images allow the admin to replace every image that appears on the
 * public website (heroes, logos, landing cards, welcome galleries, dining
 * photos, ...). Each slot is identified by a stable `slot_key`:
 *
 *   landing.hero                     — landing page hero background
 *   landing.card.greater-heights     — landing "Greater Heights" card image
 *   landing.card.new-heights         — landing "New Heights" card image
 *   logo.greater-heights             — navbar / footer logo (Greater)
 *   logo.new-heights                 — navbar / footer logo (New)
 *   <house>.home.hero                — home hero background
 *   <house>.accommodation.hero       — accommodation page hero background
 *   <house>.home.welcome.<n>         — home welcome images in display order
 *   <house>.gallery.hero             — gallery page hero background
 *   <house>.home.dining_cta          — home dining call-to-action image
 *   <house>.about.hero               — about page hero background
 *   <house>.dining.hero              — dining page hero background
 *   <house>.dining.interior          — dining page interior photo
 *   <house>.dining.meals             — dining page food gallery (multi-slot)
 *
 * When a slot has no rows in the database the built-in default asset is used,
 * so the website always renders even before this table exists.
 */

export type SiteImageRow = {
  id: string;
  slot_key: string;
  image_url: string;
  alt_text: string;
  display_order: number;
};

type SiteImagesMap = Record<string, SiteImageRow[]>;

type SiteImagesContextValue = {
  images: SiteImagesMap;
  loading: boolean;
};

const SiteImagesContext = createContext<SiteImagesContextValue>({ images: {}, loading: true });
const SITE_IMAGES_CACHE_KEY = "heights-site-images-v1";

let warnedTableMissing = false;
let warnedInvalidUrls = false;

function getRuntimeEnvValue(key: string): string | undefined {
  const viteValue = import.meta.env?.[key];
  if (viteValue) return String(viteValue);

  if (typeof process !== "undefined" && process.env) {
    return process.env[key];
  }

  return undefined;
}

function isAllowedSiteImageUrl(url: string | null | undefined): boolean {
  if (!url) return false;

  if (
    url.startsWith("/") ||
    url.startsWith("./") ||
    url.startsWith("data:") ||
    url.startsWith("blob:")
  ) {
    return true;
  }

  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;

    const configuredSupabaseUrl =
      getRuntimeEnvValue("VITE_SUPABASE_URL") || getRuntimeEnvValue("SUPABASE_URL");
    if (!configuredSupabaseUrl) return true;

    const configuredHost = new URL(configuredSupabaseUrl).hostname;
    return parsed.hostname === configuredHost;
  } catch {
    return false;
  }
}

export function SiteImagesProvider({ children }: { children: ReactNode }) {
  const [images, setImages] = useState<SiteImagesMap>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const toMap = (rows: SiteImageRow[]) => {
      const validRows = rows.filter((row) => isAllowedSiteImageUrl(row.image_url));
      if (!warnedInvalidUrls && validRows.length !== rows.length) {
        warnedInvalidUrls = true;
        console.warn(
          "Ignoring invalid site image URLs that do not match the configured Supabase project.",
        );
      }
      const map: SiteImagesMap = {};
      for (const row of validRows) {
        (map[row.slot_key] ||= []).push(row);
      }
      return map;
    };

    const loadImages = async () => {
      try {
        const { data, error } = await supabase
          .from("site_images")
          .select("id, slot_key, image_url, alt_text, display_order")
          .order("slot_key")
          .order("display_order");
        if (cancelled) return;
        if (error) {
          if (!warnedTableMissing) {
            warnedTableMissing = true;
            console.warn("site_images not available, using default assets:", error.message);
          }
          setLoading(false);
          return;
        }

        const rows = (data as SiteImageRow[]) || [];
        const map = toMap(rows);
        setImages(map);
        setLoading(false);
        try {
          window.localStorage.setItem(SITE_IMAGES_CACHE_KEY, JSON.stringify(rows));
        } catch (cacheError) {
          console.warn("Could not cache site image links:", cacheError);
        }
      } catch (networkError) {
        if (!cancelled) {
          console.error("Could not refresh site image links:", networkError);
          setLoading(false);
        }
      }
    };

    try {
      const cachedRows = window.localStorage.getItem(SITE_IMAGES_CACHE_KEY);
      if (cachedRows) {
        const parsed: unknown = JSON.parse(cachedRows);
        if (Array.isArray(parsed)) setImages(toMap(parsed as SiteImageRow[]));
      }
    } catch (cacheError) {
      console.warn("Could not load cached site image links:", cacheError);
    }

    loadImages();
    const refresh = () => void loadImages();
    window.addEventListener("site-images-updated", refresh);

    return () => {
      cancelled = true;
      window.removeEventListener("site-images-updated", refresh);
    };
  }, []);

  return (
    <SiteImagesContext.Provider value={{ images, loading }}>
      {children}
    </SiteImagesContext.Provider>
  );
}

/** Returns the override URL for a single-image slot, or `fallback`. */
function resolveSlotRows(images: SiteImagesMap, slotKey: string): SiteImageRow[] {
  return images[slotKey] || [];
}

export function useSiteImage(slotKey: string, fallback: string): string {
  const { images, loading } = useContext(SiteImagesContext);
  return useMemo(() => {
    const rows = resolveSlotRows(images, slotKey);
    if (rows.length > 0) return rows[0].image_url;
    return loading ? imageLoadingPlaceholder : fallback;
  }, [images, loading, slotKey, fallback]);
}

/** Returns the override URLs for a multi-image slot, or `fallbacks` when empty. */
export function useSiteImageList(slotKey: string, fallbacks: string[]): string[] {
  const { images, loading } = useContext(SiteImagesContext);
  return useMemo(() => {
    const rows = resolveSlotRows(images, slotKey);
    const urls = rows.map((r) => r.image_url).filter(Boolean);
    if (urls.length > 0) return urls;
    return loading ? [imageLoadingPlaceholder] : fallbacks;
  }, [images, loading, slotKey, fallbacks]);
}

export function useSiteImageSet(
  slots: {
    slotKey: string;
    fallback: string;
  }[],
): string[] {
  const { images, loading } = useContext(SiteImagesContext);
  return useMemo(
    () =>
      slots.map((slot) => {
        const rows = resolveSlotRows(images, slot.slotKey);
        return rows[0]?.image_url || (loading ? imageLoadingPlaceholder : slot.fallback);
      }),
    [images, loading, slots],
  );
}
