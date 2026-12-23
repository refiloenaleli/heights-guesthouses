import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import { useGuestHouse } from "@/lib/guest-house-context";
import { getPropertyGalleryImages } from "@/lib/site-gallery";
import { useSiteImage, useSiteImageSet } from "@/lib/site-images-context";
import { supabase } from "@/integrations/supabase/client";
import { createPageHead } from "@/lib/site-seo";

export const Route = createFileRoute("/gallery")({
  head: () =>
    createPageHead(
      "/gallery",
      "Photo Gallery | Heights Guest Houses, Maseru",
      "View rooms, dining spaces, and property photos from Greater Heights and New Heights Guest Houses.",
    ),
  component: GalleryPage,
});

const defaultCategories = ["All", "Rooms", "Dining", "Exterior", "Interior"] as const;

type GalleryImage = {
  src: string;
  alt: string;
  category: string;
};

function normalizeGalleryCategory(category: string | null | undefined): string {
  const value = (category || "").trim();
  if (!value) return "General";
  const lower = value.toLowerCase();
  if (["exterior", "outside"].includes(lower)) return "Exterior";
  if (["interior", "inside"].includes(lower)) return "Interior";
  if (["room", "rooms", "accommodation"].includes(lower)) return "Rooms";
  if (["dining", "restaurant", "food"].includes(lower)) return "Dining";
  return value;
}

function GalleryPage() {
  const { houseName, activeHouse } = useGuestHouse();
  const [activeCategory, setActiveCategory] = useState<(typeof defaultCategories)[number] | string>(
    "All",
  );
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [uploadedImages, setUploadedImages] = useState<GalleryImage[]>([]);
  const propertyDefaults = getPropertyGalleryImages(activeHouse);
  const propertyImageUrls = useSiteImageSet(
    propertyDefaults.map((image) => ({
      slotKey: `${activeHouse}.gallery.${image.key}`,
      fallback: image.src,
    })),
  );
  const galleryHero = useSiteImage(`${activeHouse}.gallery.hero`, propertyDefaults[0]?.src || "");

  useEffect(() => {
    let ignore = false;
    const cacheKey = `heights-gallery-images-v1:${activeHouse}`;
    setUploadedImages([]);
    try {
      const cached = window.localStorage.getItem(cacheKey);
      if (cached) {
        const parsed: unknown = JSON.parse(cached);
        if (Array.isArray(parsed)) setUploadedImages(parsed as GalleryImage[]);
      }
    } catch (cacheError) {
      console.warn("Could not load cached gallery photos:", cacheError);
    }

    const refresh = async () => {
      try {
        const { data, error } = await supabase
          .from("gallery_images")
          .select("image_url, alt_text, category, guest_house")
          .eq("guest_house", activeHouse)
          .order("display_order");
        if (ignore) return;
        if (error) {
          console.warn("Could not refresh gallery photos:", error.message);
          return;
        }
        const rows = (data || []).map((image) => ({
          src: image.image_url,
          alt: `${image.guest_house === "greater-heights" ? "Greater Heights" : "New Heights"} — ${image.alt_text || "Gallery image"}`,
          category: normalizeGalleryCategory(image.category),
        }));
        setUploadedImages(rows);
        window.localStorage.setItem(cacheKey, JSON.stringify(rows));
      } catch (networkError) {
        if (!ignore) console.error("Could not refresh gallery photos:", networkError);
      }
    };
    void refresh();

    return () => {
      ignore = true;
    };
  }, [activeHouse]);

  const builtInImages = propertyDefaults.map((image, index) => ({
    src: propertyImageUrls[index],
    alt: image.alt,
    category: image.category,
  }));

  const allImages = [...builtInImages, ...uploadedImages].filter(
    (image, index, list) =>
      list.findIndex(
        (candidate) =>
          candidate.src === image.src &&
          candidate.alt === image.alt &&
          candidate.category === image.category,
      ) === index,
  );

  const categories = Array.from(
    new Set([...defaultCategories, ...allImages.map((image) => image.category)]),
  );
  const filtered =
    activeCategory === "All"
      ? allImages
      : allImages.filter((img) => normalizeGalleryCategory(img.category) === activeCategory);

  return (
    <>
      {/* Back to Properties */}
      <div className="bg-charcoal/95 border-b border-gold/10">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3">
          <Link
            to="/"
            className="flex items-center gap-2 text-xs tracking-[0.2em] uppercase text-gold-light/70 hover:text-gold transition-colors"
          >
            <ArrowLeft className="h-3 w-3" />
            All Properties
          </Link>
        </div>
      </div>
      <section className="photo-hero photo-hero-fixed-nav relative -mt-[60px] flex min-h-[440px] items-end overflow-hidden bg-charcoal px-4 pb-16 pt-36 sm:min-h-[520px] sm:pb-20">
        <img
          src={galleryHero}
          alt={`${houseName} gallery`}
          className="photo-hero-image absolute inset-0 h-full w-full object-cover"
        />
        <div className="photo-hero-overlay hero-overlay pointer-events-none absolute inset-0" />
        <div className="relative z-10 mx-auto w-full max-w-6xl">
          <span className="section-label text-gold-light">
            A GLIMPSE OF {houseName.toUpperCase()}
          </span>
          <h1 className="section-title mt-2 text-warm-white">See where you'll stay.</h1>
          <p className="mt-3 max-w-xl text-sm text-warm-white/85">
            From quiet corners and comfortable rooms to shared tables, celebrations and conference
            spaces — take a look around.
          </p>
        </div>
      </section>

      <section className="py-16 bg-background">
        <div className="mx-auto max-w-6xl px-4">
          <div className="flex flex-wrap justify-center gap-2 mb-10">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`px-4 py-2 text-xs tracking-widest uppercase transition-all ${
                  activeCategory === cat
                    ? "bg-charcoal text-warm-white"
                    : "bg-cream text-muted-foreground hover:bg-cream-dark"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
            {filtered.map((img, i) => (
              <motion.button
                key={`${img.src}-${i}`}
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: i * 0.05 }}
                onClick={() => setSelectedImage(img.src)}
                className="relative group overflow-hidden aspect-square"
              >
                <img
                  src={img.src}
                  alt={img.alt}
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110"
                />
                <div className="absolute inset-0 bg-charcoal/0 group-hover:bg-charcoal/40 transition-colors flex items-end p-3">
                  <span className="text-xs text-warm-white opacity-0 group-hover:opacity-100 transition-opacity tracking-wider uppercase">
                    {img.alt}
                  </span>
                </div>
              </motion.button>
            ))}
          </div>
        </div>
      </section>

      {selectedImage && (
        <div
          className="fixed inset-0 z-[100] bg-charcoal/90 flex items-center justify-center p-4"
          onClick={() => setSelectedImage(null)}
        >
          <img
            src={selectedImage}
            alt="Gallery"
            className="max-h-[85vh] max-w-full object-contain"
          />
        </div>
      )}
    </>
  );
}
