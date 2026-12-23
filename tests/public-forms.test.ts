import { describe, expect, it, vi } from "vitest";
import { authenticateAdmin, type AdminAuthAdapter } from "../src/lib/admin-auth";
import { createReviewSubmission } from "../src/lib/public-form-payload";
import { validateBookingForm } from "../src/lib/public-form-validation";
import { estimateRoomStay, formatRoomRate } from "../src/lib/room-prices";
import { normalizeWhatsAppNumber } from "../src/lib/whatsapp";

describe("booking validation", () => {
  const validForm = {
    name: "A Guest",
    email: "guest@example.com",
    phone: "+266 5894 3042",
    checkIn: "2026-12-24",
    checkOut: "2026-12-27",
    roomType: "Couple Room",
    guests: "2",
    rooms: "1",
    message: "",
  };
  const today = new Date(2026, 11, 23, 12);

  it("accepts a complete future booking", () => {
    expect(validateBookingForm(validForm, today)).toBeNull();
  });

  it.each([
    ["past check-in", { checkIn: "2026-12-22" }],
    ["reversed dates", { checkIn: "2026-12-27", checkOut: "2026-12-26" }],
    ["invalid email", { email: "not-an-email" }],
    ["invalid phone", { phone: "12x" }],
    ["missing required room", { roomType: "" }],
  ])("rejects %s", (_description, changes) => {
    expect(validateBookingForm({ ...validForm, ...changes }, today)).not.toBeNull();
  });
});

describe("database-driven room prices", () => {
  it("shows the current database price and note", () => {
    expect(
      formatRoomRate({
        room_type: "Couple Room",
        price: "M975.00",
        price_note: "per night",
        room_count: 2,
      }),
    ).toBe("Couple Room — M975.00 per night");
  });

  it("calculates an estimated total using nights and room count", () => {
    expect(estimateRoomStay("M975.00", "2026-12-24", "2026-12-27", 2)).toBe("M5850.00");
    expect(estimateRoomStay("Contact us", "2026-12-24", "2026-12-27", 2)).toBeNull();
    expect(estimateRoomStay("M975.00", "", "", 1)).toBeNull();
    expect(estimateRoomStay("M975.00", "invalid", "invalid", 1)).toBeNull();
  });
});

describe("WhatsApp number formatting", () => {
  it.each([
    ["58943042", "26658943042"],
    ["058943042", "26658943042"],
    ["+266 5894 3042", "26658943042"],
    ["0044 20 1234 5678", "442012345678"],
  ])("normalizes %s", (phone, expected) => {
    expect(normalizeWhatsAppNumber(phone)).toBe(expected);
  });
});

describe("public review submission", () => {
  it("does not allow review input to set approval state", () => {
    const submission = createReviewSubmission("greater-heights", "Guest", 5, "Lovely stay");
    expect(submission).toEqual({
      guest_house: "greater-heights",
      reviewer_name: "Guest",
      rating: 5,
      comment: "Lovely stay",
    });
    expect(submission).not.toHaveProperty("is_approved");
  });
});

describe("admin login", () => {
  function createAuth(overrides: Partial<AdminAuthAdapter> = {}): AdminAuthAdapter {
    return {
      signInWithPassword: vi.fn().mockResolvedValue({
        data: { user: { id: "admin-user" } },
        error: null,
      }),
      hasAdminRole: vi.fn().mockResolvedValue({ data: true, error: null }),
      signOut: vi.fn().mockResolvedValue(undefined),
      ...overrides,
    };
  }

  it("allows an authenticated admin", async () => {
    const auth = createAuth();
    await expect(authenticateAdmin("admin@example.com", "secret", auth)).resolves.toEqual({
      ok: true,
    });
    expect(auth.hasAdminRole).toHaveBeenCalledWith("admin-user");
    expect(auth.signOut).not.toHaveBeenCalled();
  });

  it("signs out an authenticated non-admin", async () => {
    const auth = createAuth({
      hasAdminRole: vi.fn().mockResolvedValue({ data: false, error: null }),
    });
    const result = await authenticateAdmin("guest@example.com", "secret", auth);
    expect(result).toMatchObject({ ok: false });
    expect(auth.signOut).toHaveBeenCalledOnce();
  });

  it("shows a clear credential error", async () => {
    const auth = createAuth({
      signInWithPassword: vi.fn().mockResolvedValue({
        data: { user: null },
        error: { message: "Invalid login credentials" },
      }),
    });
    await expect(authenticateAdmin("admin@example.com", "wrong", auth)).resolves.toEqual({
      ok: false,
      message: "Incorrect email or password. Please try again.",
    });
    expect(auth.hasAdminRole).not.toHaveBeenCalled();
  });
});
