export function getSubmissionErrorMessage(error, authState = {}) {
  if (!authState.initialized) {
    return "匿名身份还在准备中，请稍等一下再试。";
  }

  if (!authState.userId) {
    return "暂时无法连接云端身份。推荐仍可使用，请检查网络后再试。";
  }

  const message = `${error?.message ?? ""} ${error?.cause?.message ?? ""}`.toLowerCase();

  if (
    message.includes("fetch") ||
    message.includes("network") ||
    message.includes("offline") ||
    message.includes("timeout")
  ) {
    return "网络好像开了个小差。请检查连接，然后再试一次。";
  }

  if (message.includes("supabase") || message.includes("配置")) {
    return "云端记录暂时不可用。你的推荐还在，可以稍后再试。";
  }

  return "这次选择还没有保存成功，请稍后再试。";
}
