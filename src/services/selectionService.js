import {
  supabase,
  supabaseConfigurationError,
} from "../config/supabaseClient.js";

export function buildSelectionPayload({
  userId,
  product,
  selectedGoal,
  restrictions,
  recommendationMode,
  rollCount,
}) {
  if (!userId) {
    throw new Error("匿名用户身份尚未准备好。");
  }

  if (!product?.id || !product?.name) {
    throw new Error("当前商品数据不完整。");
  }

  if (!Number.isInteger(rollCount) || rollCount < 0) {
    throw new Error("Roll 次数必须是非负整数。");
  }

  return {
    user_id: userId,
    product_id: product.id,
    product_name: product.name,
    brand: product.brand ?? null,
    order_details: {
      default_order: product.defaultOrder,
      price: product.price,
    },
    selected_goal: selectedGoal,
    restrictions: { ...restrictions },
    recommendation_mode: recommendationMode,
    roll_count: rollCount,
    status: "pending",
  };
}

export function createSelectionService(
  client,
  createId = () => crypto.randomUUID(),
) {
  let inFlightSubmission = null;

  function submitSelection(payload) {
    if (inFlightSubmission) return inFlightSubmission;

    if (!client) {
      return Promise.reject(
        supabaseConfigurationError ??
          new Error("Supabase client 尚未初始化。"),
      );
    }

    const selectionRecord = {
      id: createId(),
      ...payload,
    };

    inFlightSubmission = (async () => {
      const { error } = await client
        .from("selections")
        .insert(selectionRecord);

      if (error) {
        throw new Error("选择记录写入 Supabase 失败。", {
          cause: error,
        });
      }

      return selectionRecord;
    })().finally(() => {
      inFlightSubmission = null;
    });

    return inFlightSubmission;
  }

  return { submitSelection };
}

const selectionService = createSelectionService(supabase);

export const submitSelection = selectionService.submitSelection;
