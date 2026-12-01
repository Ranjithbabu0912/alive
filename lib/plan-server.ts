import { type SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/utils/supabase/server";

export const MAX_TOTAL_EXPERIENCES = 500;

export type UserCapacity = {
  freeBase: number;
  purchasedSlots: number;
  capacity: number;
  used: number;
};

export type PackRecord = {
  id: string;
  name: string;
  slots: number;
  price_paise: number;
  sort_order: number;
};

export type PackQuote = {
  packId: string;
  slotsAdded: number;
  amountPaise: number;
  currency: "INR";
  newCapacity: number;
};

export class QuoteValidationError extends Error {
  status: number;
  constructor(message: string, status = 400) {
    super(message);
    this.name = "QuoteValidationError";
    this.status = status;
  }
}

async function resolveAuthenticatedSupabase(
  userId: string,
  existingSupabase?: SupabaseClient,
): Promise<SupabaseClient> {
  if (existingSupabase) {
    return existingSupabase;
  }
  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();
  if (error || !user || user.id !== userId) {
    throw new Error("Unauthorized");
  }
  return supabase;
}

export async function getCapacity(
  userId: string,
  existingSupabase?: SupabaseClient,
): Promise<UserCapacity> {
  const supabase = await resolveAuthenticatedSupabase(userId, existingSupabase);

  const [freePlanRes, profileRes, countRes] = await Promise.all([
    supabase
      .from("plans")
      .select("max_experiences")
      .eq("id", "free")
      .maybeSingle(),
    supabase
      .from("profiles")
      .select("purchased_slots")
      .eq("id", userId)
      .maybeSingle(),
    supabase
      .from("experiences")
      .select("id", { count: "exact", head: true }),
  ]);

  if (freePlanRes.error || !freePlanRes.data) {
    console.error("Failed to read free base capacity:", freePlanRes.error);
    throw new Error("Could not load capacity.");
  }

  if (profileRes.error) {
    console.error("Failed to read user profile slots:", profileRes.error);
    throw new Error("Could not load capacity.");
  }

  if (countRes.error) {
    console.error("Failed to count user experiences:", countRes.error);
    throw new Error("Could not load capacity.");
  }

  const freeBase = Number(freePlanRes.data.max_experiences);
  if (!Number.isFinite(freeBase) || freeBase < 0) {
    console.error("Invalid free base max_experiences:", freePlanRes.data);
    throw new Error("Could not load capacity.");
  }

  const rawPurchased = profileRes.data?.purchased_slots;
  const purchasedSlots =
    typeof rawPurchased === "number" &&
    Number.isFinite(rawPurchased) &&
    rawPurchased >= 0
      ? rawPurchased
      : 0;

  const used = countRes.count ?? 0;

  return {
    freeBase,
    purchasedSlots,
    capacity: freeBase + purchasedSlots,
    used,
  };
}

export async function listPacks(
  supabase: SupabaseClient,
): Promise<PackRecord[]> {
  const { data, error } = await supabase
    .from("packs")
    .select("id, name, slots, price_paise, sort_order")
    .order("sort_order", { ascending: true });

  if (error || !data) {
    console.error("Failed to list packs:", error);
    throw new Error("Could not load packs.");
  }

  return data as PackRecord[];
}

export async function computePackQuote(
  packId: string,
  userId: string,
  existingSupabase?: SupabaseClient,
): Promise<PackQuote> {
  const trimmedPackId = typeof packId === "string" ? packId.trim() : "";
  if (!trimmedPackId) {
    throw new QuoteValidationError("Invalid pack.", 400);
  }

  const supabase = await resolveAuthenticatedSupabase(userId, existingSupabase);

  const { data: pack, error: packError } = await supabase
    .from("packs")
    .select("id, name, slots, price_paise")
    .eq("id", trimmedPackId)
    .maybeSingle();

  if (packError) {
    console.error("Failed to read pack:", packError);
    throw new Error("Could not load pack.");
  }

  if (!pack) {
    throw new QuoteValidationError("Unknown pack.", 400);
  }

  const slotsAdded = Number(pack.slots);
  const amountPaise = Number(pack.price_paise);

  if (
    !Number.isInteger(slotsAdded) ||
    slotsAdded <= 0 ||
    !Number.isInteger(amountPaise) ||
    amountPaise <= 0
  ) {
    console.error("Invalid pack configuration in database:", pack);
    throw new Error("Invalid pack configuration.");
  }

  const { capacity } = await getCapacity(userId, supabase);
  const newCapacity = capacity + slotsAdded;

  if (newCapacity > MAX_TOTAL_EXPERIENCES) {
    throw new QuoteValidationError(
      `This purchase would exceed the maximum of ${MAX_TOTAL_EXPERIENCES} experiences.`,
      400,
    );
  }

  return {
    packId: pack.id,
    slotsAdded,
    amountPaise,
    currency: "INR",
    newCapacity,
  };
}
