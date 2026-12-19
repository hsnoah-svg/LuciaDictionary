# 听力训练与趣味闯关 · 功能设计（阶段2 · 修订版 v0.2）

## 设计原则

- **复用优先**：原项目已有 `speech.js`（TTS 朗读）、`quiz.js`（测验）、`streak.js`（连续学习）、`mission.js`（课堂小练习）、`app-state.js` / `storage.js`（本地存储），本阶段在这些函数上扩展，不重写。
- **零付费**：发音与听力统一用浏览器 SpeechSynthesis（TTS），不接入任何付费语音 API。
- **儿童隐私**：所有学习记录存在浏览器 localStorage，不上传、不收集个人信息、**不保存任何儿童录音或语音**。
- **先听后选**：所有听力题必须**先播放语音，孩子才能选择答案**；选项在音频播放完成前不可点选。

## 一、听力训练（4 类，先播放语音再作答）

| 类型 | 说明 | 数据来源 | 复用原项目 |
|------|------|----------|-----------|
| 1. 单词听力 | 播放单词发音 → 选出听到的单词 / 中文 | `primary-100.json` | `speak()` + `quiz.js` 选择题 |
| 2. 句子听力 | 播放例句发音 → 选出听到的句子 / 判断正误 | 词库例句 + 口语对话 | `speakSentence()` + `quiz.js` |
| 3. 听音选词 | 播放一个音（音素/字母音）→ 从 4 个候选中选出对应字母或单词 | 拼读课程 `listening` / `practice` | `speak()` + `quiz.js` |
| 4. 对话理解 | 播放整段口语对话 → 回答理解题 | `conversation-curriculum.json` 的 `dialogue` + `quiz` | `speakSentence()` + `quiz.js` |

**难度递增**：单词（G1-2）→ 短句（G1-2）→ 听音辨音（G3-4）→ 对话理解（G3-4/G5-6）。

### 统一交互流程（关键：先听后选）

1. **进入题目**：只显示题号与「🔊 播放」按钮，**选项区禁用/隐藏**。
2. **播放语音**：点播放后调用 `speak()` / `speakSentence()`，播放期间显示「正在听…」动画。
3. **解锁作答**：音频 `onEnd` 回调触发后才解锁选项（对应 `speech.js` 的 `speak(text, onEnd)` 回调）。
4. **重播**：允许重播，每题最多 3 次（可用 `speed` 设置降速到 0.6，见 `getRate()`）。
5. **选择答案**：孩子点选后才判定。
6. **即时反馈**：
   - 答对：✓ + 正确答案 + 一句鼓励。
   - 答错：✗ + **正确答案** + **简单解释**（解释取自课程数据的 `explainWrong` / `explain` 字段）。
7. **记录**：结果写入学习档案（见第五节），错题进入错题本。

> 兜底：若设备不支持 TTS 或用户关闭语音，提供「显示文字」手动模式作为降级，保证题目可完成；但这不属于听力训练，仅作兼容处理。

## 二、错题复习机制（新增）

- **错题本**：任何听力题答错，该题 ID + 错误次数 + 上次错误时间写入 `wrongBook`（localStorage）。
- **复习触发**：
  - 每次进入听力页，先从错题本抽 2–3 题做「热身复习」（答对 2 次后可移出错题本）。
  - 同一错题间隔复习：1 天后、3 天后各重现一次（用 `toDateKey()` 判断日期）。
- **错题不惩罚**：复习答对同样给星星，鼓励孩子攻克弱项。
- **数据字段**：`wrongBook: [{ id, type, wrongCount, lastWrongAt, correctStreak }]`。

## 三、趣味闯关机制

### 关卡解锁
- 每个学习模块（词汇 / 拼读 / 口语 / 听力）划分为若干关，每关 5–10 题。
- **按顺序解锁**：完成上一关（正确率 ≥ 80%）才进入下一关；未解锁关卡显示 🔒。
- 关卡进度存 `progressByModule`。

### 星星奖励
| 奖励 | 获得条件 | 展示 |
|------|----------|------|
| ⭐ 星星 | 每答对 1 题 +1 星；全对额外 +3 星 | 关卡结算页 |
| 🏆 徽章 | 完成特定成就（如「字母小达人」「点餐小能手」） | 徽章墙 |
| 🔥 连续学习 | 每天学习打卡，连续天数递增（复用 `streak.js`） | 顶部导航徽章 |
| 🎯 每日任务 | 每天 3 个小任务（学 5 词 / 读 1 课 / 做 1 关） | 首页任务卡 |

- 积分仅用于本地激励，**不涉及任何付费或兑换**。

## 四、每日任务与学习记录

