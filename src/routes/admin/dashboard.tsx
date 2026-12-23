import { createFileRoute, useNavigate, Link, redirect } from "@tanstack/react-router";
import { useState, useEffect, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import {
  CalendarDays,
  CalendarRange,
  MessageSquare,
  Image,
  Phone,
  LogOut,
  Check,
  X,
  Star,
  Upload,
  Trash2,
  Settings,
  LayoutDashboard,
  Mail,
  MoreHorizontal,
  Send,
  Users,
  Home,
  BedDouble,
  Tag,
  UtensilsCrossed,
  DollarSign,
  Plus,
  Edit,
  Save,
  ChevronUp,
  ChevronDown,
} from "lucide-react";
import { CalendarPanel, GuestProfilesPanel, MessagingPanel } from "./booking-tracker";
import { BookingsPanel, ReviewsPanel } from "@/components/admin/BookingPanels";
import { TodayPanel } from "@/components/admin/TodayPanel";
import { ContactInboxPanel } from "@/components/admin/ContactInboxPanel";
import { optimizeImageFile, optimizeStoredImageInPlace } from "@/lib/image-optimization";
import { PricesPanel } from "@/components/admin/PricesPanel";
import { getPropertyGalleryImages } from "@/lib/site-gallery";
import type { GuestHouse } from "@/lib/guest-house-context";
import ghExterior from "@/assets/gh-exterior.webp";
import nhExterior1 from "@/assets/nh-exterior1.webp";
import ghLogo from "@/assets/gh-logo-transparent.png";
import nhLogo from "@/assets/nh-logo-transparent.png";
import ghCoupleRoom from "@/assets/gh-couple-room.webp";
import ghSingleRoom from "@/assets/gh-single-room.webp";
import ghSharingRoom from "@/assets/gh-sharing-room.webp";
import nhCoupleRoom from "@/assets/nh-couple-room.webp";
import nhSingleRoom from "@/assets/nh-single-room.webp";
import nhSharingRoom from "@/assets/nh-sharing-room.webp";
import ghOutdoorDining from "@/assets/gh-outdoor-dining.webp";
import nhDining2 from "@/assets/nh-dining2.webp";
import ghDining from "@/assets/gh-dining.webp";
import nhDining1 from "@/assets/nh-dining1.webp";
import diningInterior from "@/assets/dining.webp";

type GalleryImage = Tables<"gallery_images">;
type ContactSettings = Tables<"contact_settings">;
type Promotion = Tables<"promotions">;
type MenuItem = Tables<"menu_items">;
type RoomImage = Tables<"room_images">;
type DiningBanner = Tables<"dining_banners">;
type MenuImageRow = Tables<"menu_images">;

const GALLERY_CATEGORY_OPTIONS = ["Exterior", "Interior", "Rooms", "Dining"] as const;
type GalleryUploadCategory = (typeof GALLERY_CATEGORY_OPTIONS)[number];

const EDITABLE_ROOM_TYPES = [
  "Single Room",
  "Couple Room",
  "Sharing Room",
  "Executive Room",
  "Conference & Banqueting",
];

const DEFAULT_ROOM_IMAGE_BY_HOUSE: Record<string, Record<string, string>> = {
  "greater-heights": {
    "Single Room": ghSingleRoom,
    "Couple Room": ghCoupleRoom,
    "Sharing Room": ghSharingRoom,
    "Executive Room": ghSingleRoom,
    "Conference & Banqueting": ghDining,
  },
  "new-heights": {
    "Single Room": nhSingleRoom,
    "Couple Room": nhCoupleRoom,
    "Sharing Room": nhSharingRoom,
    "Conference & Banqueting": nhDining1,
  },
};

export const Route = createFileRoute("/admin/dashboard")({
  head: () => ({
    meta: [
      { title: "Admin Dashboard | Heights Guest Houses" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: AdminDashboard,
  beforeLoad: async () => {
    const { data: sessionData, error } = await supabase.auth.getSession();
    if (error || !sessionData.session) {
      throw redirect({ to: "/admin/login" });
    }

    const { data: isAdmin, error: roleError } = await supabase.rpc("has_role", {
      _user_id: sessionData.session.user.id,
      _role: "admin",
    });

    if (roleError || !isAdmin) {
      throw redirect({ to: "/admin/login" });
    }
  },
});

type Tab =
  | "today"
  | "b-calendar"
  | "bookings"
  | "b-guests"
  | "b-messaging"
  | "reviews"
  | "inbox"
  | "contacts"
  | "promotions"
  | "menus"
  | "prices"
  | "images";

type ImageCategory = "pages" | "dining" | "rooms" | "logos" | "gallery";

function AdminDashboard() {
  const [activeTab, setActiveTab] = useState<Tab>("today");
  const [moreOpen, setMoreOpen] = useState(false);
  const [addBookingRequest, setAddBookingRequest] = useState(0);
  const [activeImageCategory, setActiveImageCategory] = useState<ImageCategory>("pages");
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [selectedHouse, setSelectedHouse] = useState<"greater-heights" | "new-heights">(
    "greater-heights",
  );
  const navigate = useNavigate();

  useEffect(() => {
    let cancelled = false;
    async function checkAdmin() {
      const { data: sessionData } = await supabase.auth.getSession();
      if (cancelled) return;
      if (!sessionData.session) {
        navigate({ to: "/admin/login" });
        return;
      }
      // Require the admin role so RLS lets the dashboard write to the database
      // and storage. Without this the image uploads/saves are silently blocked.
      try {
        const { data: isAdmin } = await supabase.rpc("has_role", {
          _user_id: sessionData.session.user.id,
          _role: "admin",
        });
        if (cancelled) return;
        if (!isAdmin) {
          navigate({ to: "/admin/login" });
          return;
        }
        setIsAdmin(true);
      } catch {
        if (cancelled) return;
        navigate({ to: "/admin/login" });
      }
    }
    checkAdmin();

    return () => {
      cancelled = true;
    };
  }, [navigate]);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate({ to: "/admin/login" });
  };

  if (isAdmin === null)
    return (
      <div className="min-h-screen bg-charcoal flex items-center justify-center -mt-[88px] pt-[88px]">
        <p className="text-warm-white/60">Loading...</p>
      </div>
    );

  const primaryTabs: { key: Tab; label: string; icon: typeof CalendarDays }[] = [
    { key: "today", label: "Today", icon: LayoutDashboard },
    { key: "bookings", label: "Bookings", icon: CalendarRange },
    { key: "b-calendar", label: "Calendar", icon: CalendarDays },
  ];

  const guestTabs: { key: Tab; label: string; icon: typeof CalendarDays }[] = [
    { key: "b-guests", label: "Guest Profiles", icon: Users },
    { key: "b-messaging", label: "Messages", icon: Send },
    { key: "inbox", label: "Inbox", icon: Mail },
  ];

  const contentTabs: { key: Tab; label: string; icon: typeof CalendarDays }[] = [
    { key: "reviews", label: "Reviews", icon: MessageSquare },
    { key: "contacts", label: "Contacts", icon: Phone },
    { key: "promotions", label: "Promos", icon: Tag },
    { key: "menus", label: "Menus", icon: UtensilsCrossed },
    { key: "prices", label: "Prices", icon: DollarSign },
    { key: "images", label: "Images", icon: Image },
  ];

  const tabs = [...primaryTabs, ...guestTabs, ...contentTabs];
  const renderTab = (
    tab: { key: Tab; label: string; icon: typeof CalendarDays },
    mobile = false,
  ) => {
    const Icon = tab.icon;
    const isActive = activeTab === tab.key;
    return (
      <button
        key={tab.key}
        onClick={() => {
          setActiveTab(tab.key);
          setMoreOpen(false);
        }}
        aria-current={isActive ? "page" : undefined}
        className={`flex min-h-11 items-center gap-2 rounded-xl border px-3 text-sm font-medium transition-colors ${
          isActive
            ? "border-gold/40 bg-gold-dark text-warm-white"
            : "border-transparent bg-transparent text-muted-foreground hover:border-border hover:bg-muted hover:text-foreground"
        } ${
          mobile
            ? "min-w-0 flex-1 flex-col justify-center gap-0.5 px-1 text-xs"
            : "w-full justify-start"
        }`}
      >
        <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
        <span className={mobile ? "whitespace-nowrap" : undefined}>{tab.label}</span>
      </button>
    );
  };

  const selectedHouseLabel =
    selectedHouse === "greater-heights" ? "Greater Heights" : "New Heights";
  const activeTabLabel = tabs.find((tab) => tab.key === activeTab)?.label || "Today";

  return (
    <div className="admin-dashboard min-h-screen bg-[radial-gradient(circle_at_top,_rgba(183,144,82,0.12),_transparent_35%),var(--color-background)] -mt-[88px] pt-[88px]">
      <div className="mx-auto grid max-w-[1600px] gap-5 px-3 py-4 sm:px-5 lg:grid-cols-[250px_minmax(0,1fr)] lg:gap-6 lg:px-6">
        <aside className="sticky top-4 hidden h-[calc(100vh-2rem)] flex-col rounded-3xl border border-border/80 bg-card p-4 shadow-lg lg:flex">
          <div className="mb-5 flex items-center gap-3 px-2 py-2">
            <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-charcoal text-gold-light">
              <Settings className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <p className="font-heading text-lg text-foreground">Heights</p>
              <p className="text-xs text-muted-foreground">Guest house admin</p>
            </div>
          </div>
          <nav aria-label="Dashboard sections" className="flex-1 space-y-1 overflow-y-auto">
            {primaryTabs.map((tab) => renderTab(tab))}
            <p className="px-3 pb-1 pt-5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Guest management
            </p>
            {guestTabs.map((tab) => renderTab(tab))}
            <p className="px-3 pb-1 pt-5 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
              Website content
            </p>
            {contentTabs.map((tab) => renderTab(tab))}
          </nav>
          <button
            onClick={handleLogout}
            className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl border border-border px-3 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
          >
            <LogOut className="h-4 w-4" /> Log out
          </button>
        </aside>

        <main className="min-w-0 pb-24 lg:pb-5">
          <header className="rounded-3xl border border-border/80 bg-charcoal text-warm-white shadow-[0_24px_70px_rgba(17,17,17,0.18)]">
            <div className="flex flex-col gap-4 px-4 py-4 sm:px-6 sm:py-5 md:flex-row md:items-center md:justify-between">
              <div>
                <p className="text-xs uppercase tracking-[0.2em] text-gold-light/80">
                  {selectedHouseLabel}
                </p>
                <h1 className="mt-1 font-heading text-2xl text-warm-white">{activeTabLabel}</h1>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="flex min-h-11 items-center gap-2 rounded-xl border border-gold/25 bg-charcoal-light/80 px-3 text-sm text-warm-white/90">
                  <span className="text-xs text-gold-light/80">Property</span>
                  <select
                    value={selectedHouse}
                    onChange={(e) =>
                      setSelectedHouse(e.target.value as "greater-heights" | "new-heights")
                    }
                    className="max-w-40 bg-transparent pr-1 font-medium text-warm-white outline-none"
                  >
                    <option value="greater-heights" className="text-charcoal">
                      Greater Heights
                    </option>
                    <option value="new-heights" className="text-charcoal">
                      New Heights
                    </option>
                  </select>
                </label>
                <Link
                  to="/home"
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-gold/25 bg-gold/10 px-3 text-sm font-medium text-gold-light transition hover:bg-gold/15"
                >
                  <Home className="h-4 w-4" /> View site
                </Link>
                {activeTab === "today" && (
                  <button
                    onClick={() => {
                      setActiveTab("bookings");
                      setAddBookingRequest((request) => request + 1);
                    }}
                    className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-gold-dark px-4 text-sm font-semibold text-warm-white"
                  >
                    <Plus className="h-4 w-4" /> Add booking
                  </button>
                )}
              </div>
            </div>
          </header>

          <section className="mt-5 min-w-0 rounded-3xl border border-border/80 bg-card p-4 shadow-[0_24px_70px_rgba(26,26,26,0.07)] sm:p-6">
            {activeTab === "b-calendar" && <CalendarPanel house={selectedHouse} />}
            {activeTab === "bookings" && (
              <BookingsPanel house={selectedHouse} openAddRequest={addBookingRequest} />
            )}
            {activeTab === "today" && <TodayPanel house={selectedHouse} />}
            {activeTab === "b-guests" && <GuestProfilesPanel house={selectedHouse} />}
            {activeTab === "b-messaging" && <MessagingPanel house={selectedHouse} />}
            {activeTab === "inbox" && <ContactInboxPanel house={selectedHouse} />}
            {activeTab === "reviews" && <ReviewsPanel house={selectedHouse} />}
            {activeTab === "contacts" && <ContactsPanel house={selectedHouse} />}
            {activeTab === "promotions" && <PromotionsPanel house={selectedHouse} />}
            {activeTab === "menus" && <MenusPanel house={selectedHouse} />}
            {activeTab === "prices" && <PricesPanel house={selectedHouse} />}
            {activeTab === "images" && (
              <ImageManagementPanel
                house={selectedHouse}
                category={activeImageCategory}
                onCategoryChange={setActiveImageCategory}
              />
            )}
          </section>
        </main>
      </div>
      <nav
        aria-label="Main dashboard navigation"
        className="fixed inset-x-0 bottom-0 z-50 border-t border-border bg-card/95 px-2 pb-[env(safe-area-inset-bottom)] pt-2 shadow-[0_-8px_30px_rgba(0,0,0,0.12)] backdrop-blur lg:hidden"
      >
        {moreOpen && (
          <div className="absolute inset-x-3 bottom-[calc(100%+0.5rem)] max-h-[65vh] overflow-y-auto rounded-2xl border border-border bg-card p-3 shadow-xl">
            <div className="grid grid-cols-2 gap-2">
              {[...guestTabs, ...contentTabs].map((tab) => renderTab(tab, true))}
            </div>
          </div>
        )}
        <div className="mx-auto flex max-w-lg items-stretch justify-around gap-1">
          {primaryTabs.map((tab) => renderTab(tab, true))}
          <button
            onClick={() => setMoreOpen((open) => !open)}
            aria-expanded={moreOpen}
            className="flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 rounded-xl text-xs text-muted-foreground"
          >
            <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
            <span>More</span>
          </button>
        </div>
      </nav>
    </div>
  );
}

function ImageManagementPanel({
  house,
  category,
  onCategoryChange,
}: {
  house: string;
  category: ImageCategory;
  onCategoryChange: (category: ImageCategory) => void;
}) {
  const [diningSection, setDiningSection] = useState<"meals" | "banners" | "menus">("meals");
  const [optimizingExisting, setOptimizingExisting] = useState(false);
  const categories: { key: ImageCategory; label: string; icon: typeof Image }[] = [
    { key: "pages", label: "Page Images", icon: Home },
    { key: "dining", label: "Dining", icon: UtensilsCrossed },
    { key: "rooms", label: "Accommodation", icon: BedDouble },
    { key: "logos", label: "Property Logos", icon: Image },
    { key: "gallery", label: "Gallery", icon: Image },
  ];

  const configuredSupabaseUrl = import.meta.env.VITE_SUPABASE_URL;
  const configuredTestUrl = import.meta.env.VITE_TEST_SUPABASE_URL;
  const canOptimizeTestCopy =
    import.meta.env.DEV &&
    import.meta.env.VITE_ALLOW_TEST_MEDIA_OPTIMIZATION === "true" &&
    !!configuredSupabaseUrl &&
    !!configuredTestUrl &&
    new URL(configuredSupabaseUrl).origin === new URL(configuredTestUrl).origin;

  const optimizeExistingPhotos = async () => {
    if (!canOptimizeTestCopy) return;
    if (
      !window.confirm(
        "Optimize existing uploaded photos in the configured TEST database copy? This overwrites image bytes in place and updates image links to refresh caches.",
      )
    ) {
      return;
    }

    setOptimizingExisting(true);
    const results = await Promise.all([
      supabase.from("gallery_images").select("image_url"),
      supabase.from("room_images").select("image_url"),
      supabase.from("site_images").select("image_url"),
      supabase.from("dining_banners").select("image_url"),
      supabase.from("menu_images").select("image_url"),
      supabase.from("menu_items").select("image_url"),
      supabase.from("promotions").select("image_url"),
    ]);
    const queryError = results.find((result) => result.error)?.error;
    if (queryError) {
      alert(`Existing image links could not be loaded: ${queryError.message}`);
      setOptimizingExisting(false);
      return;
    }

    const urls = Array.from(
      new Set(
        results.flatMap((result) =>
          (result.data || [])
            .map((row) => row.image_url)
            .filter((url): url is string => typeof url === "string" && url.length > 0),
        ),
      ),
    );
    let optimizedCount = 0;
    let skippedCount = 0;
    const failures: string[] = [];

    for (const url of urls) {
      try {
        const updated = await optimizeStoredImageInPlace(url);
        if (!updated) {
          skippedCount += 1;
          continue;
        }
        const refreshedUrl = new URL(url);
        refreshedUrl.searchParams.set("v", String(Date.now()));
        const nextUrl = refreshedUrl.toString();
        const updateResults = await Promise.all([
          supabase.from("gallery_images").update({ image_url: nextUrl }).eq("image_url", url),
          supabase.from("room_images").update({ image_url: nextUrl }).eq("image_url", url),
          supabase.from("site_images").update({ image_url: nextUrl }).eq("image_url", url),
          supabase.from("dining_banners").update({ image_url: nextUrl }).eq("image_url", url),
          supabase.from("menu_images").update({ image_url: nextUrl }).eq("image_url", url),
          supabase.from("menu_items").update({ image_url: nextUrl }).eq("image_url", url),
          supabase.from("promotions").update({ image_url: nextUrl }).eq("image_url", url),
        ]);
        const updateError = updateResults.find((result) => result.error)?.error;
        if (updateError) {
          failures.push(`${url}: ${updateError.message}`);
        } else {
          optimizedCount += 1;
        }
      } catch (error) {
        failures.push(
          `${url}: ${error instanceof Error ? error.message : "Image optimization failed."}`,
        );
      }
    }

    setOptimizingExisting(false);
    if (failures.length > 0) {
      alert(
        `Optimized ${optimizedCount} image(s), skipped ${skippedCount}, and had ${failures.length} failure(s).\n${failures.slice(0, 3).join("\n")}`,
      );
    } else {
      alert(`Optimized ${optimizedCount} image(s); ${skippedCount} needed no conversion.`);
    }
    window.dispatchEvent(new Event("site-images-updated"));
  };

  return (
    <div>
      {canOptimizeTestCopy && (
        <div className="mb-5 rounded-xl border border-amber-500/30 bg-amber-500/5 p-4">
          <p className="text-sm text-foreground">
            Existing uploaded photos can be resized in place on the explicitly configured test copy.
            Storage object paths are preserved.
          </p>
          <button
            type="button"
            disabled={optimizingExisting}
            onClick={() => void optimizeExistingPhotos()}
            className="mt-3 min-h-11 rounded-lg bg-gold-dark px-4 text-sm font-semibold text-white disabled:opacity-60"
          >
            {optimizingExisting ? "Optimizing photos…" : "Optimize existing photos on test copy"}
          </button>
        </div>
      )}
      <nav
        aria-label="Image categories"
        className="mb-6 flex flex-wrap gap-2 border-b border-border pb-4"
      >
        {categories.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            onClick={() => onCategoryChange(key)}
            aria-current={category === key ? "page" : undefined}
            className={`inline-flex items-center gap-2 border-b-2 px-3 py-2 text-sm transition-colors ${
              category === key
                ? "border-gold-dark text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground"
            }`}
          >
            <Icon className="h-4 w-4" />
            {label}
          </button>
        ))}
      </nav>
      {category === "pages" && <SiteImagesPanel house={house} category="pages" />}
      {category === "dining" && (
        <div>
          <div className="mb-5 flex flex-wrap gap-2" aria-label="Dining image type">
            {[
              ["meals", "Breakfast, Lunch & Dinner"],
              ["banners", "Dining Slides"],
              ["menus", "Menu Uploads"],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setDiningSection(key as "meals" | "banners" | "menus")}
                aria-pressed={diningSection === key}
                className={`border px-3 py-2 text-xs transition-colors ${
                  diningSection === key
                    ? "border-gold-dark bg-gold-dark text-white"
                    : "border-border text-muted-foreground hover:text-foreground"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          {diningSection === "meals" && <SiteImagesPanel house={house} category="dining" />}
          {diningSection === "banners" && <DiningBannersPanel house={house} />}
          {diningSection === "menus" && <MenuImagesPanel house={house} />}
        </div>
      )}
      {category === "rooms" && (
        <div className="space-y-8">
          <SiteImagesPanel house={house} category="rooms" />
          <RoomImagesPanel house={house} />
        </div>
      )}
      {category === "logos" && <SiteImagesPanel house={house} category="logos" />}
      {category === "gallery" && (
        <div className="space-y-8">
          <SiteImagesPanel house={house} category="gallery" />
          <GalleryPanel house={house} />
        </div>
      )}
    </div>
  );
}

function normalizeGalleryCategory(category: string | null | undefined): string {
  const value = (category || "").trim();
  if (!value) return "General";
  const normalized = value.toLowerCase();
  if (["exterior", "outside"].includes(normalized)) return "Exterior";
  if (["interior", "inside"].includes(normalized)) return "Interior";
  if (["room", "rooms", "accommodation"].includes(normalized)) return "Rooms";
  if (["dining", "restaurant", "food"].includes(normalized)) return "Dining";
  return value;
}

function GalleryPanel({ house }: { house: string }) {
  const [images, setImages] = useState<GalleryImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<GalleryUploadCategory>("Exterior");
  const [newAlt, setNewAlt] = useState("");

  const fetchData = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("gallery_images")
      .select("*")
      .eq("guest_house", house)
      .order("display_order");
    setImages((data || []).filter((row) => row.category !== null));
    setLoading(false);
  }, [house]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const visibleImages = images.filter(
    (img) => normalizeGalleryCategory(img.category) === selectedCategory,
  );

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    let optimizedFile: File;
    try {
      optimizedFile = await optimizeImageFile(file);
    } catch (error) {
      alert(error instanceof Error ? error.message : "The image could not be resized.");
      setUploading(false);
      return;
    }
    const extension = optimizedFile.name.split(".").pop() || "webp";
    const fileName = `${house}/gallery/${selectedCategory.toLowerCase()}/${Date.now()}.${extension}`;
    const { error } = await supabase.storage.from("gallery").upload(fileName, optimizedFile, {
      contentType: optimizedFile.type,
      cacheControl: "31536000",
    });
    if (error) {
      alert("Upload failed: " + error.message);
      setUploading(false);
      return;
    }

    const { data: urlData } = supabase.storage.from("gallery").getPublicUrl(fileName);
    const { error: insertError } = await supabase.from("gallery_images").insert({
      guest_house: house,
      image_url: urlData.publicUrl,
      alt_text: newAlt || `${selectedCategory} photo`,
      category: selectedCategory,
      display_order: visibleImages.length,
    });

    if (insertError) {
      alert("Gallery image could not be saved: " + insertError.message);
    }

    setNewAlt("");
    setUploading(false);
    await fetchData();
    e.target.value = "";
  };

  const deleteImage = async (id: string, imageUrl: string) => {
    if (!window.confirm("Delete this gallery photo permanently?")) return;
    const pathMatch = imageUrl.match(/gallery\/(.+)$/);
    if (pathMatch) {
      const { error } = await supabase.storage.from("gallery").remove([pathMatch[1]]);
      if (error) {
        alert(`Gallery image file could not be deleted: ${error.message}`);
        return;
      }
    }
    const { error } = await supabase.from("gallery_images").delete().eq("id", id);
    if (error) {
      alert(`Gallery image could not be deleted: ${error.message}`);
      return;
    }
    alert("Gallery photo deleted.");
    await fetchData();
  };

  if (loading) return <p className="text-muted-foreground text-sm">Loading...</p>;

  return (
    <div>
      <div className="mb-6 flex items-end justify-between gap-4 flex-wrap">
        <div>
          <h2 className="font-heading text-2xl text-foreground">Gallery Images</h2>
          <p className="text-sm text-muted-foreground">
            Manage the {house === "greater-heights" ? "Greater Heights" : "New Heights"} gallery for
            each category.
          </p>
        </div>
      </div>

      <div className="bg-cream border border-border p-6 mb-8">
        <h3 className="text-sm font-semibold text-foreground mb-4">Upload to Category</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <input
            type="text"
            placeholder="Image description"
            value={newAlt}
            onChange={(e) => setNewAlt(e.target.value)}
            className="border border-border bg-card px-4 py-2.5 text-sm focus:outline-none focus:border-gold-dark"
          />
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value as GalleryUploadCategory)}
            className="border border-border bg-card px-4 py-2.5 text-sm focus:outline-none focus:border-gold-dark"
          >
            {GALLERY_CATEGORY_OPTIONS.map((category) => (
              <option key={category} value={category}>
                {category}
              </option>
            ))}
          </select>
          <label
            className={`btn-gold flex items-center justify-center gap-2 cursor-pointer ${uploading ? "opacity-50 pointer-events-none" : ""}`}
          >
            <Upload className="h-4 w-4" />
            {uploading ? "Uploading..." : "Choose & Upload"}
            <input
              type="file"
              accept="image/*"
              onChange={handleUpload}
              className="hidden"
              disabled={uploading}
            />
          </label>
        </div>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        {GALLERY_CATEGORY_OPTIONS.map((category) => (
          <button
            key={category}
            type="button"
            onClick={() => setSelectedCategory(category)}
            className={`border px-3 py-2 text-xs uppercase tracking-[0.12em] transition-colors ${
              selectedCategory === category
                ? "border-gold-dark bg-gold-dark text-white"
                : "border-border text-muted-foreground hover:text-foreground"
            }`}
          >
            {category}
          </button>
        ))}
      </div>

      {visibleImages.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          No {selectedCategory.toLowerCase()} images uploaded yet.
        </p>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {visibleImages.map((img) => (
            <div
              key={img.id}
              className="relative group bg-card border border-border overflow-hidden"
            >
              <img src={img.image_url} alt={img.alt_text} className="w-full h-40 object-cover" />
              <div className="p-3">
                <p className="text-xs font-medium text-foreground truncate">{img.alt_text}</p>
                <p className="text-[10px] text-muted-foreground">
                  {normalizeGalleryCategory(img.category)}
                </p>
              </div>
              <button
                onClick={() => deleteImage(img.id, img.image_url)}
                className="absolute top-2 right-2 bg-red-600 text-white p-1.5 opacity-0 group-hover:opacity-100 transition-opacity"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ==================== CONTACTS ==================== */
function ContactsPanel({ house }: { house: string }) {
  const [contact, setContact] = useState<ContactSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState("");

  const fetchData = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("contact_settings")
      .select("*")
      .eq("guest_house", house)
      .single();
    setContact(data);
    setLoading(false);
  }, [house]);
  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleSave = async () => {
    if (!contact) return;
    setSaving(true);
    setSaveError("");
    const { error } = await supabase
      .from("contact_settings")
      .update({
        phone: contact.phone,
        email: contact.email,
        whatsapp: contact.whatsapp,
        address: contact.address,
      })
      .eq("guest_house", house);
    setSaving(false);
    if (error) {
      setSaveError(`Contact settings could not be saved: ${error.message}`);
      setSaved(false);
      return;
    }
    window.dispatchEvent(new CustomEvent("contact-settings-updated", { detail: house }));
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  if (loading) return <p className="text-muted-foreground text-sm">Loading...</p>;
  if (!contact) return <p className="text-sm text-muted-foreground">No contact settings found.</p>;
  return (
    <div>
      <h2 className="font-heading text-2xl text-foreground mb-2">Contact & Booking Destinations</h2>
      <p className="mb-6 max-w-xl text-sm leading-relaxed text-muted-foreground">
        These details are used by the public call, WhatsApp, email, and booking actions for this
        property.
      </p>
      <div className="bg-card border border-border p-6 max-w-lg space-y-4">
        {[
          { label: "Phone Number", key: "phone" },
          { label: "Email Address", key: "email" },
          { label: "WhatsApp Number", key: "whatsapp" },
          { label: "Physical Address", key: "address" },
        ].map((field) => (
          <div key={field.key}>
            <label className="text-xs tracking-widest uppercase text-muted-foreground mb-1 block">
              {field.label}
            </label>
            <input
              type={field.key === "email" ? "email" : "text"}
              inputMode={field.key === "phone" || field.key === "whatsapp" ? "tel" : undefined}
              value={contact[field.key as keyof ContactSettings] || ""}
              onChange={(e) => setContact({ ...contact, [field.key]: e.target.value })}
              className="w-full min-w-0 border border-border bg-background px-3 py-3 text-sm text-foreground caret-gold focus:outline-none focus:border-gold-dark sm:px-4"
            />
          </div>
        ))}
        {saveError && (
          <p role="alert" className="text-sm text-destructive">
            {saveError}
          </p>
        )}
        <div className="flex items-center gap-3 pt-2">
          <button onClick={handleSave} disabled={saving} className="btn-gold disabled:opacity-50">
            {saving ? "Saving..." : "Save Changes"}
          </button>
          {saved && <span className="text-sm text-green-600">✓ Saved</span>}
        </div>
      </div>
    </div>
  );
}

/* ==================== PROMOTIONS ==================== */
function PromotionsPanel({ house }: { house: string }) {
  const [promos, setPromos] = useState<Promotion[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [form, setForm] = useState({
    title: "",
    description: "",
    discount_percentage: 0,
    valid_from: "",
    valid_until: "",
    is_active: true,
    image_url: "",
  });

  const fetchData = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("promotions")
      .select("*")
      .eq("guest_house", house)
      .order("created_at", { ascending: false });
    setPromos(data || []);
    setLoading(false);
  }, [house]);
  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploadingImage(true);
    let optimizedFile: File;
    try {
      optimizedFile = await optimizeImageFile(file);
    } catch (error) {
      alert(error instanceof Error ? error.message : "The image could not be resized.");
      setUploadingImage(false);
      return;
    }
    const ext = (optimizedFile.name.split(".").pop() || "webp").toLowerCase();
    const path = `promos/${house}-${Date.now()}.${ext}`;
    const { error } = await supabase.storage.from("site_images").upload(path, optimizedFile, {
      contentType: optimizedFile.type,
      cacheControl: "31536000",
    });
    if (error) {
      alert("Image upload failed: " + error.message);
    } else {
      const { data } = supabase.storage.from("site_images").getPublicUrl(path);
      setForm((p) => ({ ...p, image_url: data.publicUrl }));
    }
    setUploadingImage(false);
  };

  const handleSave = async () => {
    if (!form.title.trim() || !form.valid_from) {
      alert("Enter a title and a start date for this promotion.");
      return;
    }
    const promotion = {
      ...form,
      title: form.title.trim(),
      description: form.description.trim(),
      valid_until: form.valid_until || null,
      image_url: form.image_url || null,
      guest_house: house,
    };
    const { error } = editingId
      ? await supabase.from("promotions").update(promotion).eq("id", editingId)
      : await supabase.from("promotions").insert(promotion);
    if (error) {
      alert(`Promotion could not be saved: ${error.message}`);
      return;
    }
    setForm({
      title: "",
      description: "",
      discount_percentage: 0,
      valid_from: "",
      valid_until: "",
      is_active: true,
      image_url: "",
    });
    setEditingId(null);
    setShowForm(false);
    alert(editingId ? "Promotion updated." : "Promotion added.");
    await fetchData();
  };

  const startEdit = (promo: Promotion) => {
    setEditingId(promo.id);
    setForm({
      title: promo.title,
      description: promo.description,
      discount_percentage: promo.discount_percentage || 0,
      valid_from: promo.valid_from || "",
      valid_until: promo.valid_until || "",
      is_active: promo.is_active,
      image_url: promo.image_url || "",
    });
    setShowForm(true);
  };

  const toggleActive = async (id: string, current: boolean) => {
    const { error } = await supabase
      .from("promotions")
      .update({ is_active: !current })
      .eq("id", id);
    if (error) {
      alert(`Promotion status could not be updated: ${error.message}`);
      return;
    }
    alert(current ? "Promotion deactivated." : "Promotion activated.");
    await fetchData();
  };
  const deletePromo = async (id: string) => {
    if (!window.confirm("Delete this promotion permanently?")) return;
    const { error } = await supabase.from("promotions").delete().eq("id", id);
    if (error) {
      alert(`Promotion could not be deleted: ${error.message}`);
      return;
    }
    alert("Promotion deleted.");
    await fetchData();
  };

  if (loading) return <p className="text-muted-foreground text-sm">Loading...</p>;
  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="font-heading text-2xl text-foreground">Promotions</h2>
        <button
          onClick={() => {
            if (showForm) {
              setShowForm(false);
              setEditingId(null);
            } else {
              setEditingId(null);
              setShowForm(true);
            }
          }}
          className="btn-gold flex min-h-11 items-center gap-2 text-sm"
        >
          <Plus className="h-4 w-4" /> Add promotion
        </button>
      </div>

      {showForm && (
        <div className="bg-cream border border-border p-4 sm:p-6 mb-6 space-y-4">
          <h3 className="font-heading text-xl text-foreground">
            {editingId ? "Edit promotion" : "New promotion"}
          </h3>
          <input
            type="text"
            placeholder="Promotion title"
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="w-full border border-border bg-card px-4 py-2.5 text-sm focus:outline-none focus:border-gold-dark"
          />
          <input
            type="text"
            placeholder="Description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full border border-border bg-card px-4 py-2.5 text-sm focus:outline-none focus:border-gold-dark"
          />
          <div>
            <label className="text-xs text-muted-foreground mb-1 block">
              Promo Image (optional — shown on the home page banner)
            </label>
            {form.image_url && (
              <img
                src={form.image_url}
                alt="Promo preview"
                className="h-20 w-32 object-cover border border-border mb-2"
              />
            )}
            <label
              className={`btn-gold-outline inline-flex cursor-pointer items-center gap-1.5 text-xs ${
                uploadingImage ? "pointer-events-none opacity-50" : ""
              }`}
            >
              <Upload className="h-3 w-3" />
              {uploadingImage ? "Uploading..." : form.image_url ? "Replace Image" : "Upload Image"}
              <input
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                className="hidden"
                disabled={uploadingImage}
              />
            </label>
          </div>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Discount %</label>
              <input
                type="number"
                value={form.discount_percentage}
                onChange={(e) =>
                  setForm({ ...form, discount_percentage: parseInt(e.target.value) || 0 })
                }
                className="w-full border border-border bg-card px-4 py-2.5 text-sm focus:outline-none focus:border-gold-dark"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Valid From</label>
              <input
                type="date"
                required
                value={form.valid_from}
                onChange={(e) => setForm({ ...form, valid_from: e.target.value })}
                className="w-full border border-border bg-card px-4 py-2.5 text-sm focus:outline-none focus:border-gold-dark"
              />
            </div>
            <div>
              <label className="text-xs text-muted-foreground mb-1 block">Valid Until</label>
              <input
                type="date"
                value={form.valid_until}
                onChange={(e) => setForm({ ...form, valid_until: e.target.value })}
                className="w-full border border-border bg-card px-4 py-2.5 text-sm focus:outline-none focus:border-gold-dark"
              />
            </div>
          </div>
          <button onClick={handleSave} className="btn-gold min-h-11 text-sm">
            {editingId ? "Save changes" : "Save promotion"}
          </button>
          <button
            onClick={() => {
              setShowForm(false);
              setEditingId(null);
            }}
            className="ml-2 min-h-11 rounded-lg border border-border px-4 text-sm text-foreground"
          >
            Cancel
          </button>
        </div>
      )}

      {promos.length === 0 ? (
        <p className="text-sm text-muted-foreground">No promotions yet.</p>
      ) : (
        <div className="space-y-4">
          {promos.map((p) => (
            <div
              key={p.id}
              className="bg-card border border-border p-5 flex flex-col md:flex-row md:items-center gap-4"
            >
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <h3 className="text-base font-semibold text-foreground">{p.title}</h3>
                  {(p.discount_percentage ?? 0) > 0 && (
                    <span className="text-[10px] px-2 py-0.5 bg-gold-dark text-warm-white font-bold">
                      {p.discount_percentage}% OFF
                    </span>
                  )}
                  <span
                    className={`text-[10px] px-2 py-0.5 uppercase tracking-wider ${p.is_active ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}
                  >
                    {p.is_active ? "Active" : "Inactive"}
                  </span>
                  {p.valid_until && p.valid_until < new Date().toISOString().slice(0, 10) && (
                    <span className="rounded-full bg-muted px-2 py-1 text-xs text-muted-foreground">
                      Expired
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">{p.description}</p>
                {p.valid_from && (
                  <p className="text-xs text-muted-foreground mt-1">
                    {p.valid_from} → {p.valid_until}
                  </p>
                )}
              </div>
              <div className="flex gap-2 shrink-0">
                <button
                  onClick={() => startEdit(p)}
                  aria-label={`Edit ${p.title}`}
                  className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border px-3 text-sm text-foreground"
                >
                  <Edit className="h-4 w-4" />
                </button>
                <button
                  onClick={() => toggleActive(p.id, p.is_active)}
                  className={`min-h-11 rounded-lg px-3 text-sm ${p.is_active ? "bg-yellow-700" : "bg-green-700"} text-white`}
                >
                  {p.is_active ? "Deactivate" : "Activate"}
                </button>
                <button
                  onClick={() => deletePromo(p.id)}
                  className="flex min-h-11 items-center gap-1 rounded-lg bg-red-700 px-3 text-sm text-white"
                >
                  <Trash2 className="h-3 w-3" /> Delete
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ==================== MENUS ==================== */
function MenusPanel({ house }: { house: string }) {
  const [items, setItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    name: "",
    description: "",
    price: "",
    category: "breakfast",
    image_url: "",
  });
  const [uploadingFormImage, setUploadingFormImage] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    name: "",
    description: "",
    price: "",
    category: "breakfast",
    image_url: "",
  });
  const [uploadingEditImage, setUploadingEditImage] = useState(false);

  const uploadMenuItemImage = async (file: File): Promise<string | null> => {
    let optimizedFile: File;
    try {
      optimizedFile = await optimizeImageFile(file);
    } catch (error) {
      alert(error instanceof Error ? error.message : "The image could not be resized.");
      return null;
    }
    const extension = optimizedFile.name.split(".").pop() || "webp";
    const path = `${house}/items/${Date.now()}.${extension}`;
    const { error } = await supabase.storage.from("menus").upload(path, optimizedFile, {
      contentType: optimizedFile.type,
      cacheControl: "31536000",
    });
    if (error) {
      alert(`Image upload failed: ${error.message}`);
      return null;
    }
    return supabase.storage.from("menus").getPublicUrl(path).data.publicUrl;
  };

  const removeMenuItemImageFile = async (url: string) => {
    const marker = "/object/public/menus/";
    const markerIndex = url.indexOf(marker);
    if (markerIndex >= 0) {
      const { error } = await supabase.storage
        .from("menus")
        .remove([url.slice(markerIndex + marker.length)]);
      if (error) {
        alert(`Menu item image could not be removed from storage: ${error.message}`);
      }
    }
  };

  const handleAddImage = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    setUploadingFormImage(true);
    const url = await uploadMenuItemImage(file);
    if (url) setForm((current) => ({ ...current, image_url: url }));
    setUploadingFormImage(false);
  };

  const handleEditImage = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    setUploadingEditImage(true);
    const url = await uploadMenuItemImage(file);
    if (url) setEditForm((current) => ({ ...current, image_url: url }));
    setUploadingEditImage(false);
  };

  const fetchData = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("menu_items")
      .select("*")
      .eq("guest_house", house)
      .order("category")
      .order("display_order");
    setItems(data || []);
    setLoading(false);
  }, [house]);
  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleAdd = async () => {
    if (!form.name || !form.price) return;
    const { error } = await supabase.from("menu_items").insert({
      ...form,
      image_url: form.image_url || null,
      guest_house: house,
      display_order: items.length,
    });
    if (error) {
      alert(`Menu item could not be saved: ${error.message}`);
      return;
    }
    setForm({ name: "", description: "", price: "", category: "breakfast", image_url: "" });
    setShowForm(false);
    alert("Menu item added.");
    await fetchData();
  };

  const startEdit = (item: MenuItem) => {
    setEditingId(item.id);
    setEditForm({
      name: item.name,
      description: item.description,
      price: item.price,
      category: item.category,
      image_url: item.image_url || "",
    });
  };
  const saveEdit = async () => {
    if (!editingId) return;
    const currentItem = items.find((item) => item.id === editingId);
    const { error } = await supabase
      .from("menu_items")
      .update({ ...editForm, image_url: editForm.image_url || null })
      .eq("id", editingId);
    if (error) {
      alert(`Menu item could not be updated: ${error.message}`);
      return;
    }
    if (currentItem?.image_url && currentItem.image_url !== editForm.image_url) {
      await removeMenuItemImageFile(currentItem.image_url);
    }
    setEditingId(null);
    alert("Menu item updated.");
    await fetchData();
  };
  const deleteItem = async (id: string) => {
    if (!window.confirm("Delete this menu item permanently?")) return;
    const item = items.find((row) => row.id === id);
    const { error } = await supabase.from("menu_items").delete().eq("id", id);
    if (error) {
      alert(`Menu item could not be deleted: ${error.message}`);
      return;
    }
    if (item?.image_url) await removeMenuItemImageFile(item.image_url);
    alert("Menu item deleted.");
    await fetchData();
  };

  const setItemAvailability = async (item: MenuItem) => {
    const isAvailable = !item.is_available;
    const { error } = await supabase
      .from("menu_items")
      .update({ is_available: isAvailable })
      .eq("id", item.id);
    if (error) {
      alert(`Availability could not be updated: ${error.message}`);
      return;
    }
    alert(isAvailable ? "Menu item is available again." : "Menu item marked as sold out.");
    await fetchData();
  };

  const categories = ["breakfast", "lunch", "dinner"];
  if (loading) return <p className="text-muted-foreground text-sm">Loading...</p>;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="font-heading text-2xl text-foreground">Menu Items</h2>
        <button
          onClick={() => setShowForm(!showForm)}
          className="btn-gold flex items-center gap-2 text-xs"
        >
          <Plus className="h-3 w-3" /> Add Item
        </button>
      </div>

      {showForm && (
        <div className="bg-cream border border-border p-6 mb-6 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <input
              type="text"
              placeholder="Item name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="border border-border bg-card px-4 py-2.5 text-sm focus:outline-none focus:border-gold-dark"
            />
            <input
              type="text"
              placeholder="Price (e.g. M85)"
              value={form.price}
              onChange={(e) => setForm({ ...form, price: e.target.value })}
              className="border border-border bg-card px-4 py-2.5 text-sm focus:outline-none focus:border-gold-dark"
            />
          </div>
          <input
            type="text"
            placeholder="Description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full border border-border bg-card px-4 py-2.5 text-sm focus:outline-none focus:border-gold-dark"
          />
          <select
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            className="border border-border bg-card px-4 py-2.5 text-sm focus:outline-none focus:border-gold-dark"
          >
            {categories.map((c) => (
              <option key={c} value={c}>
                {c.charAt(0).toUpperCase() + c.slice(1)}
              </option>
            ))}
          </select>
          <div className="flex flex-wrap items-center gap-3">
            {form.image_url && (
              <img src={form.image_url} alt="New menu item" className="h-16 w-20 object-cover" />
            )}
            <label className="btn-gold inline-flex cursor-pointer items-center gap-2 text-xs">
              <Upload className="h-3 w-3" />
              {uploadingFormImage ? "Uploading..." : form.image_url ? "Change Image" : "Add Image"}
              <input
                type="file"
                accept="image/*"
                onChange={handleAddImage}
                className="hidden"
                disabled={uploadingFormImage}
              />
            </label>
            {form.image_url && (
              <button
                type="button"
                onClick={() => setForm((current) => ({ ...current, image_url: "" }))}
                className="text-xs text-red-700 underline"
              >
                Remove image
              </button>
            )}
            <button
              onClick={handleAdd}
              disabled={uploadingFormImage}
              className="btn-gold text-xs disabled:opacity-50"
            >
              Save Item
            </button>
          </div>
        </div>
      )}

      {categories.map((cat) => {
        const catItems = items.filter((i) => i.category === cat);
        if (catItems.length === 0) return null;
        return (
          <div key={cat} className="mb-8">
            <h3 className="font-heading text-lg text-foreground capitalize border-b border-border pb-2 mb-4">
              {cat}
            </h3>
            <div className="space-y-3">
              {catItems.map((item) => (
                <div key={item.id} className="bg-card border border-border p-4">
                  {editingId === item.id ? (
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <input
                          value={editForm.name}
                          onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                          className="border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:border-gold-dark"
                        />
                        <input
                          value={editForm.price}
                          onChange={(e) => setEditForm({ ...editForm, price: e.target.value })}
                          className="border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:border-gold-dark"
                        />
                      </div>
                      <input
                        value={editForm.description}
                        onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                        className="w-full border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:border-gold-dark"
                      />
                      <div className="flex flex-wrap items-center gap-3">
                        {editForm.image_url && (
                          <img
                            src={editForm.image_url}
                            alt={`${editForm.name || "Menu item"} preview`}
                            className="h-16 w-20 object-cover"
                          />
                        )}
                        <label className="inline-flex cursor-pointer items-center gap-2 border border-border px-3 py-2 text-xs text-foreground">
                          <Upload className="h-3 w-3" />
                          {uploadingEditImage
                            ? "Uploading..."
                            : editForm.image_url
                              ? "Change Image"
                              : "Add Image"}
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleEditImage}
                            className="hidden"
                            disabled={uploadingEditImage}
                          />
                        </label>
                        {editForm.image_url && (
                          <button
                            type="button"
                            onClick={() => setEditForm({ ...editForm, image_url: "" })}
                            className="text-xs text-red-700 underline"
                          >
                            Remove image
                          </button>
                        )}
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={saveEdit}
                          disabled={uploadingEditImage}
                          className="text-xs px-3 py-1.5 bg-green-600 text-white flex items-center gap-1 disabled:opacity-50"
                        >
                          <Save className="h-3 w-3" /> Save
                        </button>
                        <button
                          onClick={() => setEditingId(null)}
                          className="text-xs px-3 py-1.5 bg-gray-500 text-white"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 items-center gap-3">
                        {item.image_url ? (
                          <img
                            src={item.image_url}
                            alt={item.name}
                            className="h-14 w-16 shrink-0 object-cover"
                          />
                        ) : (
                          <div className="flex h-14 w-16 shrink-0 items-center justify-center bg-muted text-[9px] text-muted-foreground">
                            No image
                          </div>
                        )}
                        <div className="min-w-0">
                          <h4 className="text-base font-semibold text-foreground">{item.name}</h4>
                          <p className="text-xs text-muted-foreground">{item.description}</p>
                          {!item.is_available && (
                            <span className="mt-1 inline-block rounded-full bg-red-100 px-2 py-1 text-xs font-medium text-red-800">
                              Sold out
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-gold-dark">{item.price}</span>
                        <button
                          onClick={() => void setItemAvailability(item)}
                          className={`min-h-11 rounded-lg px-3 text-sm font-medium ${item.is_available ? "border border-border text-foreground" : "bg-green-700 text-white"}`}
                        >
                          {item.is_available ? "Mark sold out" : "Mark available"}
                        </button>
                        <button
                          onClick={() => startEdit(item)}
                          aria-label={`Edit ${item.name}`}
                          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border text-muted-foreground hover:text-foreground"
                        >
                          <Edit className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => deleteItem(item.id)}
                          aria-label={`Delete ${item.name}`}
                          className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-red-200 text-red-700 hover:bg-red-50"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ==================== ROOM IMAGES ==================== */
function RoomImagesPanel({ house }: { house: string }) {
  const [roomTypes, setRoomTypes] = useState<string[]>([]);
  const [images, setImages] = useState<RoomImage[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [selectedRoomType, setSelectedRoomType] = useState("");
  const [newAlt, setNewAlt] = useState("");

  const fetchData = useCallback(async () => {
    setLoading(true);
    const { data: prices } = await supabase
      .from("room_prices")
      .select("room_type")
      .eq("guest_house", house)
      .order("display_order");
    const editableRoomTypes =
      house === "new-heights"
        ? EDITABLE_ROOM_TYPES.filter((type) => type !== "Executive Room")
        : EDITABLE_ROOM_TYPES;
    const types = [
      ...new Set([...editableRoomTypes, ...(prices || []).map((p) => p.room_type)]),
    ].filter((type) => house !== "new-heights" || type !== "Executive Room");
    setRoomTypes(types);
    // Keep the current selection only if it exists in this house's rooms,
    // otherwise fall back to the first available room type.
    setSelectedRoomType((prev) => (prev && types.includes(prev) ? prev : types[0] || ""));
    const { data } = await supabase
      .from("room_images")
      .select("*")
      .eq("guest_house", house)
      .order("display_order");
    setImages(data || []);
    setLoading(false);
  }, [house]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    replacePrimary = false,
    roomType = selectedRoomType,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !roomType) return;
    setUploading(true);
    let optimizedFile: File;
    try {
      optimizedFile = await optimizeImageFile(file);
    } catch (error) {
      alert(error instanceof Error ? error.message : "The image could not be resized.");
      setUploading(false);
      return;
    }
    const extension = optimizedFile.name.split(".").pop() || "webp";
    const fileName = `${house}/${Date.now()}.${extension}`;
    const { error } = await supabase.storage.from("room_images").upload(fileName, optimizedFile, {
      contentType: optimizedFile.type,
      cacheControl: "31536000",
    });
    if (error) {
      alert("Upload failed: " + error.message);
      setUploading(false);
      return;
    }
    const { data: urlData } = supabase.storage.from("room_images").getPublicUrl(fileName);
    const existingImages = images
      .filter((image) => image.room_type === roomType)
      .sort((a, b) => a.display_order - b.display_order);
    const primaryImage = existingImages[0];
    const imageAlt = newAlt || `${roomType} image`;

    if (replacePrimary && primaryImage) {
      const { error: updateError } = await supabase
        .from("room_images")
        .update({ image_url: urlData.publicUrl, alt_text: imageAlt, display_order: 0 })
        .eq("id", primaryImage.id);
      if (updateError) {
        await supabase.storage.from("room_images").remove([fileName]);
        alert("Could not replace primary image: " + updateError.message);
        setUploading(false);
        return;
      }
      const oldPath = primaryImage.image_url.match(/room_images\/(.+)$/)?.[1];
      if (oldPath) await supabase.storage.from("room_images").remove([oldPath]);
    } else {
      const { error: insertError } = await supabase.from("room_images").insert({
        guest_house: house,
        room_type: roomType,
        image_url: urlData.publicUrl,
        alt_text: imageAlt,
        display_order: replacePrimary ? 0 : (existingImages.at(-1)?.display_order ?? -1) + 1,
      });
      if (insertError) {
        await supabase.storage.from("room_images").remove([fileName]);
        alert("Could not save room image: " + insertError.message);
        setUploading(false);
        return;
      }
    }
    setNewAlt("");
    setUploading(false);
    fetchData();
  };

  const deleteImage = async (id: string, imageUrl: string) => {
    if (!window.confirm("Delete this room photo permanently?")) return;
    const pathMatch = imageUrl.match(/room_images\/(.+)$/);
    if (pathMatch) {
      const { error } = await supabase.storage.from("room_images").remove([pathMatch[1]]);
      if (error) {
        alert(`Room image file could not be deleted: ${error.message}`);
        return;
      }
    }
    const { error } = await supabase.from("room_images").delete().eq("id", id);
    if (error) {
      alert(`Room image could not be deleted: ${error.message}`);
      return;
    }
    alert("Room photo deleted.");
    await fetchData();
  };

  if (loading) return <p className="text-muted-foreground text-sm">Loading...</p>;
  return (
    <div>
      <h2 className="font-heading text-2xl text-foreground mb-6">Room Images</h2>
      <p className="text-xs text-muted-foreground mb-6">
        Replace the primary image shown on room cards and the accommodation hero, or add more photos
        for the room gallery.
      </p>
      <div className="bg-cream border border-border p-6 mb-8">
        <h3 className="text-sm font-semibold text-foreground mb-4">Upload New Room Image</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <select
            value={selectedRoomType}
            onChange={(e) => setSelectedRoomType(e.target.value)}
            className="border border-border bg-card px-4 py-2.5 text-sm focus:outline-none focus:border-gold-dark"
          >
            {roomTypes.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <input
            type="text"
            placeholder="Image description (optional)"
            value={newAlt}
            onChange={(e) => setNewAlt(e.target.value)}
            className="border border-border bg-card px-4 py-2.5 text-sm focus:outline-none focus:border-gold-dark"
          />
          <label
            className={`btn-gold flex items-center justify-center gap-2 cursor-pointer ${uploading ? "opacity-50 pointer-events-none" : ""}`}
          >
            <Upload className="h-4 w-4" />
            {uploading ? "Uploading..." : "Choose & Upload"}
            <input
              type="file"
              accept="image/*"
              onChange={handleUpload}
              className="hidden"
              disabled={uploading}
            />
          </label>
        </div>
      </div>
      {roomTypes.length > 0 && (
        <div className="space-y-6">
          {roomTypes.map((type) => {
            const typeImages = images.filter((img) => img.room_type === type);
            const primaryImage = [...typeImages].sort(
              (a, b) => a.display_order - b.display_order,
            )[0];
            const previewImage =
              primaryImage?.image_url || DEFAULT_ROOM_IMAGE_BY_HOUSE[house]?.[type] || ghExterior;
            return (
              <div key={type}>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-foreground capitalize">{type}</h3>
                    <p className="mt-1 text-[10px] uppercase tracking-wider text-muted-foreground">
                      {primaryImage ? "Custom primary image" : "Built-in image in use"}
                    </p>
                  </div>
                  <label
                    className={`btn-gold inline-flex cursor-pointer items-center gap-2 px-4 py-2 text-[10px] ${uploading ? "pointer-events-none opacity-50" : ""}`}
                  >
                    <Upload className="h-3.5 w-3.5" /> Replace Primary
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      disabled={uploading}
                      onChange={(event) => handleUpload(event, true, type)}
                    />
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
                  {typeImages.length === 0 && (
                    <div className="overflow-hidden border border-border bg-card">
                      <img
                        src={previewImage}
                        alt={`${type} built-in image`}
                        className="h-32 w-full object-cover"
                      />
                      <p className="p-2 text-[10px] text-muted-foreground">Built-in fallback</p>
                    </div>
                  )}
                  {typeImages.map((img) => (
                    <div
                      key={img.id}
                      className="relative group bg-card border border-border overflow-hidden"
                    >
                      <img
                        src={img.image_url}
                        alt={img.alt_text}
                        className="w-full h-32 object-cover"
                      />
                      <div className="p-2">
                        <p className="text-[10px] text-muted-foreground truncate">{img.alt_text}</p>
                      </div>
                      <button
                        onClick={() => deleteImage(img.id, img.image_url)}
                        className="absolute top-2 right-2 bg-red-600 text-white p-1 opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ==================== DINING BANNERS ==================== */
function DiningBannersPanel({ house }: { house: string }) {
  const [banners, setBanners] = useState<DiningBanner[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({ title: "", description: "", banner_type: "setup" });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ title: "", description: "", banner_type: "setup" });

  const fetchData = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("dining_banners")
      .select("*")
      .eq("guest_house", house)
      .order("display_order");
    setBanners(data || []);
    setLoading(false);
  }, [house]);
  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleAdd = async () => {
    if (!form.title) return;
    const { error } = await supabase.from("dining_banners").insert({
      guest_house: house,
      image_url: "",
      title: form.title,
      description: form.description,
      banner_type: form.banner_type,
      display_order: banners.length,
    });
    if (error) {
      alert(`Dining banner could not be saved: ${error.message}`);
      return;
    }
    setForm({ title: "", description: "", banner_type: "setup" });
    setShowForm(false);
    alert("Dining banner added.");
    await fetchData();
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>, bannerId: string) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    let optimizedFile: File;
    try {
      optimizedFile = await optimizeImageFile(file);
    } catch (error) {
      alert(error instanceof Error ? error.message : "The image could not be resized.");
      setUploading(false);
      return;
    }
    const extension = optimizedFile.name.split(".").pop() || "webp";
    const fileName = `${house}/dining/${Date.now()}.${extension}`;
    const { error } = await supabase.storage.from("dining").upload(fileName, optimizedFile, {
      contentType: optimizedFile.type,
      cacheControl: "31536000",
    });
    if (error) {
      alert("Upload failed: " + error.message);
      setUploading(false);
      return;
    }
    const { data: urlData } = supabase.storage.from("dining").getPublicUrl(fileName);
    const { error: updateError } = await supabase
      .from("dining_banners")
      .update({ image_url: urlData.publicUrl })
      .eq("id", bannerId);
    if (updateError) {
      const { error: cleanupError } = await supabase.storage.from("dining").remove([fileName]);
      alert(
        cleanupError
          ? `Dining banner image could not be saved: ${updateError.message}. Uploaded file cleanup also failed: ${cleanupError.message}`
          : `Dining banner image could not be saved: ${updateError.message}`,
      );
      setUploading(false);
      return;
    }
    setUploading(false);
    alert("Dining banner image saved.");
    await fetchData();
  };

  const startEdit = (banner: DiningBanner) => {
    setEditingId(banner.id);
    setEditForm({
      title: banner.title,
      description: banner.description,
      banner_type: banner.banner_type,
    });
  };

  const saveEdit = async () => {
    if (!editingId) return;
    const { error } = await supabase.from("dining_banners").update(editForm).eq("id", editingId);
    if (error) {
      alert(`Dining banner could not be updated: ${error.message}`);
      return;
    }
    setEditingId(null);
    alert("Dining banner updated.");
    await fetchData();
  };

  const toggleActive = async (id: string, current: boolean) => {
    const { error } = await supabase
      .from("dining_banners")
      .update({ is_active: !current })
      .eq("id", id);
    if (error) {
      alert(`Dining banner status could not be updated: ${error.message}`);
      return;
    }
    alert(current ? "Dining banner deactivated." : "Dining banner activated.");
    await fetchData();
  };

  const deleteBanner = async (id: string, imageUrl: string) => {
    if (!window.confirm("Delete this dining banner permanently?")) return;
    if (imageUrl) {
      const pathMatch = imageUrl.match(/dining\/(.+)$/);
      if (pathMatch) {
        const { error } = await supabase.storage.from("dining").remove([pathMatch[1]]);
        if (error) {
          alert(`Dining banner image file could not be deleted: ${error.message}`);
          return;
        }
      }
    }
    const { error } = await supabase.from("dining_banners").delete().eq("id", id);
    if (error) {
      alert(`Dining banner could not be deleted: ${error.message}`);
      return;
    }
    alert("Dining banner deleted.");
    await fetchData();
  };

  if (loading) return <p className="text-muted-foreground text-sm">Loading...</p>;
  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h2 className="font-heading text-2xl text-foreground">Dining Banners</h2>
        <button
          onClick={() => setShowForm(!showForm)}
          className="btn-gold flex items-center gap-2 text-xs"
        >
          <Plus className="h-3 w-3" /> Add Banner
        </button>
      </div>
      {showForm && (
        <div className="bg-cream border border-border p-6 mb-6 space-y-4">
          <input
            type="text"
            placeholder="Banner title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            className="w-full border border-border bg-card px-4 py-2.5 text-sm focus:outline-none focus:border-gold-dark"
          />
          <input
            type="text"
            placeholder="Description"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            className="w-full border border-border bg-card px-4 py-2.5 text-sm focus:outline-none focus:border-gold-dark"
          />
          <select
            value={form.banner_type}
            onChange={(e) => setForm({ ...form, banner_type: e.target.value })}
            className="border border-border bg-card px-4 py-2.5 text-sm focus:outline-none focus:border-gold-dark"
          >
            <option value="setup">Dining Setup</option>
            <option value="food">Food Plate</option>
          </select>
          <button onClick={handleAdd} className="btn-gold text-xs">
            Create Banner
          </button>
        </div>
      )}
      {banners.length === 0 ? (
        <p className="text-sm text-muted-foreground">No banners yet.</p>
      ) : (
        <div className="space-y-6">
          {banners.map((banner) => (
            <div key={banner.id} className="bg-card border border-border p-5">
              {editingId === banner.id ? (
                <div className="space-y-3">
                  <input
                    value={editForm.title}
                    onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                    className="w-full border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:border-gold-dark"
                  />
                  <input
                    value={editForm.description}
                    onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                    className="w-full border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:border-gold-dark"
                  />
                  <select
                    value={editForm.banner_type}
                    onChange={(e) => setEditForm({ ...editForm, banner_type: e.target.value })}
                    className="border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:border-gold-dark"
                  >
                    <option value="setup">Dining Setup</option>
                    <option value="food">Food Plate</option>
                  </select>
                  <div className="flex gap-2">
                    <button
                      onClick={saveEdit}
                      className="text-xs px-3 py-1.5 bg-green-600 text-white flex items-center gap-1"
                    >
                      <Save className="h-3 w-3" /> Save
                    </button>
                    <button
                      onClick={() => setEditingId(null)}
                      className="text-xs px-3 py-1.5 bg-gray-500 text-white"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex-1">
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-semibold text-foreground">{banner.title}</h3>
                        <span className="text-[10px] px-2 py-0.5 bg-cream text-muted-foreground uppercase">
                          {banner.banner_type}
                        </span>
                        <span
                          className={`text-[10px] px-2 py-0.5 uppercase ${banner.is_active ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}
                        >
                          {banner.is_active ? "Active" : "Inactive"}
                        </span>
                      </div>
                      {banner.description && (
                        <p className="text-xs text-muted-foreground mt-1">{banner.description}</p>
                      )}
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button
                        onClick={() => startEdit(banner)}
                        className="text-muted-foreground hover:text-foreground"
                      >
                        <Edit className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => toggleActive(banner.id, banner.is_active)}
                        className={`text-xs px-2 py-1 ${banner.is_active ? "bg-yellow-600" : "bg-green-600"} text-white`}
                      >
                        {banner.is_active ? "Deact." : "Act."}
                      </button>
                      <button
                        onClick={() => deleteBanner(banner.id, banner.image_url)}
                        className="text-muted-foreground hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  {banner.image_url ? (
                    <div className="relative group">
                      <img
                        src={banner.image_url}
                        alt={banner.title}
                        className="w-full h-40 object-cover"
                      />
                      <label className="absolute top-2 left-2 bg-charcoal/70 text-warm-white text-[10px] px-2 py-1 cursor-pointer hover:bg-charcoal transition-colors">
                        Change Image
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleUploadImage(e, banner.id)}
                          className="hidden"
                        />
                      </label>
                    </div>
                  ) : (
                    <label className="block border-2 border-dashed border-border p-8 text-center cursor-pointer hover:border-gold-dark transition-colors">
                      <Upload className="h-6 w-6 mx-auto mb-2 text-muted-foreground" />
                      <p className="text-xs text-muted-foreground">Upload banner image</p>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) => handleUploadImage(e, banner.id)}
                        className="hidden"
                      />
                    </label>
                  )}
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ==================== MENU IMAGES ==================== */
function MenuImagesPanel({ house }: { house: string }) {
  const [menuImages, setMenuImages] = useState<MenuImageRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [newTitle, setNewTitle] = useState("Menu");
  const [newCaption, setNewCaption] = useState("");

  const fetchData = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("menu_images")
      .select("*")
      .eq("guest_house", house)
      .order("created_at", { ascending: false });
    setMenuImages(data || []);
    setLoading(false);
  }, [house]);
  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    let optimizedFile: File;
    try {
      optimizedFile = await optimizeImageFile(file);
    } catch (error) {
      alert(error instanceof Error ? error.message : "The image could not be resized.");
      setUploading(false);
      return;
    }
    const extension = optimizedFile.name.split(".").pop() || "webp";
    const fileName = `${house}/menu/${Date.now()}.${extension}`;
    const { error } = await supabase.storage.from("menus").upload(fileName, optimizedFile, {
      contentType: optimizedFile.type,
      cacheControl: "31536000",
    });
    if (error) {
      alert("Upload failed: " + error.message);
      setUploading(false);
      return;
    }
    const { data: urlData } = supabase.storage.from("menus").getPublicUrl(fileName);
    const { error: insertError } = await supabase.from("menu_images").insert({
      guest_house: house,
      image_url: urlData.publicUrl,
      title: newTitle || "Menu",
      caption: newCaption || null,
    });
    if (insertError) {
      const { error: cleanupError } = await supabase.storage.from("menus").remove([fileName]);
      alert(
        cleanupError
          ? `Menu image could not be saved: ${insertError.message}. Uploaded file cleanup also failed: ${cleanupError.message}`
          : `Menu image could not be saved: ${insertError.message}`,
      );
      setUploading(false);
      return;
    }
    setNewTitle("Menu");
    setNewCaption("");
    setUploading(false);
    fetchData();
  };

  const toggleActive = async (id: string, current: boolean) => {
    const { error } = await supabase
      .from("menu_images")
      .update({ is_active: !current })
      .eq("id", id);
    if (error) {
      alert(`Menu image status could not be updated: ${error.message}`);
      return;
    }
    fetchData();
  };

  const deleteImage = async (id: string, imageUrl: string) => {
    if (!window.confirm("Delete this menu photo permanently?")) return;
    const pathMatch = imageUrl.match(/menus\/(.+)$/);
    if (pathMatch) {
      const { error } = await supabase.storage.from("menus").remove([pathMatch[1]]);
      if (error) {
        alert(`Menu image file could not be deleted: ${error.message}`);
        return;
      }
    }
    const { error } = await supabase.from("menu_images").delete().eq("id", id);
    if (error) {
      alert(`Menu image could not be deleted: ${error.message}`);
      return;
    }
    alert("Menu photo deleted.");
    await fetchData();
  };

  if (loading) return <p className="text-muted-foreground text-sm">Loading...</p>;
  return (
    <div>
      <h2 className="font-heading text-2xl text-foreground mb-6">Menu Images</h2>
      <p className="text-xs text-muted-foreground mb-6">
        Upload at least three menu images with captions. Guests can view and download them from the
        dining page.
      </p>
      <div className="bg-cream border border-border p-6 mb-8">
        <h3 className="text-sm font-semibold text-foreground mb-4">Upload Menu Image</h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <input
            type="text"
            placeholder="Menu title"
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
            className="border border-border bg-card px-4 py-2.5 text-sm focus:outline-none focus:border-gold-dark"
          />
          <input
            type="text"
            placeholder="Caption (optional)"
            value={newCaption}
            onChange={(e) => setNewCaption(e.target.value)}
            className="border border-border bg-card px-4 py-2.5 text-sm focus:outline-none focus:border-gold-dark"
          />
          <label
            className={`btn-gold flex items-center justify-center gap-2 cursor-pointer ${uploading ? "opacity-50 pointer-events-none" : ""}`}
          >
            <Upload className="h-4 w-4" />
            {uploading ? "Uploading..." : "Choose & Upload"}
            <input
              type="file"
              accept="image/*"
              onChange={handleUpload}
              className="hidden"
              disabled={uploading}
            />
          </label>
        </div>
      </div>
      {menuImages.length === 0 ? (
        <p className="text-sm text-muted-foreground">No menu images uploaded yet.</p>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {menuImages.map((img) => (
            <div
              key={img.id}
              className="relative group bg-card border border-border overflow-hidden"
            >
              <img
                src={img.image_url}
                alt={img.title}
                className="w-full h-48 object-contain bg-charcoal/5"
              />
              <div className="p-3">
                <p className="text-xs font-medium text-foreground truncate">{img.title}</p>
                <span
                  className={`text-[10px] px-2 py-0.5 uppercase ${img.is_active ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"}`}
                >
                  {img.is_active ? "Active" : "Inactive"}
                </span>
              </div>
              <div className="absolute top-2 right-2 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                  onClick={() => toggleActive(img.id, img.is_active)}
                  className={`p-1.5 ${img.is_active ? "bg-yellow-600" : "bg-green-600"} text-white`}
                >
                  {img.is_active ? "Deact." : "Act."}
                </button>
                <button
                  onClick={() => deleteImage(img.id, img.image_url)}
                  className="bg-red-600 text-white p-1.5"
                >
                  <Trash2 className="h-3 w-3" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ==================== SITE IMAGES ==================== */

type SiteImageRow = {
  id: string;
  slot_key: string;
  image_url: string;
  alt_text: string;
  display_order: number;
};

type SiteImageSlot = {
  key: string;
  label: string;
  description?: string;
  multi?: boolean;
  category: ImageCategory;
};

// Slots shared by both guest houses (landing page & logos).
const SHARED_SITE_IMAGE_SLOTS: SiteImageSlot[] = [
  {
    key: "landing.card.greater-heights",
    label: "Landing Card — Greater Heights",
    description: "Photo on the Greater Heights property card.",
    category: "pages",
  },
  {
    key: "landing.card.new-heights",
    label: "Landing Card — New Heights",
    description: "Photo on the New Heights property card.",
    category: "pages",
  },
  {
    key: "about.hero",
    label: "About Slideshow — Greater Heights Exterior",
    description: "First image in the About page slideshow.",
    category: "pages",
  },
  {
    key: "about.slide.2",
    label: "About Slideshow — Greater Heights Room",
    description: "Second image in the About page slideshow.",
    category: "pages",
  },
  {
    key: "about.slide.3",
    label: "About Slideshow — New Heights Exterior",
    description: "Third image in the About page slideshow.",
    category: "pages",
  },
  {
    key: "logo.greater-heights",
    label: "Logo — Greater Heights",
    description: "Shown in the website navbar and footer.",
    category: "logos",
  },
  {
    key: "logo.new-heights",
    label: "Logo — New Heights",
    description: "Shown in the website navbar and footer.",
    category: "logos",
  },
];

// Per-property slots. "{house}" is replaced with the selected house id.
const HOUSE_SITE_IMAGE_SLOTS: SiteImageSlot[] = [
  { key: "{house}.home.hero", label: "Home Page Hero", category: "pages" },
  {
    key: "{house}.accommodation.hero",
    label: "Accommodation Page Hero",
    description: "The main image at the top of the accommodation page.",
    category: "rooms",
  },
  {
    key: "{house}.gallery.hero",
    label: "Gallery Page Hero",
    description: "The full-width image at the top of this property's gallery page.",
    category: "gallery",
  },
  {
    key: "{house}.home.welcome.1",
    label: "Home Welcome Image 1",
    description: "First image shown beside the welcome text on the home page.",
    category: "pages",
  },
  {
    key: "{house}.home.welcome.2",
    label: "Home Welcome Image 2",
    description: "Second image shown beside the welcome text on the home page.",
    category: "pages",
  },
  { key: "{house}.home.dining_cta", label: "Home Dining Banner", category: "pages" },
  { key: "{house}.dining.hero", label: "Dining Page Hero", category: "dining" },
  { key: "{house}.dining.interior", label: "Dining Interior Photo", category: "dining" },
  {
    key: "{house}.dining.meals.1",
    label: "Breakfast Image",
    description: "Image shown beside the breakfast menu.",
    category: "dining",
  },
  {
    key: "{house}.dining.meals.2",
    label: "Lunch Image",
    description: "Image shown beside the lunch menu.",
    category: "dining",
  },
  {
    key: "{house}.dining.meals.3",
    label: "Dinner Image",
    description: "Image shown beside the dinner menu.",
    category: "dining",
  },
];

const SITE_IMAGES_BUCKET = "site_images";

function getDefaultSiteImageForSlot(slotKey: string): string {
  switch (slotKey) {
    case "landing.card.greater-heights":
      return ghExterior;
    case "landing.card.new-heights":
      return nhExterior1;
    case "about.hero":
      return ghExterior;
    case "about.slide.2":
      return ghCoupleRoom;
    case "about.slide.3":
      return nhExterior1;
    case "logo.greater-heights":
      return ghLogo;
    case "logo.new-heights":
      return nhLogo;
    case "greater-heights.home.hero":
      return ghExterior;
    case "new-heights.home.hero":
      return nhExterior1;
    case "greater-heights.accommodation.hero":
      return ghCoupleRoom;
    case "new-heights.accommodation.hero":
      return nhCoupleRoom;
    case "greater-heights.gallery.hero":
      return ghExterior;
    case "new-heights.gallery.hero":
      return nhExterior1;
    case "greater-heights.home.welcome":
      return ghCoupleRoom;
    case "new-heights.home.welcome":
      return nhCoupleRoom;
    case "greater-heights.home.dining_cta":
      return ghOutdoorDining;
    case "new-heights.home.dining_cta":
      return nhDining2;
    case "greater-heights.dining.hero":
      return ghOutdoorDining;
    case "new-heights.dining.hero":
      return nhDining2;
    case "greater-heights.dining.interior":
      return diningInterior;
    case "new-heights.dining.interior":
      return diningInterior;
    case "greater-heights.dining.meals.1":
      return ghOutdoorDining;
    case "greater-heights.dining.meals.2":
      return ghOutdoorDining;
    case "greater-heights.dining.meals.3":
      return diningInterior;
    case "new-heights.dining.meals.1":
      return nhDining1;
    case "new-heights.dining.meals.2":
      return nhDining2;
    case "new-heights.dining.meals.3":
      return diningInterior;
  }
  const galleryMatch = slotKey.match(/^(greater-heights|new-heights)\.gallery\.(.+)$/);
  if (galleryMatch) {
    return (
      getPropertyGalleryImages(galleryMatch[1] as GuestHouse).find(
        (image) => image.key === galleryMatch[2],
      )?.src || ghExterior
    );
  }
  return ghExterior;
}

function siteImagePathFromUrl(url: string): string | null {
  const marker = `/object/public/${SITE_IMAGES_BUCKET}/`;
  const idx = url.indexOf(marker);
  if (idx === -1) return null;
  const raw = url.slice(idx + marker.length);
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

async function uploadSiteImageFile(slotKey: string, file: File): Promise<string | null> {
  let optimizedFile: File;
  try {
    optimizedFile = await optimizeImageFile(file);
  } catch (error) {
    alert(error instanceof Error ? error.message : "The image could not be resized.");
    return null;
  }
  const ext = (optimizedFile.name.split(".").pop() || "webp").toLowerCase();
  const path = `${slotKey.replace(/[^a-z0-9-]/gi, "-")}-${Date.now()}.${ext}`;
  const { error } = await supabase.storage.from(SITE_IMAGES_BUCKET).upload(path, optimizedFile, {
    contentType: optimizedFile.type,
    cacheControl: "31536000",
  });
  if (error) {
    alert("Upload failed: " + error.message);
    return null;
  }
  const { data } = supabase.storage.from(SITE_IMAGES_BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

function SiteImagesPanel({ house, category }: { house: string; category: ImageCategory }) {
  const [rows, setRows] = useState<SiteImageRow[]>([]);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from("site_images")
      .select("*")
      .order("slot_key")
      .order("display_order");
    if (!error) setRows((data as SiteImageRow[]) || []);
    setLoading(false);
  }, []);

  const reloadAndPublish = useCallback(() => {
    void reload();
    window.dispatchEvent(new Event("site-images-updated"));
  }, [reload]);

  useEffect(() => {
    reload();
  }, [reload]);

  if (loading) return <p className="text-sm text-muted-foreground">Loading site images...</p>;

  const houseName = house === "greater-heights" ? "Greater Heights" : "New Heights";
  const sharedSlots = SHARED_SITE_IMAGE_SLOTS.filter((slot) => slot.category === category);
  const houseSlots = HOUSE_SITE_IMAGE_SLOTS.filter((slot) => slot.category === category);
  const heading =
    category === "logos"
      ? "Property Logos"
      : category === "dining"
        ? "Dining Photos"
        : category === "rooms"
          ? "Accommodation Hero"
          : category === "gallery"
            ? "Gallery Hero"
            : "Page Images";

  return (
    <div>
      <div className="mb-5 border-b border-border pb-4">
        <h2 className="font-heading text-xl text-foreground">{heading}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {category === "logos"
            ? "Editing logos used across the whole website."
            : `Editing ${houseName} ${heading.toLowerCase()}.`}{" "}
          Upload a replacement or restore the built-in image.
        </p>
      </div>
      <div>
        {sharedSlots.map((slot) => (
          <SiteImageSlotEditor
            key={slot.key}
            slot={slot}
            slotKey={slot.key}
            rows={rows}
            onChange={reloadAndPublish}
          />
        ))}
        {houseSlots.map((slot) => (
          <SiteImageSlotEditor
            key={`${house}-${slot.key}`}
            slot={slot}
            slotKey={slot.key.replace("{house}", house)}
            rows={rows}
            onChange={reloadAndPublish}
          />
        ))}
      </div>
    </div>
  );
}

function SiteImageSlotEditor({
  slot,
  slotKey,
  rows,
  onChange,
}: {
  slot: SiteImageSlot;
  slotKey: string;
  rows: SiteImageRow[];
  onChange: () => void;
}) {
  const [uploading, setUploading] = useState(false);
  const [altDrafts, setAltDrafts] = useState<Record<string, string>>({});

  const slotRows = rows
    .filter((r) => r.slot_key === slotKey)
    .sort((a, b) => a.display_order - b.display_order);
  const hasOverride = slotRows.length > 0;
  const activeImageUrl = hasOverride ? slotRows[0].image_url : getDefaultSiteImageForSlot(slotKey);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setUploading(true);
    const url = await uploadSiteImageFile(slotKey, file);
    if (url) {
      if (!slot.multi && slotRows.length > 0) {
        // Singleton slot: replace the existing override in place
        const { error } = await supabase
          .from("site_images")
          .update({ image_url: url })
          .eq("id", slotRows[0].id);
        if (error) alert("Could not update image: " + error.message);
      } else {
        const nextOrder =
          slotRows.length > 0 ? Math.max(...slotRows.map((r) => r.display_order)) + 1 : 0;
        const { error } = await supabase.from("site_images").insert({
          slot_key: slotKey,
          image_url: url,
          alt_text: "",
          display_order: nextOrder,
        });
        if (error) alert("Could not save image: " + error.message);
      }
      onChange();
    }
    setUploading(false);
  };

  const handleSaveAlt = async (row: SiteImageRow) => {
    const value = altDrafts[row.id];
    if (value === undefined) return;
    const { error } = await supabase
      .from("site_images")
      .update({ alt_text: value })
      .eq("id", row.id);
    if (error) {
      alert("Could not update description: " + error.message);
      return;
    }
    setAltDrafts((p) => {
      const next = { ...p };
      delete next[row.id];
      return next;
    });
    onChange();
  };

  const handleRemove = async (row: SiteImageRow) => {
    if (!window.confirm("Remove this image? The website will show the default photo again.")) {
      return;
    }
    const { error } = await supabase.from("site_images").delete().eq("id", row.id);
    if (error) {
      alert("Could not remove image: " + error.message);
      return;
    }
    // Best-effort cleanup of the uploaded file in storage
    const path = siteImagePathFromUrl(row.image_url);
    if (path) {
      await supabase.storage.from(SITE_IMAGES_BUCKET).remove([path]);
    }
    onChange();
  };

  const handleResetToDefault = async () => {
    if (!slotRows.length) return;
    if (!window.confirm("Reset this slot to the built-in default image?")) return;

    for (const row of slotRows) {
      const { error } = await supabase.from("site_images").delete().eq("id", row.id);
      if (error) {
        alert("Could not reset image: " + error.message);
        return;
      }
      const path = siteImagePathFromUrl(row.image_url);
      if (path) {
        await supabase.storage.from(SITE_IMAGES_BUCKET).remove([path]);
      }
    }

    onChange();
  };

  const handleMove = async (index: number, dir: -1 | 1) => {
    const swapIndex = index + dir;
    if (swapIndex < 0 || swapIndex >= slotRows.length) return;
    const a = slotRows[index];
    const b = slotRows[swapIndex];
    const { error: errA } = await supabase
      .from("site_images")
      .update({ display_order: b.display_order })
      .eq("id", a.id);
    const { error: errB } = await supabase
      .from("site_images")
      .update({ display_order: a.display_order })
      .eq("id", b.id);
    if (errA || errB) {
      alert("Could not reorder images.");
      return;
    }
    onChange();
  };

  return (
    <div className="grid gap-4 border-b border-border py-5 last:border-0 md:grid-cols-[minmax(0,1fr)_240px]">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h4 className="font-heading text-lg text-foreground">{slot.label}</h4>
          {slot.description && (
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{slot.description}</p>
          )}
        </div>
        <label
          className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-gold-dark px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-warm-white shadow-sm transition hover:bg-gold ${
            uploading ? "pointer-events-none opacity-50" : ""
          }`}
        >
          {slot.multi ? <Plus className="h-3 w-3" /> : <Upload className="h-3 w-3" />}
          {uploading
            ? "Uploading..."
            : slot.multi
              ? "Add Image"
              : slotRows.length > 0
                ? "Replace"
                : "Upload"}
          <input
            type="file"
            accept="image/*"
            onChange={handleUpload}
            className="hidden"
            disabled={uploading}
          />
        </label>
      </div>

      <div className="mb-4 border border-border bg-card p-3">
        <div className="mb-2 flex items-center justify-between gap-3">
          <p className="text-[10px] uppercase tracking-[0.2em] text-muted-foreground">
            Current live image
          </p>
          <span
            className={`rounded-full px-2.5 py-1 text-[9px] font-semibold uppercase tracking-[0.14em] ${
              hasOverride ? "bg-amber-100 text-amber-900" : "bg-emerald-100 text-emerald-800"
            }`}
          >
            {hasOverride ? "uploaded image" : "built-in default, not uploaded"}
          </span>
        </div>
        <div className="overflow-hidden border border-border bg-charcoal/5">
          <img
            src={activeImageUrl}
            alt={slot.label}
            className={`h-32 w-full ${slotKey.startsWith("logo.") ? "object-contain p-2" : "object-cover"}`}
          />
        </div>
      </div>

      {slotRows.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-background/50 p-3">
          <p className="text-xs italic text-muted-foreground">
            No custom image yet — the website is using its built-in photo for this slot. Upload a
            new image to override it.
          </p>
        </div>
      ) : (
        <div
          className={`grid gap-4 ${slot.multi ? "md:grid-cols-2 xl:grid-cols-3" : "sm:flex sm:items-center"}`}
        >
          {slotRows.map((row, index) => (
            <div key={row.id} className="rounded-2xl border border-border bg-card p-3 shadow-sm">
              <div className="relative mb-2 overflow-hidden rounded-xl bg-charcoal/5">
                <img
                  src={row.image_url}
                  alt={row.alt_text || slot.label}
                  className="h-36 w-full object-cover"
                />
              </div>
              <input
                type="text"
                placeholder="Description (alt text)"
                value={altDrafts[row.id] ?? row.alt_text}
                onChange={(e) => setAltDrafts((p) => ({ ...p, [row.id]: e.target.value }))}
                className="mb-2 w-full rounded-xl border border-border bg-background px-2.5 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:border-gold-dark focus:outline-none"
              />
              <div className="flex items-center justify-between gap-2">
                {altDrafts[row.id] !== undefined && altDrafts[row.id] !== row.alt_text ? (
                  <button
                    onClick={() => handleSaveAlt(row)}
                    className="inline-flex items-center gap-1 rounded-full bg-emerald-600 px-2.5 py-1.5 text-[10px] font-medium text-white transition hover:bg-emerald-500"
                  >
                    <Save className="h-3 w-3" /> Save
                  </button>
                ) : (
                  <span className="text-[10px] uppercase tracking-[0.16em] text-muted-foreground">
                    #{index + 1}
                  </span>
                )}
                <div className="flex items-center gap-1.5">
                  {slot.multi && (
                    <>
                      <button
                        onClick={() => handleMove(index, -1)}
                        disabled={index === 0}
                        className="rounded-lg border border-border p-1.5 text-muted-foreground transition hover:text-foreground disabled:cursor-not-allowed disabled:opacity-30"
                        aria-label="Move earlier"
                      >
                        <ChevronUp className="h-3 w-3" />
                      </button>
                      <button
                        onClick={() => handleMove(index, 1)}
                        disabled={index === slotRows.length - 1}
                        className="rounded-lg border border-border p-1.5 text-muted-foreground transition hover:text-foreground disabled:cursor-not-allowed disabled:opacity-30"
                        aria-label="Move later"
                      >
                        <ChevronDown className="h-3 w-3" />
                      </button>
                    </>
                  )}
                  <button
                    onClick={handleResetToDefault}
                    className="rounded-lg border border-border bg-muted px-2 py-1.5 text-[10px] font-medium uppercase tracking-[0.12em] text-foreground transition hover:bg-accent"
                    aria-label="Reset to default image"
                  >
                    Default
                  </button>
                  <button
                    onClick={() => handleRemove(row)}
                    className="rounded-lg bg-red-600 p-1.5 text-white transition hover:bg-red-500"
                    aria-label="Remove image"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
