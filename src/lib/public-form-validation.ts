export interface BookingFormValues {
  name: string;
  email: string;
  phone: string;
  checkIn: string;
  checkOut: string;
  roomType: string;
  guests: string;
  rooms: string;
  message: string;
}

function isValidEmail(email: string): boolean {
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidPhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, "");
  return /^[+().\-\s\d]+$/.test(phone) && digits.length >= 7 && digits.length <= 15;
}

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function localDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function validateBookingForm(
  values: BookingFormValues,
  today = new Date(),
): string | null {
  if (!values.name.trim()) return "Enter your full name.";
  if (values.name.trim().length > 100) return "Your name must be 100 characters or fewer.";
  if (!isValidEmail(values.email.trim())) return "Enter a valid email address.";
  if (!isValidPhone(values.phone.trim())) {
    return "Enter a valid phone number with 7 to 15 digits.";
  }
  if (!isValidDate(values.checkIn) || !isValidDate(values.checkOut)) {
    return "Choose valid check-in and check-out dates.";
  }
  if (values.checkIn < localDateString(today)) return "Check-in cannot be in the past.";
  if (values.checkOut <= values.checkIn) return "Check-out must be after check-in.";
  if (!values.roomType.trim()) return "Select a room type.";
  if (!/^[1-9]\d*$/.test(values.guests) || Number(values.guests) > 20) {
    return "Choose between 1 and 20 guests.";
  }
  if (!/^[1-9]\d*$/.test(values.rooms) || Number(values.rooms) > 20) {
    return "Choose between 1 and 20 rooms.";
  }
  if (values.message.length > 1000) return "Special requests must be 1,000 characters or fewer.";
  return null;
}

export function validateContactForm(values: {
  name: string;
  email: string;
  subject: string;
  message: string;
}): string | null {
  if (!values.name.trim() || values.name.trim().length > 100) {
    return "Enter your name (100 characters or fewer).";
  }
  if (!isValidEmail(values.email.trim())) return "Enter a valid email address.";
  if (!values.subject.trim() || values.subject.trim().length > 150) {
    return "Enter a subject (150 characters or fewer).";
  }
  if (!values.message.trim() || values.message.trim().length > 2000) {
    return "Enter a message of up to 2,000 characters.";
  }
  return null;
}

export function validateReviewForm(values: {
  name: string;
  rating: number;
  comment: string;
}): string | null {
  if (!values.name.trim() || values.name.trim().length > 100) {
    return "Enter your name (100 characters or fewer).";
  }
  if (!Number.isInteger(values.rating) || values.rating < 1 || values.rating > 5) {
    return "Choose a rating from 1 to 5.";
  }
  if (!values.comment.trim() || values.comment.trim().length > 2000) {
    return "Enter a review of up to 2,000 characters.";
  }
  return null;
}
