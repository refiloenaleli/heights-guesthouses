import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Check, Plus, Search, Star, Trash2, Users, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { estimateRoomStay } from "@/lib/room-prices";

type Booking = Tables<"bookings">;
type Review = Tables<"reviews">;

/* ==================== BOOKINGS ==================== */
export function BookingsPanel({
  house,
  openAddRequest = 0,
}: {
  house: string;
  openAddRequest?: number;
}) {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [prices, setPrices] = useState<Tables<"room_prices">[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [showAddForm, setShowAddForm] = useState(false);
  const [formError, setFormError] = useState("");
  const [form, setForm] = useState({
    guest_name: "",
    guest_email: "",
    guest_phone: "",
    room_type: "",
    check_in: "",
    check_out: "",
    guests_count: "1",
    rooms_count: "1",
    special_requests: "",
  });

  const fetch = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    const [bookingResult, priceResult] = await Promise.all([
      supabase.from("bookings").select("*").eq("guest_house", house),
      supabase.from("room_prices").select("*").eq("guest_house", house).order("display_order"),
    ]);
    if (bookingResult.error || priceResult.error) {
      setLoadError(
        bookingResult.error?.message ||
          priceResult.error?.message ||
          "Bookings could not be loaded.",
      );
    } else {
      setBookings(bookingResult.data || []);
      setPrices(priceResult.data || []);
      if (!form.room_type && priceResult.data?.[0]) {
        setForm((current) => ({ ...current, room_type: priceResult.data[0].room_type }));
      }
    }
    setLoading(false);
  }, [house, form.room_type]);
  useEffect(() => {
    void fetch();
  }, [fetch]);
  useEffect(() => {
    if (openAddRequest > 0) setShowAddForm(true);
  }, [openAddRequest]);

  const updateStatus = async (id: string, status: string) => {
    if (status === "cancelled" && !window.confirm("Decline or cancel this booking request?")) {
      return;
    }
    const { error } = await supabase.from("bookings").update({ status }).eq("id", id);
    if (error) {
      alert(`Booking status could not be updated: ${error.message}`);
      return;
    }
    alert("Booking status updated.");
    await fetch();
  };

  const filteredBookings = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    return bookings
      .filter((booking) => statusFilter === "all" || booking.status === statusFilter)
      .filter(
        (booking) =>
          !normalizedSearch ||
          [booking.guest_name, booking.guest_email, booking.guest_phone, booking.room_type].some(
            (value) => value.toLowerCase().includes(normalizedSearch),
          ),
      )
      .sort((a, b) => {
        const priority: Record<string, number> = {
          pending: 0,
          confirmed: 1,
          completed: 2,
          cancelled: 3,
        };
        return (
          (priority[a.status] ?? 4) - (priority[b.status] ?? 4) ||
          b.created_at.localeCompare(a.created_at)
        );
      });
  }, [bookings, search, statusFilter]);

  const addManualBooking = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFormError("");
    const checkIn = new Date(`${form.check_in}T00:00:00`);
    const checkOut = new Date(`${form.check_out}T00:00:00`);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (checkIn < today || checkOut <= checkIn) {
      setFormError("Choose a check-in date today or later and a later check-out date.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.guest_email.trim())) {
      setFormError("Enter a valid guest email address.");
      return;
    }
    const phoneDigits = form.guest_phone.replace(/\D/g, "");
    if (
      !/^[+().\-\s\d]+$/.test(form.guest_phone) ||
      phoneDigits.length < 7 ||
      phoneDigits.length > 15
    ) {
      setFormError("Enter a valid guest phone number.");
      return;
    }
    const price = prices.find((item) => item.room_type === form.room_type);
    if (!price) {
      setFormError("Choose a room type with a configured price.");
      return;
    }
    if (
      !/^[1-9]\d*$/.test(form.rooms_count) ||
      Number(form.rooms_count) > price.room_count ||
      !/^[1-9]\d*$/.test(form.guests_count) ||
      Number(form.guests_count) > 20
    ) {
      setFormError("Choose a valid number of guests and no more rooms than the inventory allows.");
      return;
    }
    const { error } = await supabase.from("bookings").insert({
      guest_house: house,
      guest_name: form.guest_name.trim(),
      guest_email: form.guest_email.trim(),
      guest_phone: form.guest_phone.trim(),
      room_type: form.room_type,
      check_in: form.check_in,
      check_out: form.check_out,
      guests_count: Number(form.guests_count),
      rooms_count: Number(form.rooms_count),
      special_requests: form.special_requests.trim() || null,
      status: "confirmed",
      quoted_price: price.price,
    });
    if (error) {
      setFormError(`Booking could not be saved: ${error.message}`);
      return;
    }
    alert("Manual booking added.");
    setShowAddForm(false);
    setForm({
      guest_name: "",
      guest_email: "",
      guest_phone: "",
      room_type: prices[0]?.room_type || "",
      check_in: "",
      check_out: "",
      guests_count: "1",
      rooms_count: "1",
      special_requests: "",
    });
    await fetch();
  };

  if (loading) return <div className="h-36 animate-pulse rounded-xl bg-muted" />;
  if (loadError) {
    return (
      <div
        role="alert"
        className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm"
      >
        {loadError}{" "}
        <button className="min-h-11 underline" onClick={() => void fetch()}>
          Try again
        </button>
      </div>
    );
  }

  return (
    <div>
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-heading text-2xl text-foreground">All bookings</h2>
          <p className="text-sm text-muted-foreground">{bookings.length} total</p>
        </div>
        <button
          onClick={() => setShowAddForm(!showAddForm)}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-gold-dark px-4 text-sm font-semibold text-white"
        >
          <Plus className="h-4 w-4" /> Add booking
        </button>
      </div>
      {showAddForm && (
        <form
          onSubmit={addManualBooking}
          className="mb-6 rounded-2xl border border-border bg-muted/40 p-4 sm:p-5"
        >
          <h3 className="mb-4 font-heading text-xl text-foreground">Phone or walk-in booking</h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[
              ["guest_name", "Guest name", "text"],
              ["guest_email", "Email", "email"],
              ["guest_phone", "Phone", "tel"],
            ].map(([key, label, type]) => (
              <label key={key} className="grid gap-1 text-sm text-foreground">
                {label}
                <input
                  type={type}
                  required
                  value={form[key as "guest_name" | "guest_email" | "guest_phone"]}
                  onChange={(event) => setForm({ ...form, [key]: event.target.value })}
                  className="min-h-11 rounded-lg border border-border bg-background px-3"
                />
              </label>
            ))}
            <label className="grid gap-1 text-sm text-foreground">
              Room type
              <select
                required
                value={form.room_type}
                onChange={(event) => setForm({ ...form, room_type: event.target.value })}
                className="min-h-11 rounded-lg border border-border bg-background px-3"
              >
                {prices.map((price) => (
                  <option key={price.id} value={price.room_type}>
                    {price.room_type} · {price.price}
                  </option>
                ))}
              </select>
            </label>
            {[
              ["check_in", "Check-in"],
              ["check_out", "Check-out"],
            ].map(([key, label]) => (
              <label key={key} className="grid gap-1 text-sm text-foreground">
                {label}
                <input
                  type="date"
                  required
                  value={form[key as "check_in" | "check_out"]}
                  onChange={(event) => setForm({ ...form, [key]: event.target.value })}
                  className="min-h-11 rounded-lg border border-border bg-background px-3"
                />
              </label>
            ))}
            <label className="grid gap-1 text-sm text-foreground">
              Guests
              <input
                type="number"
                min="1"
                required
                value={form.guests_count}
                onChange={(event) => setForm({ ...form, guests_count: event.target.value })}
                className="min-h-11 rounded-lg border border-border bg-background px-3"
              />
            </label>
            <label className="grid gap-1 text-sm text-foreground">
              Rooms
              <input
                type="number"
                min="1"
                required
                value={form.rooms_count}
                onChange={(event) => setForm({ ...form, rooms_count: event.target.value })}
                className="min-h-11 rounded-lg border border-border bg-background px-3"
              />
            </label>
            <label className="grid gap-1 text-sm text-foreground sm:col-span-2 lg:col-span-3">
              Special requests
              <textarea
                rows={2}
                value={form.special_requests}
                onChange={(event) => setForm({ ...form, special_requests: event.target.value })}
                className="rounded-lg border border-border bg-background px-3 py-2"
              />
            </label>
          </div>
          {formError && (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {formError}
            </p>
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="submit"
              className="min-h-11 rounded-lg bg-gold-dark px-4 text-sm font-semibold text-white"
            >
              Save booking
            </button>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="min-h-11 rounded-lg border border-border px-4 text-sm"
            >
              Cancel
            </button>
          </div>
        </form>
      )}
      <div className="mb-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_200px]">
        <label className="relative">
          <Search
            className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search name, email, phone or room"
            className="min-h-11 w-full rounded-lg border border-border bg-background pl-10 pr-3 text-sm"
          />
        </label>
        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value)}
          aria-label="Filter bookings by status"
          className="min-h-11 rounded-lg border border-border bg-background px-3 text-sm"
        >
          {["all", "pending", "confirmed", "completed", "cancelled"].map((status) => (
            <option key={status} value={status}>
              {status === "all" ? "All statuses" : status[0].toUpperCase() + status.slice(1)}
            </option>
          ))}
        </select>
      </div>
      {bookings.length === 0 ? (
        <div className="rounded-xl bg-muted/60 p-5 text-sm text-muted-foreground">
          No bookings yet. Add a phone or walk-in booking, or wait for online requests.
        </div>
      ) : filteredBookings.length === 0 ? (
        <p className="rounded-xl bg-muted/60 p-5 text-sm text-muted-foreground">
          No bookings match your search.
        </p>
      ) : (
        <div className="space-y-3">
          {filteredBookings.map((b) => (
            <div
              key={b.id}
              className="flex flex-col gap-4 rounded-xl border border-border bg-card p-4 md:flex-row md:items-center md:p-5"
            >
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <Users className="h-4 w-4 text-gold-dark" />
                  <h3 className="text-base font-semibold text-foreground">{b.guest_name}</h3>
                  <span
                    className={`rounded-full px-2 py-1 text-xs font-medium uppercase tracking-wide ${b.status === "confirmed" ? "bg-green-100 text-green-700" : b.status === "cancelled" ? "bg-red-100 text-red-700" : b.status === "completed" ? "bg-blue-100 text-blue-700" : "bg-yellow-100 text-yellow-700"}`}
                  >
                    {b.status}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground">
                  {b.room_type} · {b.rooms_count || 1} room(s) · {b.guests_count} guest(s) ·{" "}
                  {b.check_in} → {b.check_out}
                </p>
                {b.quoted_price && (
                  <p className="text-sm text-muted-foreground mt-1">
                    Rate when requested: {b.quoted_price} per room/night
                  </p>
                )}
                {(() => {
                  const currentRate = prices.find(
                    (price) => price.room_type === b.room_type,
                  )?.price;
                  const estimate = estimateRoomStay(
                    b.quoted_price || currentRate || "",
                    b.check_in,
                    b.check_out,
                    b.rooms_count || 1,
                  );
                  return estimate ? (
                    <p className="mt-1 text-sm font-medium text-gold-dark">
                      Estimated stay total: {estimate}
                    </p>
                  ) : null;
                })()}
                <p className="break-all text-sm text-muted-foreground mt-1">
                  {b.guest_email} · {b.guest_phone}
                </p>
                {b.special_requests && (
                  <p className="text-xs text-muted-foreground mt-1 italic">
                    "{b.special_requests}"
                  </p>
                )}
              </div>
              <div className="flex gap-2 shrink-0">
                {b.status === "pending" && (
                  <>
                    <button
                      onClick={() => updateStatus(b.id, "confirmed")}
                      className="flex min-h-11 items-center gap-1 rounded-lg bg-green-700 px-3 text-sm text-white"
                    >
                      <Check className="h-3 w-3" /> Confirm
                    </button>
                    <button
                      onClick={() => updateStatus(b.id, "cancelled")}
                      className="flex min-h-11 items-center gap-1 rounded-lg bg-red-700 px-3 text-sm text-white"
                    >
                      <X className="h-3 w-3" /> Cancel
                    </button>
                  </>
                )}
                {b.status === "confirmed" && (
                  <button
                    onClick={() => updateStatus(b.id, "completed")}
                    className="flex min-h-11 items-center gap-1 rounded-lg bg-blue-700 px-3 text-sm text-white"
                  >
                    <Check className="h-3 w-3" /> Complete
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ==================== REVIEWS ==================== */
export function ReviewsPanel({ house }: { house: string }) {
  const [reviews, setReviews] = useState<Review[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    setLoading(true);
    const { data } = await supabase
      .from("reviews")
      .select("*")
      .eq("guest_house", house)
      .order("created_at", { ascending: false });
    setReviews(data || []);
    setLoading(false);
  }, [house]);
  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const toggleApproval = async (id: string, current: boolean) => {
    const { error } = await supabase.from("reviews").update({ is_approved: !current }).eq("id", id);
    if (error) {
      alert(`Review approval could not be updated: ${error.message}`);
      return;
    }
    alert(current ? "Review approval removed." : "Review approved.");
    await fetchData();
  };
  const deleteReview = async (id: string) => {
    if (!window.confirm("Delete this review permanently?")) return;
    const { error } = await supabase.from("reviews").delete().eq("id", id);
    if (error) {
      alert(`Review could not be deleted: ${error.message}`);
      return;
    }
    alert("Review deleted.");
    await fetchData();
  };

  if (loading) return <p className="text-muted-foreground text-sm">Loading...</p>;
  return (
    <div>
      <h2 className="font-heading text-2xl text-foreground mb-6">Manage Reviews</h2>
      {reviews.length === 0 ? (
        <p className="text-sm text-muted-foreground">No reviews yet.</p>
      ) : (
        <div className="space-y-4">
          {reviews.map((r) => (
            <div key={r.id} className="bg-card border border-border p-5">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-semibold text-foreground">{r.reviewer_name}</h3>
                  <div className="flex gap-0.5">
                    {[1, 2, 3, 4, 5].map((i) => (
                      <Star
                        key={i}
                        className={`h-3 w-3 ${i <= r.rating ? "fill-gold text-gold" : "text-border"}`}
                      />
                    ))}
                  </div>
                  <span
                    className={`text-[10px] px-2 py-0.5 uppercase tracking-wider ${r.is_approved ? "bg-green-100 text-green-700" : "bg-yellow-100 text-yellow-700"}`}
                  >
                    {r.is_approved ? "Approved" : "Pending"}
                  </span>
                </div>
              </div>
              <p className="text-sm text-muted-foreground mb-3">{r.comment}</p>
              <div className="flex gap-2">
                <button
                  onClick={() => toggleApproval(r.id, r.is_approved)}
                  className={`text-xs px-3 py-1.5 ${r.is_approved ? "bg-yellow-600" : "bg-green-600"} text-white`}
                >
                  {r.is_approved ? "Unapprove" : "Approve"}
                </button>
                <button
                  onClick={() => deleteReview(r.id)}
                  className="text-xs px-3 py-1.5 bg-red-600 text-white flex items-center gap-1"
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
