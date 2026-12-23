export interface RoomRate {
  room_type: string;
  price: string;
  price_note: string | null;
  room_count: number;
}

export function formatRoomRate(rate: RoomRate): string {
  return `${rate.room_type} — ${rate.price}${rate.price_note ? ` ${rate.price_note}` : ""}`;
}

export function estimateRoomStay(
  price: string,
  checkIn: string,
  checkOut: string,
  rooms = 1,
): string | null {
  const amount = price.match(/[\d,]+(?:\.\d+)?/)?.[0];
  if (!amount) return null;
  const rate = Number(amount.replace(/,/g, ""));
  const start = new Date(`${checkIn}T00:00:00`);
  const end = new Date(`${checkOut}T00:00:00`);
  const nights = Math.round((end.getTime() - start.getTime()) / 86_400_000);
  if (
    !Number.isFinite(rate) ||
    rate < 0 ||
    !Number.isFinite(nights) ||
    nights < 1 ||
    !Number.isInteger(rooms) ||
    rooms < 1
  ) {
    return null;
  }
  return `M${(rate * nights * rooms).toFixed(2)}`;
}