- **每日任务**：首页 3 张任务卡（学 5 个新单词 / 完成 1 节拼读或口语课 / 通过 1 个听力关卡）。
  - 完成状态按日期判断，每天重置；复用 `streak.js` 的 `toDateKey()` 与 `updateDailyStreak()`。
  - 可参考 `mission.js` 的 `createLearningMission()` / `saveMissionResult()` 记录任务结果。
- **学习记录**（localStorage，字段扩展）：
  ```js
  {
    learnedWords: [],       // 已学单词
    completedLessons: [],   // 已完成课程
    stars: 0,               // 累计星星
    badges: [],             // 已获徽章
    dailyTasks: {},         // 每日任务状态（按日期）
    wrongBook: [],          // 错题本（见第二节）
    progressByModule: {},   // 各模块关卡解锁进度
    streak: {}              // 复用 streak.js 的连续学习数据
  }
  ```
  通过 `app-state.js` 的 `getAppState()` / `subscribeAppState()` 统一管理，用 `storage.js` 的 `withStorageLock()` 保证并发写入安全。

## 五、TTS 语音：手机端与微信内置浏览器兼容

### 5.1 设备语音差异
- 用 `speech.js` 的 `pickVoice()` 挑选英语语音；优先本地语音（`voice.localService === true`），并沿用原项目的黑名单过滤「机器怪音」。
- 美式英语优先：`lang = 'en-US'`，优先 Samantha / Ava / Google US English 等（见 `pickVoice()` 的 `prefs` 列表）。
- **音色差异处理**：不同手机/系统的自带语音音色不同，属正常现象；统一用 `en-US` 保证口音一致，并在设置里允许孩子切换「慢速」（`getRate()` 返回 0.6）。
- 若 `getVoices()` 为空（常见首次加载），监听 `voiceschanged` 事件后重新获取（`setupVoices()` 已实现）。

### 5.2 微信内置浏览器专项处理
- **iOS 微信（WKWebView）**：SpeechSynthesis 需用户手势触发，且必须在用户点击的同一调用栈内 `speak()`；首次进入听力页先显示「点我开启语音」按钮完成解锁。
- **安卓微信（X5 内核）**：部分版本 `speechSynthesis` 可用但语音列表为空；需降级到本地语音或提示「请用系统浏览器打开以获得更好体验」。
- **自动播放限制**：不做自动播放，一律由孩子点击触发；`onEnd` 回调可能不触发，加超时兜底（超时后仍解锁选项）。
- **后台/切页**：页面隐藏时 `speechSynthesis.cancel()` 停止朗读，避免串音。

### 5.3 兼容性兜底策略
| 场景 | 处理 |
|------|------|
| 不支持 `speechSynthesis` | 显示文字模式，题目可完成（不计入听力训练） |
| 语音列表为空 | 监听 `voiceschanged` 重试；仍为空则用系统默认语音 |
| `onEnd` 不触发 | 估算朗读时长设超时，超时解锁选项 |
| 微信内语音异常 | 提供「用浏览器打开」提示 + 文字模式兜底 |

## 六、与现有代码的对接点

- `src/scripts/speech.js`：复用 `speak(text, onEnd)` / `speakSentence(text)` / `getRate()` / `pickVoice()` / `setupVoices()`；新增听力题「先听后选」的 `onEnd` 解锁逻辑（封装成 `playThenEnable()`）。
- `src/scripts/quiz.js`：复用 `createQuizQuestion()` / `handleQuizAnswer()`；扩展听力题型（音频前置 + 答错解析展示）。
- `src/scripts/streak.js`：复用 `toDateKey()` / `updateDailyStreak()`。
- `src/scripts/mission.js`：参考 `createLearningMission()` / `saveMissionResult()` 做每日任务。
- `src/scripts/app-state.js` / `storage.js`：扩展学习记录字段（第四节），用 `withStorageLock()` 保证并发安全。
- `src/components/app/*Page.astro`：新增 PhonicsPage、ConversationPage、ListeningPage，接入 BottomNav。

## 七、阶段2本轮交付范围（内容样本先行）

本轮**只交付内容样本供质量检查**（修订词库 100 词、拼读 Aa/Bb/Cc 三课、口语 2 主题、本设计文档），确认后再：
1. 批量补齐词库至目标规模、24 课拼读、10 主题口语完整对话。
2. 将上述数据接入应用，实现听力 4 类训练、错题复习与闯关机制。
3. 手机端与微信内置浏览器实测并截图。

## 八、明确不做（阶段2）

- 不接入真实支付、不启用付费 API。
- 不保存儿童语音/录音、不收集个人信息。
- 不做 AI 口语陪练与高级发音评分（后续阶段）。
