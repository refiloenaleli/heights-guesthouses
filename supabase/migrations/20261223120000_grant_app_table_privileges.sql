-- Table privileges complement RLS: policies cannot grant access without
-- the underlying SQL privileges. Keep public access read-only and let RLS
-- restrict authenticated writes to admins.

GRANT SELECT ON public.gallery_images,
  public.contact_settings,
  public.promotions,
  public.menu_items,
  public.room_prices,
  public.reviews,
  public.room_images,
  public.dining_banners,
  public.menu_images,
  public.site_images
TO anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.bookings,
  public.reviews,
  public.gallery_images,
  public.contact_settings,
  public.promotions,
  public.menu_items,
  public.room_prices,
  public.room_images,
  public.dining_banners,
  public.menu_images,
  public.site_images,
  public.contact_inquiries
TO authenticated;

GRANT SELECT ON public.room_prices,
  public.bookings,
  public.reviews,
  public.contact_inquiries
TO service_role;
