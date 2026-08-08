import assert from "node:assert/strict";
import test from "node:test";

import {
  COMPANION_LIGHT_TEASING_MESSAGES,
  COMPANION_MESSAGES,
} from "../src/companion/companionMessages.js";
import { COMPANION_STATES } from "../src/companion/companionMachine.js";

test("V0.5.1 approved Companion copy remains canonical", () => {
  assert.deepStrictEqual(
    COMPANION_MESSAGES[COMPANION_STATES.IDLE],
    [
      "我在呢",
      "慢慢选呀",
      "不急不急",
      "今天想喝点什么呀",
      "你挑，小狗陪着",
      "不想费脑子就交给小狗吧",
      "小狗先陪你逛一圈",
      "选不出来的话，小狗再陪你看看",
    ],
  );
  assert.deepStrictEqual(
    COMPANION_MESSAGES[COMPANION_STATES.THINKING],
    [
      "小狗找找",
      "等小狗一下下",
      "我翻翻菜单哦",
      "让我想想呀",
      "小狗来挑一杯",
      "我先帮你看一圈",
      "我扒拉扒拉菜单",
      "小狗先闻闻哪杯合适",
    ],
  );
  assert.deepStrictEqual(
    COMPANION_MESSAGES[COMPANION_STATES.RESULT_READY],
    [
      "这杯怎么样呀",
      "先看看这杯",
      "小狗觉得这杯还不错",
      "小狗先挑到它了",
      "这杯被小狗发现啦",
      "小狗先把这杯扒拉出来了",
      "小狗刚刚多看了它一眼",
    ],
  );
  assert.deepStrictEqual(
    COMPANION_LIGHT_TEASING_MESSAGES,
    [
      "小狗继续翻牌",
      "小狗先闻到这杯啦",
      "小狗翻到这一页啦",
      "小狗先把它圈起来",
      "这杯先被小狗盯上了",
      "可疑，感觉会好喝",
    ],
  );
});
