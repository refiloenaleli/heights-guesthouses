import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { ArrowLeft } from "lucide-react";
import { useGuestHouse } from "@/lib/guest-house-context";
import { whatsappHref } from "@/lib/whatsapp";
import { submitPublicForm } from "@/lib/public-form";
import { validateBookingForm, type BookingFormValues } from "@/lib/public-form-validation";
import { estimateRoomStay, formatRoomRate, type RoomRate } from "@/lib/room-prices";
import { useRoomPrices } from "@/lib/use-room-prices";
import { createPageHead } from "@/lib/site-seo";

export const Route = createFileRoute("/booking")({
  head: () =>
    createPageHead(
      "/booking",
      "Request a Booking | Heights Guest Houses",
      "Choose your guest house, room, and dates to request a stay. The guest house will confirm availability directly.",
    ),
  component: BookingPage,
});

type SavedBooking = {
  id: string;
  guestName: string;
  email: string;
  phone: string;
  checkIn: string;
  checkOut: string;
  roomType: string;
  guests: string;
  rooms: string;
  estimatedTotal: string | null;
  specialRequests: string;
  quotedPrice: string;
  priceNote: string | null;
  houseName: string;
  contactEmail: string;
  whatsappNumbers: string[];
  bookingMessage: string;
};

const createEmptyForm = (): BookingFormValues => ({
  name: "",
  email: "",
  phone: "",
  checkIn: "",
  checkOut: "",
  roomType: "",
  guests: "1",
  rooms: "1",
  message: "",
});

function getLocalDateInputValue(): string {
  const now = new Date();
  const localTime = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return localTime.toISOString().slice(0, 10);
}

