import {
  supabase,
  supabaseConfigurationError,
} from "../config/supabaseClient.js";

const ALLOWED_SENTIMENTS = new Set(["liked", "disliked"]);

function createServiceError(message, cause) {
  return new Error(message, { cause });
}

function requireClient(client) {
  if (!client) {
    throw (
      supabaseConfigurationError ??
      new Error("Supabase client 尚未初始化。")
    );
  }
}

function requireSelectionId(selectionId) {
  if (!selectionId) {
    throw new Error("选择记录 id 不能为空。");
  }
}

function requireUserId(userId) {
  if (!userId) {
    throw new Error("匿名用户身份尚未准备好。");
  }
}

function requireSentiment(sentiment) {
  if (!ALLOWED_SENTIMENTS.has(sentiment)) {
    throw new Error("反馈只能是 liked 或 disliked。");
  }
}

export function createFeedbackService(client) {
  async function getAuthenticatedUserId() {
    requireClient(client);

    const { data, error } = await client.auth.getUser();

    if (error) {
      throw createServiceError("读取当前用户身份失败。", error);
    }

    const userId = data?.user?.id;
    requireUserId(userId);
    return userId;
  }

  async function submitFeedback(selectionId, sentiment) {
    requireSelectionId(selectionId);
    requireSentiment(sentiment);

    const userId = await getAuthenticatedUserId();
    const record = {
      selection_id: selectionId,
      user_id: userId,
      sentiment,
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

  async function getFeedback(selectionId) {
    requireSelectionId(selectionId);
    requireClient(client);

    const { data, error } = await client
      .from("selection_feedback")
      .select("*")
      .eq("selection_id", selectionId)
      .maybeSingle();

    if (error) {
      throw createServiceError("读取选择反馈失败。", error);
    }

    return data ?? null;
  }

  async function getUserFeedbackHistory(userId) {
    requireUserId(userId);
    requireClient(client);

    const { data, error } = await client
      .from("selection_feedback")
      .select("*, selection:selections(product_id)")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false });

    if (error) {
      throw createServiceError("读取用户反馈历史失败。", error);
    }

    return data ?? [];
  }

  return {
    submitFeedback,
    getFeedback,
    getUserFeedbackHistory,
  };
}

const feedbackService = createFeedbackService(supabase);

export const submitFeedback = feedbackService.submitFeedback;
export const getFeedback = feedbackService.getFeedback;
export const getUserFeedbackHistory =
  feedbackService.getUserFeedbackHistory;
