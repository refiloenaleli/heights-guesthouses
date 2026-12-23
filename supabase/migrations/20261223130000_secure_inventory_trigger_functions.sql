-- Inventory triggers must lock the room_prices row even when the booking
-- writer (the Edge Function's service role) has no direct UPDATE privilege.
-- Both functions already pin search_path to public.
ALTER FUNCTION public.prevent_room_inventory_overbooking() SECURITY DEFINER;
ALTER FUNCTION public.prevent_inventory_reduction_below_bookings() SECURITY DEFINER;
