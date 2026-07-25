import {
  supabase,
  supabaseConfigurationError,
} from "../config/supabaseClient.js";

const initializationPromises = new WeakMap();

async function createOrRestoreAnonymousUser(client) {
  const {
    data: sessionData,
    error: sessionError,
  } = await client.auth.getSession();

  if (sessionError) {
    throw new Error("无法读取 Supabase 匿名会话。", {
      cause: sessionError,
    });
  }

  if (sessionData.session?.user) {
    return sessionData.session.user;
  }

  const {
    data: signInData,
    error: signInError,
  } = await client.auth.signInAnonymously();

  if (signInError) {
    throw new Error("无法创建 Supabase 匿名会话。", {
      cause: signInError,
    });
  }

  if (!signInData.user?.id) {
    throw new Error("Supabase 匿名登录未返回有效用户。");
  }

  return signInData.user;
}

export function initializeAnonymousSession(client = supabase) {
  if (!client) {
    return Promise.reject(
      supabaseConfigurationError ??
        new Error("Supabase client 尚未初始化。"),
    );
  }

  const existingInitialization = initializationPromises.get(client);
  if (existingInitialization) return existingInitialization;

  const initialization = createOrRestoreAnonymousUser(client).catch((error) => {
    initializationPromises.delete(client);
    throw error;
  });

  initializationPromises.set(client, initialization);
  return initialization;
}