function BookingPage() {
  const { houseName, whatsappNumbers, email, activeHouse } = useGuestHouse();
  const [form, setForm] = useState<BookingFormValues>(createEmptyForm);
  const { prices, loading: loadingRates, error: rateError } = useRoomPrices(activeHouse);
  const roomRates = useMemo(
    () =>
      prices.map((price) => ({
        room_type: price.room_type,
        price: price.price,
        price_note: price.price_note,
        room_count: price.room_count,
      })),
    [prices],
  );
  const [submitting, setSubmitting] = useState(false);
  const [savedBooking, setSavedBooking] = useState<SavedBooking | null>(null);
  const [website, setWebsite] = useState("");
  const [saveError, setSaveError] = useState("");

  useEffect(() => {
    setForm((current) => ({
      ...current,
      roomType: roomRates.some((rate) => rate.room_type === current.roomType)
        ? current.roomType
        : (roomRates[0]?.room_type ?? ""),
    }));
  }, [roomRates]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ) => {
    setForm((current) => ({
      ...current,
      [e.target.name]: e.target.value,
      ...(e.target.name === "roomType" ? { rooms: "1" } : {}),
    }));
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaveError("");
    const validationError = validateBookingForm(form);
    if (validationError) {
      setSaveError(validationError);
      return;
    }

    const selectedRate = roomRates.find((rate) => rate.room_type === form.roomType);
    if (!selectedRate) {
      setSaveError("That room rate is no longer available. Refresh the page and try again.");
      return;
    }

    setSubmitting(true);
    try {
      const result = await submitPublicForm(
        "booking",
        {
        guest_house: activeHouse,
          guest_name: form.name.trim(),
          guest_email: form.email.trim(),
          guest_phone: form.phone.trim(),
          check_in: form.checkIn,
          check_out: form.checkOut,
          room_type: form.roomType,
          guests_count: Number(form.guests),
          rooms_count: Number(form.rooms),
          special_requests: form.message.trim(),
        },
        website,
      );
      const bookingMessage = `Hello, I would like to confirm my booking request at ${houseName}.\n\nName: ${form.name.trim()}\nCheck-in: ${form.checkIn}\nCheck-out: ${form.checkOut}\nRoom: ${form.rooms} × ${form.roomType}\nRate: ${result.quotedPrice || selectedRate.price} ${result.priceNote ?? selectedRate.price_note ?? ""}\nGuests: ${form.guests}\nPhone: ${form.phone.trim()}\n\n${form.message.trim()}`;
      setSavedBooking({
        id: result.id,
        guestName: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        checkIn: form.checkIn,
        checkOut: form.checkOut,
        roomType: form.roomType,
        guests: form.guests,
        rooms: form.rooms,
        estimatedTotal: estimateRoomStay(
          result.quotedPrice || selectedRate.price,
          form.checkIn,
          form.checkOut,
          Number(form.rooms),
        ),
        specialRequests: form.message.trim(),
        quotedPrice: result.quotedPrice || selectedRate.price,
        priceNote: result.priceNote ?? selectedRate.price_note,
        houseName,
        contactEmail: email,
        whatsappNumbers,
        bookingMessage,
      });
    } catch (error) {
      setSaveError(
        error instanceof Error
          ? `We couldn't save your booking request: ${error.message}`
          : "We couldn't save your booking request. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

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
      <section className="bg-charcoal px-4 pb-20 pt-36 text-center">
        <span className="section-label text-gold-light">YOUR STAY STARTS HERE</span>
        <h1 className="section-title text-warm-white mt-2">Make yourself at home.</h1>
        <p className="mt-3 max-w-xl mx-auto text-sm text-warm-white/60">
          Tell us when you're coming, what you need and which Heights feels right for you. We'll
          take care of the rest.
        </p>
      </section>

      <section className="py-16 bg-background">
        <div className="mx-auto max-w-2xl px-4">
          {savedBooking ? (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-card border border-border p-8 text-center"
              role="status"
            >
              <h2 className="font-heading text-2xl text-foreground mb-3">
                Your booking request has been saved.
              </h2>
              <p className="text-sm text-muted-foreground mb-6">
                Request {savedBooking.id.slice(0, 8)} is pending with {savedBooking.houseName}.
                Your stay is not confirmed until the guest house confirms availability.
              </p>
              <dl className="mx-auto mb-6 grid max-w-lg grid-cols-1 gap-2 text-left text-sm sm:grid-cols-2">
                <div>
                  <dt className="font-medium text-foreground">Guest</dt>
                  <dd className="text-muted-foreground">{savedBooking.guestName}</dd>
                </div>
                <div>
                  <dt className="font-medium text-foreground">Contact</dt>
                  <dd className="text-muted-foreground">
                    {savedBooking.email} · {savedBooking.phone}
                  </dd>
                </div>
                <div>
                  <dt className="font-medium text-foreground">Stay</dt>
                  <dd className="text-muted-foreground">
                    {savedBooking.checkIn} to {savedBooking.checkOut}
                  </dd>
                </div>
                <div>
                  <dt className="font-medium text-foreground">Room and rate</dt>
                  <dd className="text-muted-foreground">
                    {savedBooking.rooms} × {savedBooking.roomType} · {savedBooking.quotedPrice}{" "}
                    {savedBooking.priceNote || "per night"}
                  </dd>
                </div>
                <div>
                  <dt className="font-medium text-foreground">Estimated stay total</dt>
                  <dd className="text-muted-foreground">
                    {savedBooking.estimatedTotal || "The guest house will confirm the total"}
                    <span className="block text-xs">
                      Estimate only; final availability and charges are confirmed by the guest house.
                    </span>
                  </dd>
                </div>
                <div>
                  <dt className="font-medium text-foreground">Guests</dt>
                  <dd className="text-muted-foreground">{savedBooking.guests}</dd>
                </div>
                {savedBooking.specialRequests && (
                  <div className="sm:col-span-2">
                    <dt className="font-medium text-foreground">Special requests</dt>
                    <dd className="text-muted-foreground">{savedBooking.specialRequests}</dd>
                  </div>
                )}
              </dl>
              <p className="mb-3 text-sm text-muted-foreground">
                Next, contact the guest house to confirm your dates:
              </p>
              <div className="mb-6 flex flex-col justify-center gap-3 sm:flex-row">
                {savedBooking.whatsappNumbers.map((number) => (
                  <a
                    key={number}
                    href={whatsappHref(number, savedBooking.bookingMessage)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn-gold"
                  >
                    Continue on WhatsApp
                  </a>
                ))}
                <a
                  href={`mailto:${savedBooking.contactEmail}?subject=${encodeURIComponent(`Booking Request - ${savedBooking.houseName}`)}&body=${encodeURIComponent(savedBooking.bookingMessage)}`}
                  className="btn-gold-outline"
                >
                  Continue by email
                </a>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSavedBooking(null);
                  setForm(createEmptyForm());
                  setSaveError("");
                }}
                className="btn-gold-outline"
              >
                Make Another Booking
              </button>
            </motion.div>
          ) : (
            <motion.form
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-card border border-border p-5 sm:p-8"
              onSubmit={handleSubmit}
              noValidate
            >
              <div className="space-y-4">
                {saveError && (
                  <div
                    role="alert"
                    className="border border-destructive/30 bg-destructive/10 px-4 py-3 text-sm text-destructive"
                  >
                    {saveError}
                  </div>
                )}
                {rateError && (
                  <p role="alert" className="text-sm text-destructive">
                    {rateError}
                  </p>
                )}
                <div aria-hidden="true" className="absolute left-[-10000px]">
                  <label htmlFor="booking-website">Leave this field empty</label>
                  <input
                    id="booking-website"
                    name="website"
                    value={website}
                    onChange={(event) => setWebsite(event.target.value)}
                    tabIndex={-1}
                    autoComplete="off"
                  />
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="text-xs tracking-widest uppercase text-muted-foreground mb-1 block">
                      Full Name
                    </label>
                    <input
                      name="name"
                      value={form.name}
                      onChange={handleChange}
                      required
                      maxLength={100}
                      autoComplete="name"
                      className="w-full min-w-0 border border-border bg-background px-3 py-3 text-sm text-foreground caret-gold placeholder:text-muted-foreground focus:outline-none focus:border-gold-dark sm:px-4"
                    />
                  </div>
                  <div>
                    <label className="text-xs tracking-widest uppercase text-muted-foreground mb-1 block">
                      Phone
                    </label>
                    <input
                      name="phone"
                      type="tel"
                      value={form.phone}
                      onChange={handleChange}
                      required
                      maxLength={24}
                      autoComplete="tel"
                      className="w-full min-w-0 border border-border bg-background px-3 py-3 text-sm text-foreground caret-gold placeholder:text-muted-foreground focus:outline-none focus:border-gold-dark sm:px-4"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs tracking-widest uppercase text-muted-foreground mb-1 block">
                    Email
                  </label>
                  <input
                    name="email"
                    type="email"
                    value={form.email}
                    onChange={handleChange}
                    required
                    maxLength={254}
                    autoComplete="email"
                    className="w-full min-w-0 border border-border bg-background px-3 py-3 text-sm text-foreground caret-gold placeholder:text-muted-foreground focus:outline-none focus:border-gold-dark sm:px-4"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="text-xs tracking-widest uppercase text-muted-foreground mb-1 block">
                      Check-in
                    </label>
                    <input
                      name="checkIn"
                      type="date"
                      min={getLocalDateInputValue()}
                      value={form.checkIn}
                      onChange={handleChange}
                      required
                      className="w-full min-w-0 border border-border bg-background px-3 py-3 text-sm text-foreground caret-gold focus:outline-none focus:border-gold-dark sm:px-4"
                    />
                  </div>
                  <div>
                    <label className="text-xs tracking-widest uppercase text-muted-foreground mb-1 block">
                      Check-out
                    </label>
                    <input
                      name="checkOut"
                      type="date"
                      min={form.checkIn || getLocalDateInputValue()}
                      value={form.checkOut}
                      onChange={handleChange}
                      required
                      className="w-full min-w-0 border border-border bg-background px-3 py-3 text-sm text-foreground caret-gold focus:outline-none focus:border-gold-dark sm:px-4"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="text-xs tracking-widest uppercase text-muted-foreground mb-1 block">
                      Room Type
                    </label>
                    <select
                      name="roomType"
                      value={form.roomType}
                      onChange={handleChange}
                      required
                      disabled={loadingRates || roomRates.length === 0}
                      className="w-full min-w-0 border border-border bg-background px-3 py-3 text-sm text-foreground focus:outline-none focus:border-gold-dark sm:px-4"
                    >
                      <option value="">Select a room</option>
                      {roomRates.map((rate) => (
                        <option key={rate.room_type} value={rate.room_type}>
                          {formatRoomRate(rate)}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs tracking-widest uppercase text-muted-foreground mb-1 block">
                      Rooms
                    </label>
                    <select
                      name="rooms"
                      value={form.rooms}
                      onChange={handleChange}
                      className="w-full min-w-0 border border-border bg-background px-3 py-3 text-sm text-foreground focus:outline-none focus:border-gold-dark sm:px-4"
                    >
                      {Array.from(
                        {
                          length: Math.min(
                            20,
                            roomRates.find((rate) => rate.room_type === form.roomType)?.room_count ||
                              1,
                          ),
                        },
                        (_, index) => index + 1,
                      ).map((count) => (
                        <option key={count} value={count}>
                          {count} {count === 1 ? "Room" : "Rooms"}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs tracking-widest uppercase text-muted-foreground mb-1 block">
                      Guests
                    </label>
                    <select
                      name="guests"
                      value={form.guests}
                      onChange={handleChange}
                      className="w-full min-w-0 border border-border bg-background px-3 py-3 text-sm text-foreground focus:outline-none focus:border-gold-dark sm:px-4"
                    >
                      {[1, 2, 3, 4, 5].map((n) => (
                        <option key={n} value={n}>
                          {n} {n === 1 ? "Guest" : "Guests"}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {(() => {
                  const selectedRate = roomRates.find((rate) => rate.room_type === form.roomType);
                  const estimate = selectedRate
                    ? estimateRoomStay(
                        selectedRate.price,
                        form.checkIn,
                        form.checkOut,
                        Number(form.rooms),
                      )
                    : null;
                  return estimate ? (
                    <p className="rounded-lg bg-gold/10 px-4 py-3 text-sm text-foreground">
                      Estimated stay total: <strong>{estimate}</strong>
                      <span className="block text-xs text-muted-foreground">
                        Based on the current room rate; the guest house confirms the final amount.
                      </span>
                    </p>
                  ) : null;
                })()}

                <div>
                  <label className="text-xs tracking-widest uppercase text-muted-foreground mb-1 block">
                    Special Requests
                  </label>
                  <textarea
                    name="message"
                    value={form.message}
                    onChange={handleChange}
                    rows={3}
                    maxLength={1000}
                    className="w-full min-w-0 resize-y border border-border bg-background px-3 py-3 text-sm text-foreground caret-gold placeholder:text-muted-foreground focus:outline-none focus:border-gold-dark sm:px-4"
                  />
                </div>

                <div className="pt-2">
                  <button
                    type="submit"
                    disabled={submitting || loadingRates || !!rateError || roomRates.length === 0}
                    className="btn-gold w-full disabled:opacity-50"
                  >
                    {submitting ? "Saving request..." : "Submit booking request"}
                  </button>
                  <p className="mt-3 text-center text-xs text-muted-foreground">
                    Your request is saved as pending; the guest house must confirm availability.
                  </p>
                </div>
              </div>
            </motion.form>
          )}
        </div>
      </section>
    </>
  );
}
