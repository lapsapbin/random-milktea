import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

import {
  CANDIDATE_POOL_STATUSES,
  getCandidatePoolMessage,
} from "../src/candidatePoolSafety.js";
import {
  COMPANION_LIGHT_TEASING_MESSAGES,
  COMPANION_MESSAGES,
  COMPANION_TIME_MESSAGES,
} from "../src/companion/companionMessages.js";
import { products } from "../src/data/products.js";
import { buildPersonalMemoryViewModel } from "../src/personalMemoryPresentation.js";
import { formatRecommendationExplanation } from "../src/recommendationPresentation.js";
import { FIRST_VISIT_SURPRISE_COPY } from "../src/surprise/firstVisitSurpriseView.js";
import { getSubmissionErrorMessage } from "../src/submissionFeedback.js";

const htmlPath = new URL("../index.html", import.meta.url);
const mainPath = new URL("../src/main.js", import.meta.url);
const packagePath = new URL("../package.json", import.meta.url);

function assertNoTerminalFullStop(copy, label) {
  assert.doesNotMatch(copy, /[。.\s]+$/u, label);
}

test("registered static UI sentences and accessible labels omit terminal full stops", async () => {
  const html = await readFile(htmlPath, "utf8");
  const registeredCopy = [
    "今天辛苦啦 🐶",
    "让我猜猜你现在想喝什么",
    "下次回来时，可以继续使用这份偏好",
    "你来指定店，我来替你挑这一杯",
    "先记住一点点就好",
    "都可以不选，也可以随时跳过，不影响今天的推荐",
    "可多选，也可以不选",
    "这里是 sipplz 目前记住的内容",
    "还没有保存口味偏好",
    "不设置也没关系，仍然可以直接 Roll",
    "还没有喜欢或避开的反馈",
    "确认一杯后，可以告诉我你的感受",
    "再多选择几次，就能看到趋势",
    "还没有最近选择",
    "确认一杯之后，它会出现在这里",
    "没关系，也可以什么都不选",
    "今天需要一点甜甜的安慰，但又不会喝得太腻",
    "没有完全符合的选项",
  ];
  const accessibleCopy = [
    "应用导航",
    "选择今天想要的感觉",
    "选择品牌",
    "选择限制条件，可多选",
    "已选商品",
    "选择反馈",
  ];

  for (const copy of [...registeredCopy, ...accessibleCopy]) {
    assert.ok(html.includes(copy), `missing registered UI copy: ${copy}`);
    assertNoTerminalFullStop(copy, copy);
  }

  const questionLine =
    html.match(
      /home-title__line home-title__question">\s*([^<]+)\s*<\/span>/u,
    )?.[1].trim() ?? "";
  assert.equal(questionLine, "让我猜猜你现在想喝什么");
});

test("registered runtime notice, fallback, success, and feedback copy omits terminal full stops", async () => {
  const mainSource = await readFile(mainPath, "utf8");
  const registeredCopy = [
    "云端身份暂时不可用，当前展示本地已加载的内容",
    "暂时无法更新全部内容，已展示目前保存的记忆",
    "口味已经记住啦，今天仍按原来的方式帮你选",
    "这次没有保存成功，请稍后再试；也可以先跳过继续使用",
    "记下啦，谢谢你的反馈",
    "这次反馈没有保存成功，请稍后再试",
  ];

  for (const copy of registeredCopy) {
    assert.ok(mainSource.includes(copy), `missing runtime UI copy: ${copy}`);
    assertNoTerminalFullStop(copy, copy);
  }

  const submissionCopy = [
    getSubmissionErrorMessage(null, { initialized: false }),
    getSubmissionErrorMessage(null, { initialized: true, userId: null }),
    getSubmissionErrorMessage(new Error("failed to fetch"), {
      initialized: true,
      userId: "anonymous-id",
    }),
    getSubmissionErrorMessage(new Error("Supabase 配置"), {
      initialized: true,
      userId: "anonymous-id",
    }),
    getSubmissionErrorMessage(new Error("unknown"), {
      initialized: true,
      userId: "anonymous-id",
    }),
  ];
  const candidateCopy = [
    CANDIDATE_POOL_STATUSES.EMPTY,
    CANDIDATE_POOL_STATUSES.SINGLE,
    CANDIDATE_POOL_STATUSES.LIMITED,
  ].map(getCandidatePoolMessage);

  for (const copy of [...submissionCopy, ...candidateCopy]) {
    assertNoTerminalFullStop(copy, copy);
  }
});

test("companion, surprise, recommendation, and memory presentation copy follows the rule", () => {
  const companionCopy = [
    ...Object.values(COMPANION_MESSAGES).flat(),
    ...Object.values(COMPANION_TIME_MESSAGES).flat(),
    ...COMPANION_LIGHT_TEASING_MESSAGES,
  ];
  const surpriseCopy = Object.values(FIRST_VISIT_SURPRISE_COPY);
  const explanations = [
    formatRecommendationExplanation(
      { reasons: ["你喜欢桃子味"] },
      "默认理由。",
    ),
    formatRecommendationExplanation({ reasons: [] }, "默认理由。"),
    formatRecommendationExplanation(
      { reasons: ["换个口味看看"] },
      "默认理由。",
    ),
  ];
  const memory = buildPersonalMemoryViewModel({
    preferences: null,
    recentSelections: [],
    feedbackHistory: [],
    products,
  });
  const memoryCopy = [
    memory.behaviorSummary,
    ...memory.recentTrends,
    ...memory.history.flatMap((item) => [item.name, item.brand, item.time]),
  ].filter(Boolean);

  for (const copy of [
    ...companionCopy,
    ...surpriseCopy,
    ...explanations,
    ...memoryCopy,
  ]) {
    assertNoTerminalFullStop(copy, copy);
  }

  assert.equal(explanations[0], "因为你喜欢桃子味");
  assert.equal(explanations[1], "默认理由");
  assert.equal(explanations[2], "这次换个口味看看。默认理由");
});

test("punctuation presentation leaves product names, versions, decimals, and URLs intact", async () => {
  const packageJson = JSON.parse(await readFile(packagePath, "utf8"));
  const middleDotProduct = products.find(
    (product) => product.name === "爆打十五次·奇兰柠檬茶",
  );
  const decimalProduct = products.find((product) => product.price === 9.9);

  assert.equal(middleDotProduct?.name, "爆打十五次·奇兰柠檬茶");
  assert.equal(decimalProduct?.price, 9.9);
  assert.equal(packageJson.version, "0.5.1-rc.2");
  assert.equal(
    formatRecommendationExplanation({ reasons: [] }, "https://sipplz.com"),
    "https://sipplz.com",
  );
  assert.equal(
    formatRecommendationExplanation({ reasons: [] }, "版本 v0.5.2"),
    "版本 v0.5.2",
  );
  assert.equal(
    formatRecommendationExplanation({ reasons: [] }, "价格 9.9"),
    "价格 9.9",
  );
});
