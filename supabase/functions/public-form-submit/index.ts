import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const encoder = new TextEncoder();
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phonePattern = /^[+().\-\s\d]+$/;
const allowedHouses = new Set(["greater-heights", "new-heights"]);
const allowedOrigins = new Set([
  "https://www.staywithheights.co.ls",
  "https://staywithheights.co.ls",
  "http://localhost:8080",
  "http://127.0.0.1:8080",
]);
const maxAttempts = 5;
const windowSeconds = 600;
const publicSiteOrigin = "https://www.staywithheights.co.ls";

type FormType = "booking" | "contact" | "review";
type JsonRecord = Record<string, unknown>;

function corsHeaders(origin: string | null) {
  return {
    "Access-Control-Allow-Origin": origin && allowedOrigins.has(origin) ? origin : publicSiteOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Content-Type": "application/json",
    Vary: "Origin",
  };
}

function jsonResponse(status: number, body: JsonRecord, origin: string | null): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: corsHeaders(origin),
  });
}

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredText(value: unknown, maxLength: number): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= maxLength;
}

function validEmail(value: unknown): value is string {
  return typeof value === "string" && value.length <= 254 && emailPattern.test(value.trim());
}

function validPhone(value: unknown): value is string {
  if (typeof value !== "string" || !phonePattern.test(value)) return false;
  const digits = value.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 15;
}

