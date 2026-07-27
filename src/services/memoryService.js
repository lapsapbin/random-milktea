import {
  supabase,
  supabaseConfigurationError,
} from "../config/supabaseClient.js";

const PREFERENCE_FIELDS = [
  "preferred_categories",
  "preferred_taste_profiles",
  "preferred_flavors",
  "disliked_flavors",
  "preferred_sweetness_level",
  "preferred_temperature",
  "onboarding_completed_at",
  "preference_version",
];

function createServiceError(message, cause) {
  return new Error(message, { cause });
}

function requireUserId(userId) {
  if (!userId) {
    throw new Error("匿名用户身份尚未准备好。");
  }
}

function requireClient(client) {
  if (!client) {
    throw (
      supabaseConfigurationError ??
      new Error("Supabase client 尚未初始化。")
    );
  }
}

function pickPreferenceFields(preferences = {}) {
  return Object.fromEntries(
    PREFERENCE_FIELDS
      .filter((field) => Object.hasOwn(preferences, field))
      .map((field) => [field, preferences[field]]),
  );
}

export function createMemoryService(client) {
  async function getUserPreferences(userId) {
    if (!client || !userId) return null;

    const { data, error } = await client
      .from("user_preferences")
      .select("*")
      .eq("user_id", userId)
      .maybeSingle();

    if (error) {
      throw createServiceError("读取用户偏好失败。", error);
    }

    return data ?? null;
  }

  async function upsertUserPreferences(userId, preferences) {
    requireUserId(userId);
    requireClient(client);

    const record = {
      user_id: userId,
      ...pickPreferenceFields(preferences),
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await client
      .from("user_preferences")
      .upsert(record, { onConflict: "user_id" })
      .select("*")
      .single();

    if (error) {
      throw createServiceError("保存用户偏好失败。", error);
    }

    return data;
  }

  async function getRecentSelections(userId, limit = 10) {
    if (!client || !userId) return [];

    const safeLimit = Number.isInteger(limit)
      ? Math.min(Math.max(limit, 1), 50)
      : 10;

    const { data, error } = await client
      .from("selections")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(safeLimit);

    if (error) {
      throw createServiceError("读取最近选择失败。", error);
    }

    return data ?? [];
  }

  async function getSelectionFeedback(userId) {
    if (!client || !userId) return [];

    const { data, error } = await client
      .from("selection_feedback")
      .select("*")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false });

    if (error) {
      throw createServiceError("读取选择反馈失败。", error);
    }

    return data ?? [];
  }

  async function upsertSelectionFeedback(payload) {
    requireUserId(payload?.user_id);
    requireClient(client);

    if (!payload?.selection_id) {
      throw new Error("选择记录 id 不能为空。");
    }

    if (!["liked", "disliked"].includes(payload.sentiment)) {
      throw new Error("反馈只能是 liked 或 disliked。");
    }

    const record = {
      selection_id: payload.selection_id,
      user_id: payload.user_id,
      sentiment: payload.sentiment,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await client
      .from("selection_feedback")
      .upsert(record, { onConflict: "selection_id" })
      .select("*")
      .single();

    if (error) {
      throw createServiceError("保存选择反馈失败。", error);
    }

    return data;
  }

  return {
    getUserPreferences,
    upsertUserPreferences,
    getRecentSelections,
    getSelectionFeedback,
    upsertSelectionFeedback,
  };
}

const memoryService = createMemoryService(supabase);

export const getUserPreferences = memoryService.getUserPreferences;
export const upsertUserPreferences = memoryService.upsertUserPreferences;
export const getRecentSelections = memoryService.getRecentSelections;
export const getSelectionFeedback = memoryService.getSelectionFeedback;
export const upsertSelectionFeedback =
  memoryService.upsertSelectionFeedback;

