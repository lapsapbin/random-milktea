import { createClient } from "@supabase/supabase-js";

const viteEnv =
  typeof import.meta.env === "object" && import.meta.env !== null
    ? import.meta.env
    : {};

const supabaseUrl = viteEnv.VITE_SUPABASE_URL;
const supabaseKey = viteEnv.VITE_SUPABASE_PUBLISHABLE_KEY;

export function createSupabaseClient(url, publishableKey, options) {
  if (!url || !publishableKey) {
    throw new Error(
      "缺少 Supabase 配置。请在本地 .env 中填写 VITE_SUPABASE_URL 和 VITE_SUPABASE_PUBLISHABLE_KEY。",
    );
  }

  return createClient(url, publishableKey, options);
}

export const supabaseConfigurationError =
  supabaseUrl && supabaseKey
    ? null
    : new Error(
        "Supabase 环境变量未配置，当前将使用本地模式。",
      );

export const supabase = supabaseConfigurationError
  ? null
  : createSupabaseClient(supabaseUrl, supabaseKey);
