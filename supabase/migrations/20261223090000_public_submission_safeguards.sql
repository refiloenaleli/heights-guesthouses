-- Validate public submissions and require them to pass through the rate-limited
-- public-form-submit Edge Function, which uses the server-only service role.

ALTER TABLE public.bookings
  ADD COLUMN IF NOT EXISTS quoted_price TEXT;

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bookings_guest_name_valid') THEN
    ALTER TABLE public.bookings
      ADD CONSTRAINT bookings_guest_name_valid
      CHECK (length(btrim(guest_name)) BETWEEN 1 AND 100) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bookings_guest_email_valid') THEN
    ALTER TABLE public.bookings
      ADD CONSTRAINT bookings_guest_email_valid
      CHECK (length(guest_email) <= 254 AND guest_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$') NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bookings_guest_phone_valid') THEN
    ALTER TABLE public.bookings
      ADD CONSTRAINT bookings_guest_phone_valid
      CHECK (
        guest_phone !~ '[^0-9+(). -]'
        AND length(regexp_replace(guest_phone, '[^0-9]', '', 'g')) BETWEEN 7 AND 15
      ) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bookings_dates_ordered') THEN
    ALTER TABLE public.bookings
      ADD CONSTRAINT bookings_dates_ordered CHECK (check_out > check_in) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bookings_guest_count_valid') THEN
    ALTER TABLE public.bookings
      ADD CONSTRAINT bookings_guest_count_valid CHECK (guests_count BETWEEN 1 AND 20) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'bookings_special_requests_length') THEN
    ALTER TABLE public.bookings
      ADD CONSTRAINT bookings_special_requests_length
      CHECK (special_requests IS NULL OR length(special_requests) <= 1000) NOT VALID;
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.validate_booking_dates()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF (TG_OP = 'INSERT' OR NEW.check_in IS DISTINCT FROM OLD.check_in)
    AND NEW.check_in < current_date THEN
    RAISE EXCEPTION 'Check-in date cannot be in the past'
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS validate_booking_dates_before_write ON public.bookings;
CREATE TRIGGER validate_booking_dates_before_write
  BEFORE INSERT OR UPDATE OF check_in ON public.bookings
  FOR EACH ROW EXECUTE FUNCTION public.validate_booking_dates();

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'reviews_reviewer_name_valid') THEN
    ALTER TABLE public.reviews
      ADD CONSTRAINT reviews_reviewer_name_valid
      CHECK (length(btrim(reviewer_name)) BETWEEN 1 AND 100) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'reviews_comment_valid') THEN
    ALTER TABLE public.reviews
      ADD CONSTRAINT reviews_comment_valid
      CHECK (length(btrim(comment)) BETWEEN 1 AND 2000) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'contact_inquiries_sender_name_valid') THEN
    ALTER TABLE public.contact_inquiries
      ADD CONSTRAINT contact_inquiries_sender_name_valid
      CHECK (length(btrim(sender_name)) BETWEEN 1 AND 100) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'contact_inquiries_email_valid') THEN
    ALTER TABLE public.contact_inquiries
      ADD CONSTRAINT contact_inquiries_email_valid
      CHECK (
        length(sender_email) <= 254
        AND sender_email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$'
      ) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'contact_inquiries_subject_valid') THEN
    ALTER TABLE public.contact_inquiries
      ADD CONSTRAINT contact_inquiries_subject_valid
      CHECK (length(btrim(subject)) BETWEEN 1 AND 150) NOT VALID;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'contact_inquiries_message_valid') THEN
    ALTER TABLE public.contact_inquiries
      ADD CONSTRAINT contact_inquiries_message_valid
      CHECK (length(btrim(message)) BETWEEN 1 AND 2000) NOT VALID;
  END IF;
END $$;

DROP POLICY IF EXISTS "Anyone can create bookings" ON public.bookings;
CREATE POLICY "Anyone can create pending bookings" ON public.bookings
  FOR INSERT TO anon, authenticated
  WITH CHECK (status = 'pending');

DROP POLICY IF EXISTS "Anyone can submit reviews" ON public.reviews;
CREATE POLICY "Anyone can submit unapproved reviews" ON public.reviews
  FOR INSERT TO anon, authenticated
  WITH CHECK (is_approved = false);

DROP POLICY IF EXISTS "Anyone can submit contact inquiries" ON public.contact_inquiries;
CREATE POLICY "Anyone can submit contact inquiries" ON public.contact_inquiries
  FOR INSERT TO anon, authenticated
  WITH CHECK (true);

REVOKE INSERT ON public.bookings, public.reviews, public.contact_inquiries
  FROM anon, authenticated;
GRANT INSERT ON public.bookings, public.reviews, public.contact_inquiries
  TO service_role;

CREATE TABLE IF NOT EXISTS public.public_submission_rate_limits (
  form_type TEXT NOT NULL CHECK (form_type IN ('booking', 'contact', 'review')),
  ip_hash TEXT NOT NULL CHECK (ip_hash ~ '^[a-f0-9]{64}$'),
  window_started_at TIMESTAMPTZ NOT NULL,
  submission_count INTEGER NOT NULL CHECK (submission_count > 0),
  PRIMARY KEY (form_type, ip_hash)
);

ALTER TABLE public.public_submission_rate_limits ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.public_submission_rate_limits FROM PUBLIC, anon, authenticated;
GRANT ALL ON public.public_submission_rate_limits TO service_role;

CREATE OR REPLACE FUNCTION public.consume_public_submission_rate_limit(
  p_form_type TEXT,
  p_ip_hash TEXT,
  p_limit INTEGER DEFAULT 5,
  p_window_seconds INTEGER DEFAULT 600
)
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_count INTEGER;
  v_now TIMESTAMPTZ := now();
BEGIN
  IF p_form_type NOT IN ('booking', 'contact', 'review')
    OR p_ip_hash !~ '^[a-f0-9]{64}$'
    OR p_limit < 1
    OR p_window_seconds < 1 THEN
    RAISE EXCEPTION 'Invalid rate-limit parameters';
  END IF;

  DELETE FROM public.public_submission_rate_limits
  WHERE window_started_at < v_now - INTERVAL '2 days';

  INSERT INTO public.public_submission_rate_limits AS limits (
    form_type, ip_hash, window_started_at, submission_count
  )
  VALUES (p_form_type, p_ip_hash, v_now, 1)
  ON CONFLICT (form_type, ip_hash) DO UPDATE
    SET window_started_at = CASE
          WHEN limits.window_started_at <= v_now - make_interval(secs => p_window_seconds)
            THEN v_now
          ELSE limits.window_started_at
        END,
        submission_count = CASE
          WHEN limits.window_started_at <= v_now - make_interval(secs => p_window_seconds)
            THEN 1
          ELSE limits.submission_count + 1
        END
  RETURNING submission_count INTO v_count;

  RETURN v_count <= p_limit;
END;
$$;

REVOKE ALL ON FUNCTION public.consume_public_submission_rate_limit(TEXT, TEXT, INTEGER, INTEGER)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.consume_public_submission_rate_limit(TEXT, TEXT, INTEGER, INTEGER)
  TO service_role;
