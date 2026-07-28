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

export function createSelectionId(cryptoApi = globalThis.crypto) {
  if (typeof cryptoApi?.randomUUID === "function") {
    return cryptoApi.randomUUID();
  }

  if (typeof cryptoApi?.getRandomValues !== "function") {
    throw new Error("当前浏览器不支持安全随机数，无法创建选择记录。");
  }

  const bytes = new Uint8Array(16);
  cryptoApi.getRandomValues(bytes);

  // RFC 4122 UUID v4: set the version and variant bits after filling all
  // remaining bits with cryptographically secure random values.
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;

  const hex = [...bytes].map((byte) =>
    byte.toString(16).padStart(2, "0"),
  );

  return [
    hex.slice(0, 4).join(""),
    hex.slice(4, 6).join(""),
    hex.slice(6, 8).join(""),
    hex.slice(8, 10).join(""),
    hex.slice(10, 16).join(""),
  ].join("-");
}

export function createSelectionService(
  client,
  createId = createSelectionId,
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
