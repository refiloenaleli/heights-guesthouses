import { useCallback, useEffect, useState } from "react";
import { Edit, Plus, Save, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

type RoomPrice = Tables<"room_prices">;

/* ==================== PRICES ==================== */
export function PricesPanel({ house }: { house: string }) {
  const [prices, setPrices] = useState<RoomPrice[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({
    price: "",
    description: "",
    features: "",
    room_count: "1",
  });
  const [newRoom, setNewRoom] = useState({
    room_type: "",
    price: "",
    room_count: "1",
    description: "",
  });

  const fetchData = useCallback(async () => {
    setLoading(true);
    setLoadError("");
    const { data, error } = await supabase
      .from("room_prices")
      .select("*")
      .eq("guest_house", house)
      .order("display_order");
    if (error) {
      setLoadError(error.message);
    } else {
      setPrices(data || []);
    }
    setLoading(false);
  }, [house]);
  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const startEdit = (item: RoomPrice) => {
    setEditingId(item.id);
    setEditForm({
      price: item.price,
      description: item.description,
      features: (item.features || []).join(", "),
      room_count: String(item.room_count || 1),
    });
  };

  const saveEdit = async () => {
    if (!editingId) return;
    const { error } = await supabase
      .from("room_prices")
      .update({
        price: editForm.price,
        description: editForm.description,
        features: editForm.features
          .split(",")
          .map((f: string) => f.trim())
          .filter(Boolean),
        room_count: Number(editForm.room_count),
      })
      .eq("id", editingId);
    if (error) {
      alert(`Room price could not be updated: ${error.message}`);
      return;
    }
    setEditingId(null);
    alert("Room details, rates and inventory were saved.");
    await fetchData();
  };

  if (loading) return <p className="text-muted-foreground text-sm">Loading...</p>;
  if (loadError) {
    return (
      <div role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm">
        Room prices could not be loaded: {loadError}{" "}
        <button className="min-h-11 underline" onClick={() => void fetchData()}>
          Try again
        </button>
      </div>
    );
  }

  const addRoom = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const { error } = await supabase.from("room_prices").insert({
      guest_house: house,
      room_type: newRoom.room_type.trim(),
      price: newRoom.price.trim(),
      room_count: Number(newRoom.room_count),
      description: newRoom.description.trim(),
      display_order: prices.length,
    });
    if (error) {
      alert(`Room type could not be added: ${error.message}`);
      return;
    }
    alert("Room type added.");
    setNewRoom({ room_type: "", price: "", room_count: "1", description: "" });
    await fetchData();
  };

  const removeRoom = async (item: RoomPrice) => {
    if (!window.confirm(`Remove ${item.room_type} from the website and booking form?`)) return;
    const { count, error: countError } = await supabase
      .from("bookings")
      .select("id", { count: "exact", head: true })
      .eq("guest_house", house)
      .eq("room_type", item.room_type)
      .in("status", ["pending", "confirmed"]);
    if (countError) {
      alert(`Could not check existing bookings: ${countError.message}`);
      return;
    }
    if ((count || 0) > 0) {
      alert("This room type has active bookings. Cancel or complete them before removing it.");
      return;
    }
    const { error } = await supabase.from("room_prices").delete().eq("id", item.id);
    if (error) {
      alert(`Room type could not be removed: ${error.message}`);
      return;
    }
    alert("Room type removed.");
    await fetchData();
  };

  return (
    <div>
      <h2 className="font-heading text-2xl text-foreground mb-6">Room rates & inventory</h2>
      <form onSubmit={addRoom} className="mb-5 grid gap-3 rounded-xl border border-border bg-muted/40 p-4 sm:grid-cols-2 lg:grid-cols-5">
        <input
          required
          value={newRoom.room_type}
          onChange={(event) => setNewRoom({ ...newRoom, room_type: event.target.value })}
          placeholder="New room type"
          aria-label="New room type"
          className="min-h-11 rounded-lg border border-border bg-background px-3 text-sm"
        />
        <input
          required
          value={newRoom.price}
          onChange={(event) => setNewRoom({ ...newRoom, price: event.target.value })}
          placeholder="Price per night"
          aria-label="Price per night"
          className="min-h-11 rounded-lg border border-border bg-background px-3 text-sm"
        />
        <input
          required
          type="number"
          min="1"
          value={newRoom.room_count}
          onChange={(event) => setNewRoom({ ...newRoom, room_count: event.target.value })}
          aria-label="Number of rooms"
          className="min-h-11 rounded-lg border border-border bg-background px-3 text-sm"
        />
        <input
          value={newRoom.description}
          onChange={(event) => setNewRoom({ ...newRoom, description: event.target.value })}
          placeholder="Short description"
          aria-label="Short description"
          className="min-h-11 rounded-lg border border-border bg-background px-3 text-sm"
        />
        <button type="submit" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-gold-dark px-3 text-sm font-semibold text-white">
          <Plus className="h-4 w-4" /> Add room
        </button>
      </form>
      <div className="space-y-4">
        {prices.map((p) => (
          <div key={p.id} className="bg-card border border-border p-5">
            {editingId === p.id ? (
              <div className="space-y-3">
                <div className="flex items-center gap-2 mb-2">
                  <h3 className="text-sm font-semibold text-foreground">{p.room_type}</h3>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs text-muted-foreground mb-1 block">Price</label>
                    <input
                      value={editForm.price}
                      onChange={(e) => setEditForm({ ...editForm, price: e.target.value })}
                      className="w-full border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:border-gold-dark"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground mb-1 block">
                      Features (comma-separated)
                    </label>
                    <input
                      value={editForm.features}
                      onChange={(e) => setEditForm({ ...editForm, features: e.target.value })}
                      className="w-full border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:border-gold-dark"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-muted-foreground mb-1 block">
                      Rooms available
                    </label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={editForm.room_count}
                      onChange={(e) => setEditForm({ ...editForm, room_count: e.target.value })}
                      className="min-h-11 w-full border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:border-gold-dark"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs text-muted-foreground mb-1 block">Description</label>
                  <textarea
                    value={editForm.description}
                    onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                    rows={2}
                    className="w-full border border-border bg-background px-3 py-2 text-sm focus:outline-none focus:border-gold-dark"
                  />
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={saveEdit}
                    className="min-h-11 rounded-lg bg-green-700 px-3 text-sm text-white flex items-center gap-1"
                  >
                    <Save className="h-3 w-3" /> Save
                  </button>
                  <button
                    onClick={() => setEditingId(null)}
                    className="min-h-11 rounded-lg bg-gray-600 px-3 text-sm text-white"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-base font-semibold text-foreground">{p.room_type}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{p.room_count || 1} room(s) in inventory</p>
                  <p className="text-xs text-muted-foreground mt-1">{p.description}</p>
                  <div className="flex flex-wrap gap-1 mt-2">
                    {(p.features || []).map((f: string) => (
                      <span
                        key={f}
                        className="text-[10px] px-2 py-0.5 bg-cream text-muted-foreground"
                      >
                        {f}
                      </span>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-lg font-heading text-gold-dark">{p.price}</span>
                  <button
                    onClick={() => startEdit(p)}
                    aria-label={`Edit ${p.room_type}`}
                    className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-lg border border-border text-muted-foreground hover:text-foreground"
                  >
                    <Edit className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => void removeRoom(p)}
                    aria-label={`Remove ${p.room_type}`}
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
}

