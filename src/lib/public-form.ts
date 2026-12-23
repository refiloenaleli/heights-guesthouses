import { supabase } from "@/integrations/supabase/client";

export type PublicFormType = "booking" | "contact" | "review";

export interface PublicFormResult {
  id: string;
  quotedPrice?: string;
  priceNote?: string | null;
}

export async function submitPublicForm(
  formType: PublicFormType,
  data: Record<string, string | number>,
  website: string,
): Promise<PublicFormResult> {
  const { data: result, error } = await supabase.functions.invoke<PublicFormResult>(
    "public-form-submit",
    { body: { formType, data, website } },
  );

  if (error) throw new Error(error.message);
  if (!result || typeof result.id !== "string") {
    throw new Error("The submission service returned an invalid response.");
  }

  return result;
}
