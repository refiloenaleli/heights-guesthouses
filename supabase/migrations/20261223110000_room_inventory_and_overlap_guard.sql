-- Track sellable inventory per room type and prevent overlapping active
-- reservations from exceeding that inventory.

ALTER TABLE public.room_prices
  ADD COLUMN IF NOT EXISTS room_count INTEGER NOT NULL DEFAULT 1;

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS rooms_count INTEGER NOT NULL DEFAULT 1;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'room_prices_room_count_positive') THEN
    ALTER TABLE public.room_prices
      ADD CONSTRAINT room_prices_room_count_positive CHECK (room_count > 0) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bookings_rooms_count_positive') THEN
    ALTER TABLE public.bookings
      ADD CONSTRAINT bookings_rooms_count_positive CHECK (rooms_count > 0) NOT VALID;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.prevent_room_inventory_overbooking()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_room_count INTEGER;
  v_booked_count INTEGER;
BEGIN
  IF NEW.status NOT IN ('pending', 'confirmed') THEN
    RETURN NEW;
  END IF;

  SELECT room_count
  INTO v_room_count
  FROM public.room_prices
  WHERE guest_house = NEW.guest_house
    AND room_type = NEW.room_type
  FOR UPDATE;

  IF v_room_count IS NULL THEN
    RAISE EXCEPTION 'No room inventory is configured for this property and room type'
      USING ERRCODE = '23514';
  END IF;

  SELECT COALESCE(SUM(existing.rooms_count), 0)
  INTO v_booked_count
  FROM public.bookings AS existing
  WHERE existing.guest_house = NEW.guest_house
    AND existing.room_type = NEW.room_type
    AND existing.status IN ('pending', 'confirmed')
    AND existing.check_in < NEW.check_out
    AND existing.check_out > NEW.check_in
    AND (TG_OP = 'INSERT' OR existing.id <> NEW.id);

  IF v_booked_count + NEW.rooms_count > v_room_count THEN
    RAISE EXCEPTION 'Not enough rooms are available for the selected dates'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS prevent_room_inventory_overbooking_before_write ON public.bookings;
CREATE TRIGGER prevent_room_inventory_overbooking_before_write
  BEFORE INSERT OR UPDATE OF guest_house, room_type, rooms_count, check_in, check_out, status
  ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.prevent_room_inventory_overbooking();

CREATE OR REPLACE FUNCTION public.prevent_inventory_reduction_below_bookings()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_peak_reserved INTEGER;
BEGIN
  IF NEW.room_count >= OLD.room_count THEN
    RETURN NEW;
  END IF;

  WITH active_bookings AS (
    SELECT check_in, check_out, rooms_count
    FROM public.bookings
    WHERE guest_house = NEW.guest_house
      AND room_type = NEW.room_type
      AND status IN ('pending', 'confirmed')
  ),
  dates AS (
    SELECT generate_series(
      COALESCE((SELECT MIN(check_in) FROM active_bookings), CURRENT_DATE),
      COALESCE((SELECT MAX(check_out) - 1 FROM active_bookings), CURRENT_DATE),
      INTERVAL '1 day'
    )::DATE AS stay_date
  )
  SELECT COALESCE(MAX(daily.total), 0)
  INTO v_peak_reserved
  FROM (
    SELECT COALESCE(SUM(b.rooms_count), 0) AS total
    FROM dates AS d
    LEFT JOIN active_bookings AS b
      ON b.check_in <= d.stay_date
      AND b.check_out > d.stay_date
    GROUP BY d.stay_date
  ) AS daily;

  IF NEW.room_count < v_peak_reserved THEN
    RAISE EXCEPTION 'Room count cannot be reduced below existing bookings'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS prevent_inventory_reduction_below_bookings_before_update
  ON public.room_prices;
CREATE TRIGGER prevent_inventory_reduction_below_bookings_before_update
  BEFORE UPDATE OF room_count ON public.room_prices
  FOR EACH ROW EXECUTE FUNCTION public.prevent_inventory_reduction_below_bookings();
