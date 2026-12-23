import { supabase } from "@/integrations/supabase/client";

const maximumDimension = 1920;

export async function optimizeImageFile(file: File): Promise<File> {
  if (!file.type.startsWith("image/") || file.type === "image/svg+xml" || file.type === "image/gif") {
    return file;
  }

  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, maximumDimension / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Image processing is unavailable in this browser.");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", 0.82),
    );
    if (!blob) throw new Error("The selected image could not be compressed.");
    if (blob.size >= file.size && scale === 1) return file;

    const baseName = file.name.replace(/\.[^.]+$/, "") || "image";
    return new File([blob], `${baseName}.webp`, {
      type: "image/webp",
      lastModified: file.lastModified,
    });
  } finally {
    bitmap.close();
  }
}

export async function optimizeStoredImageInPlace(imageUrl: string): Promise<boolean> {
  const configuredUrl =
    import.meta.env.VITE_SUPABASE_URL ||
    import.meta.env.SUPABASE_URL ||
    (typeof process !== "undefined" ? process.env.SUPABASE_URL : undefined);
  if (!configuredUrl) throw new Error("Supabase URL is not configured.");

  const publicUrl = new URL(imageUrl);
  const supabaseUrl = new URL(configuredUrl);
  if (publicUrl.origin !== supabaseUrl.origin) {
    throw new Error("Image URL does not belong to the configured Supabase project.");
  }

  const marker = "/storage/v1/object/public/";
  const markerIndex = publicUrl.pathname.indexOf(marker);
  if (markerIndex < 0) throw new Error("Image URL is not a public Supabase Storage object.");
  const objectName = publicUrl.pathname.slice(markerIndex + marker.length);
  const separatorIndex = objectName.indexOf("/");
  if (separatorIndex < 1 || separatorIndex === objectName.length - 1) {
    throw new Error("Image storage path is invalid.");
  }
  const bucket = decodeURIComponent(objectName.slice(0, separatorIndex));
  const path = decodeURIComponent(objectName.slice(separatorIndex + 1));

  const response = await fetch(imageUrl, { cache: "no-store" });
  if (!response.ok) throw new Error(`Image download failed (${response.status}).`);
  const downloadedBlob = await response.blob();
  const downloadedFile = new File([downloadedBlob], path.split("/").pop() || "image", {
    type: downloadedBlob.type,
  });
  const optimizedFile = await optimizeImageFile(downloadedFile);
  if (optimizedFile === downloadedFile) return false;

  const { error } = await supabase.storage.from(bucket).upload(path, optimizedFile, {
    upsert: true,
    contentType: optimizedFile.type,
    cacheControl: "31536000",
  });
  if (error) throw new Error(`Storage update failed: ${error.message}`);
  return true;
}
