import type { GuestHouse } from "@/lib/guest-house-context";
import ghCoupleRoom from "@/assets/gh-couple-room.webp";
import ghDining from "@/assets/gh-dining.webp";
import ghExterior from "@/assets/gh-exterior.webp";
import ghOutdoorDining from "@/assets/gh-outdoor-dining.webp";
import ghSharingRoom from "@/assets/gh-sharing-room.webp";
import ghSingleRoom from "@/assets/gh-single-room.webp";
import ghStaircase from "@/assets/gh-staircase.webp";
import nhCoupleRoom from "@/assets/nh-couple-room.webp";
import nhDining1 from "@/assets/nh-dining1.webp";
import nhDining2 from "@/assets/nh-dining2.webp";
import nhExterior1 from "@/assets/nh-exterior1.webp";
import nhExterior2 from "@/assets/nh-exterior2.webp";
import nhExterior3 from "@/assets/nh-exterior3.webp";
import nhSharingRoom from "@/assets/nh-sharing-room.webp";
import nhSingleRoom from "@/assets/nh-single-room.webp";

export type PropertyGalleryImage = {
  key: string;
  src: string;
  alt: string;
  category: string;
};

const propertyGallery: Record<GuestHouse, PropertyGalleryImage[]> = {
  "greater-heights": [
    { key: "exterior", src: ghExterior, alt: "Greater Heights Exterior", category: "Exterior" },
    { key: "couple-room", src: ghCoupleRoom, alt: "Couple Suite", category: "Rooms" },
    { key: "single-room", src: ghSingleRoom, alt: "Single Room", category: "Rooms" },
    { key: "sharing-room", src: ghSharingRoom, alt: "Sharing Room", category: "Rooms" },
    { key: "banqueting-hall", src: ghDining, alt: "Banqueting Hall", category: "Dining" },
    { key: "outdoor-dining", src: ghOutdoorDining, alt: "Outdoor Dining", category: "Dining" },
    { key: "staircase", src: ghStaircase, alt: "Grand Staircase", category: "Interior" },
  ],
  "new-heights": [
    { key: "exterior-front", src: nhExterior1, alt: "New Heights Front View", category: "Exterior" },
    { key: "exterior-side", src: nhExterior2, alt: "New Heights Side View", category: "Exterior" },
    { key: "exterior-building", src: nhExterior3, alt: "New Heights Building", category: "Exterior" },
    { key: "single-room", src: nhSingleRoom, alt: "Single Room", category: "Rooms" },
    { key: "couple-room", src: nhCoupleRoom, alt: "Couple Suite", category: "Rooms" },
    { key: "sharing-room", src: nhSharingRoom, alt: "Sharing Room", category: "Rooms" },
    { key: "restaurant", src: nhDining1, alt: "Restaurant Ambiance", category: "Dining" },
    { key: "dining-area", src: nhDining2, alt: "Dining Area", category: "Dining" },
  ],
};

export function getPropertyGalleryImages(guestHouse: GuestHouse): PropertyGalleryImage[] {
  return propertyGallery[guestHouse];
}
