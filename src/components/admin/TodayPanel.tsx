import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, Check, Clock3, LogOut, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

type Booking = Tables<"bookings">;
type RoomPrice = Tables<"room_prices">;

const dateKey = (date: Date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

function Metric({
  label,
  value,
  detail,
  icon: Icon,
}: {
  label: string;
  value: number | string;
  detail: string;
  icon: typeof Users;
}) {
  return (
    <article className="rounded-2xl border border-border bg-card p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">{label}</p>
          <p className="mt-1 text-3xl font-semibold tabular-nums text-foreground">{value}</p>
          <p className="mt-1 text-xs text-muted-foreground">{detail}</p>
        </div>
        <span className="rounded-xl bg-gold/15 p-2.5 text-gold-dark">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
      </div>
    </article>
  );
}

export function TodayPanel({ house }: { house: string }) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [prices, setPrices] = useState<RoomPrice[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError("");
    const [bookingResult, priceResult] = await Promise.all([
      supabase.from("bookings").select("*").eq("guest_house", house),
      supabase.from("room_prices").select("*").eq("guest_house", house).order("display_order"),
    ]);
    if (bookingResult.error || priceResult.error) {
      setError(
        bookingResult.error?.message ||
          priceResult.error?.message ||
          "Dashboard data could not be loaded.",
      );
      setLoading(false);
      return;
    }
    setBookings(bookingResult.data || []);
    setPrices(priceResult.data || []);
    setLoading(false);
  }, [house]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  const today = dateKey(new Date());
  const upcomingDates = useMemo(
    () =>
      Array.from({ length: 7 }, (_, index) => {
        const date = new Date();
        date.setDate(date.getDate() + index);
        return date;
      }),
    [],
  );
  const activeBookings = bookings.filter((booking) => booking.status !== "cancelled");
  const pending = activeBookings.filter((booking) => booking.status === "pending");
  const arrivals = activeBookings.filter(
    (booking) => booking.check_in === today && booking.status === "confirmed",
  );
  const departures = activeBookings.filter(
    (booking) => booking.check_out === today && booking.status === "confirmed",
  );
  const occupied = activeBookings
    .filter(
      (booking) =>
        booking.status === "confirmed" && booking.check_in <= today && booking.check_out > today,
    )
    .reduce((total, booking) => total + (booking.rooms_count || 1), 0);
  const capacity =
    prices.reduce((total, price) => total + (price.room_count || 1), 0) ||
    new Set(activeBookings.map((booking) => booking.room_type)).size;
  const roomTypes = prices.length
    ? prices.map((price) => ({ roomType: price.room_type, capacity: price.room_count || 1 }))
    : Array.from(new Set(activeBookings.map((booking) => booking.room_type))).map((roomType) => ({
        roomType,
        capacity: 1,
      }));
  const roomsBookedOn = (roomType: string, date: string) =>
    activeBookings
      .filter(
        (booking) =>
          booking.room_type === roomType &&
          ["pending", "confirmed"].includes(booking.status) &&
          booking.check_in <= date &&
          booking.check_out > date,
      )
      .reduce((total, booking) => total + (booking.rooms_count || 1), 0);

  const updateStatus = async (booking: Booking, status: "confirmed" | "cancelled") => {
    if (
      status === "cancelled" &&
      !window.confirm(`Decline the request from ${booking.guest_name}?`)
    ) {
      return;
    }
    const { error: updateError } = await supabase
      .from("bookings")
      .update({ status })
      .eq("id", booking.id);
    if (updateError) {
      window.alert(`Booking could not be updated: ${updateError.message}`);
      return;
    }
    window.alert(status === "confirmed" ? "Booking confirmed." : "Booking request declined.");
    await fetchData();
  };

  if (loading) {
    return (
      <div className="h-40 animate-pulse rounded-2xl bg-muted" aria-label="Loading dashboard" />
    );
  }

  if (error) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm"
      >
        {error}
        <button className="ml-3 min-h-11 underline" onClick={() => void fetchData()}>
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-6">
      <section aria-label="Today's overview" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Metric
          label="Pending requests"
          value={pending.length}
          detail="Need your attention"
          icon={Clock3}
        />
        <Metric
          label="Arrivals today"
          value={arrivals.length}
          detail="Confirmed check-ins"
          icon={CalendarDays}
        />
        <Metric
          label="Departures today"
          value={departures.length}
          detail="Confirmed check-outs"
          icon={LogOut}
        />
        <Metric
          label="Occupied rooms"
          value={`${occupied} / ${capacity}`}
          detail="Confirmed stays today"
          icon={Users}
        />
      </section>

      <section className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2">
        {[
          { title: "Arrivals today", items: arrivals, empty: "No confirmed arrivals today." },
          { title: "Departures today", items: departures, empty: "No confirmed departures today." },
        ].map((group) => (
          <div key={group.title} className="rounded-2xl border border-border bg-card p-4">
            <h2 className="mb-3 font-heading text-xl text-foreground">{group.title}</h2>
            {group.items.length === 0 ? (
              <p className="text-sm text-muted-foreground">{group.empty}</p>
            ) : (
              <ul className="space-y-2">
                {group.items.map((booking) => (
                  <li
                    key={booking.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/50 px-3 py-2"
                  >
                    <span className="font-medium text-foreground">{booking.guest_name}</span>
                    <span className="text-sm text-muted-foreground">
                      {booking.room_type} · {booking.rooms_count || 1} room(s)
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </section>

      <section className="grid min-w-0 grid-cols-1 gap-5 xl:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)]">
        <div className="min-w-0 rounded-2xl border border-border bg-card p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="font-heading text-xl text-foreground">Pending requests</h2>
            <span className="rounded-full bg-gold/15 px-3 py-1 text-xs font-semibold text-gold-dark">
              {pending.length}
            </span>
          </div>
          {pending.length === 0 ? (
            <p className="rounded-xl bg-muted/60 p-4 text-sm text-muted-foreground">
              You’re all caught up. New booking requests will appear here.
            </p>
          ) : (
            <ul className="space-y-3">
              {pending.map((booking) => (
                <li key={booking.id} className="rounded-xl border border-border p-3">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="font-semibold text-foreground">{booking.guest_name}</p>
                      <p className="text-sm text-muted-foreground">
                        {booking.room_type} · {booking.check_in} → {booking.check_out}
                      </p>
                      <p className="break-all text-xs text-muted-foreground">
                        {booking.guest_email} · {booking.guest_phone}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => void updateStatus(booking, "confirmed")}
                        className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-emerald-700 px-3 text-sm font-medium text-white"
                      >
                        <Check className="h-4 w-4" /> Confirm
                      </button>
                      <button
                        onClick={() => void updateStatus(booking, "cancelled")}
                        className="inline-flex min-h-11 items-center rounded-lg border border-border px-3 text-sm font-medium text-foreground"
                      >
                        Decline
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="min-w-0 rounded-2xl border border-border bg-card p-4 sm:p-5">
          <div className="mb-4 flex items-center justify-between gap-3">
            <h2 className="font-heading text-xl text-foreground">Next 7 days</h2>
            <CalendarDays className="h-5 w-5 text-gold-dark" aria-hidden="true" />
          </div>
          {roomTypes.length === 0 ? (
            <p className="rounded-xl bg-muted/60 p-4 text-sm text-muted-foreground">
              Add room types and inventory to see bookings across the next week.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-border">
                    <th
                      scope="col"
                      className="sticky left-0 bg-card py-2 pr-3 text-xs font-semibold text-muted-foreground"
                    >
                      Room type
                    </th>
                    {upcomingDates.map((date) => (
                      <th key={dateKey(date)} scope="col" className="px-2 py-2 text-center">
                        <span className="block text-xs font-semibold text-foreground">
                          {date.toLocaleDateString(undefined, { weekday: "short" })}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {date.toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {roomTypes.map(({ roomType, capacity: roomCapacity }) => (
                    <tr key={roomType} className="border-b border-border/70 last:border-0">
                      <th
                        scope="row"
                        className="sticky left-0 bg-card py-3 pr-3 text-sm font-medium text-foreground"
                      >
                        {roomType}
                        <span className="block text-xs font-normal text-muted-foreground">
                          {roomCapacity} room(s)
                        </span>
                      </th>
                      {upcomingDates.map((date) => {
                        const booked = roomsBookedOn(roomType, dateKey(date));
                        const full = booked >= roomCapacity;
                        return (
                          <td key={dateKey(date)} className="px-2 py-2 text-center">
                            <span
                              className={`inline-flex min-w-10 justify-center rounded-md px-2 py-1 text-xs font-semibold ${
                                full
                                  ? "bg-gold-dark text-white"
                                  : booked > 0
                                    ? "bg-gold/15 text-gold-dark"
                                    : "bg-muted text-muted-foreground"
                              }`}
                              title={`${booked} of ${roomCapacity} ${roomType} room(s) booked`}
                            >
                              {booked}
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