function validIsoDate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function todayIsoDate(): string {
  const now = new Date();
  const year = now.getUTCFullYear();
  const month = String(now.getUTCMonth() + 1).padStart(2, "0");
  const day = String(now.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

async function hashClientIp(ip: string, secret: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(ip));
  return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, "0")).join(
    "",
  );
}

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("origin");
  const respond = (status: number, body: JsonRecord) => jsonResponse(status, body, origin);

  if (origin && !allowedOrigins.has(origin)) {
    return respond(403, { error: "Origin is not allowed." });
  }
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders(origin) });
  }
  if (request.method !== "POST") {
    return respond(405, { error: "Method not allowed." });
  }

  const contentLength = Number(request.headers.get("content-length") || "0");
  if (contentLength > 8192) return respond(413, { error: "Submission is too large." });

  let body: unknown;
  try {
    const rawBody = await request.text();
    if (rawBody.length > 8192) return respond(413, { error: "Submission is too large." });
    body = JSON.parse(rawBody);
  } catch {
    return respond(400, { error: "Submission must contain valid JSON." });
  }

  if (!isRecord(body) || !isRecord(body.data)) {
    return respond(400, { error: "Submission data is missing." });
  }
  if (typeof body.website === "string" && body.website.trim()) {
    return respond(400, { error: "Submission could not be accepted." });
  }

  const formType = body.formType;
  if (formType !== "booking" && formType !== "contact" && formType !== "review") {
    return respond(400, { error: "Unknown submission type." });
  }

  const ip =
    request.headers.get("cf-connecting-ip") ||
    request.headers.get("x-real-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  if (!ip) return respond(503, { error: "Submission service is temporarily unavailable." });

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (!supabaseUrl || !serviceRoleKey) {
    return respond(503, { error: "Submission service is not configured." });
  }

  const client = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  try {
    const ipHash = await hashClientIp(ip, serviceRoleKey);
    const { data: allowed, error: rateLimitError } = await client.rpc(
      "consume_public_submission_rate_limit",
      {
        p_form_type: formType,
        p_ip_hash: ipHash,
        p_limit: maxAttempts,
        p_window_seconds: windowSeconds,
      },
    );
    if (rateLimitError) throw rateLimitError;
    if (!allowed) {
      return respond(429, { error: "Too many requests. Please try again in 10 minutes." });
    }

    const values = body.data;
    let insertedId: string | null = null;
    let quotedPrice: string | undefined;
    let priceNote: string | null | undefined;

    if (formType === "booking") {
      const { guest_house, guest_name, guest_email, guest_phone, check_in, check_out, room_type } =
        values;
      const guestCount = values.guests_count;
      const roomCount = values.rooms_count ?? 1;
      if (
        typeof guest_house !== "string" ||
        !allowedHouses.has(guest_house) ||
        !requiredText(guest_name, 100) ||
        !validEmail(guest_email) ||
        !validPhone(guest_phone) ||
        !validIsoDate(check_in) ||
        !validIsoDate(check_out) ||
        check_in < todayIsoDate() ||
        check_out <= check_in ||
        !requiredText(room_type, 100) ||
        !Number.isInteger(guestCount) ||
        Number(guestCount) < 1 ||
        Number(guestCount) > 20 ||
        !Number.isInteger(roomCount) ||
        Number(roomCount) < 1 ||
        Number(roomCount) > 20 ||
        (values.special_requests != null &&
          (typeof values.special_requests !== "string" || values.special_requests.length > 1000))
      ) {
        return respond(400, { error: "Check the booking details and try again." });
      }

      const { data: room, error: roomError } = await client
        .from("room_prices")
        .select("price, price_note, room_count")
        .eq("guest_house", guest_house)
        .eq("room_type", room_type)
        .maybeSingle();
      if (roomError) throw roomError;
      if (!room) return respond(400, { error: "That room is not currently available to book." });
      if (Number(roomCount) > room.room_count) {
        return respond(400, { error: "There are not enough rooms of this type for your request." });
      }

      quotedPrice = room.price;
      priceNote = room.price_note;
      const { data, error } = await client
        .from("bookings")
        .insert({
          guest_house,
          guest_name: guest_name.trim(),
          guest_email: guest_email.trim(),
          guest_phone: guest_phone.trim(),
          check_in,
          check_out,
          room_type,
          rooms_count: Number(roomCount),
          guests_count: Number(guestCount),
          special_requests:
            typeof values.special_requests === "string" && values.special_requests.trim()
              ? values.special_requests.trim()
              : null,
          quoted_price: quotedPrice,
        })
        .select("id")
        .single();
      if (error) throw error;
      insertedId = data.id;
    } else if (formType === "contact") {
      const { guest_house, sender_name, sender_email, subject, message } = values;
      if (
        typeof guest_house !== "string" ||
        !allowedHouses.has(guest_house) ||
        !requiredText(sender_name, 100) ||
        !validEmail(sender_email) ||
        !requiredText(subject, 150) ||
        !requiredText(message, 2000)
      ) {
        return respond(400, { error: "Check the contact details and try again." });
      }
      const { data, error } = await client
        .from("contact_inquiries")
        .insert({
          guest_house,
          sender_name: sender_name.trim(),
          sender_email: sender_email.trim(),
          subject: subject.trim(),
          message: message.trim(),
        })
        .select("id")
        .single();
      if (error) throw error;
      insertedId = data.id;
    } else {
      const { guest_house, reviewer_name, rating, comment } = values;
      if (
        typeof guest_house !== "string" ||
        !allowedHouses.has(guest_house) ||
        !requiredText(reviewer_name, 100) ||
        !Number.isInteger(rating) ||
        Number(rating) < 1 ||
        Number(rating) > 5 ||
        !requiredText(comment, 2000)
      ) {
        return respond(400, { error: "Check the review details and try again." });
      }
      const { data, error } = await client
        .from("reviews")
        .insert({
          guest_house,
          reviewer_name: reviewer_name.trim(),
          rating: Number(rating),
          comment: comment.trim(),
          is_approved: false,
        })
        .select("id")
        .single();
      if (error) throw error;
      insertedId = data.id;
    }

    return respond(200, {
      id: insertedId,
      ...(quotedPrice ? { quotedPrice, priceNote } : {}),
    });
  } catch (error) {
    console.error("Public form submission failed:", error);
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "23514"
    ) {
      return respond(409, { error: "Those dates no longer have enough rooms available. Please choose another date or room count." });
    }
    return respond(500, { error: "We could not save your request. Please try again shortly." });
  }
});
