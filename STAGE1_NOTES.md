# 阶段 1 说明 · 地道英语口语屋

> 分支：`dev/kids-english`　基线：`main`（上游 `VeteranXYZ/LuciaDictionary` 完整历史，90 个提交）

## 本阶段完成内容

1. **Fork 与分支**：完整克隆上游（保留 90 个提交历史与 Apache-2.0 归属文件），推送基线到 `hsnoah-svg/LuciaDictionary` 的 `main` 分支，创建独立开发分支 `dev/kids-english` 进行改造，未改动原项目主分支。
2. **品牌替换**：产品品牌改为「地道英语口语屋 / Natural English Speaking House」，覆盖站点配置、首页、页头、关于页、设置页、PWA manifest、sitemap、robots、Worker 名称。
3. **儿童友好中文首页**：更新 hero 文案为儿童语境（"你好呀！一起快乐学英语吧"），输入引导、空状态、小提示均改为儿童友好表述，复用原项目卡通吉祥物，无需新增图片素材。
4. **基础导航**：底部导航标签改为儿童易懂的「首页 / 单词本 / 闯关 / 常用句 / 设置」，功能标识（`data-pg`）保持不变。
5. **归属保留**：`LICENSE`、`NOTICE`（含 ECDICT、high-frequency-vocabulary 的 MIT 归属）原样保留；关于页、RepositoryLink 明确标注"基于 Lucia's Dictionary（Apache-2.0）改造"。

## 验证结果

- 单元测试：**134/134 通过**（18 个测试文件）。
- 生产构建：**成功**（6 个静态页面，service worker 与 security headers 正常生成）。
- 手机端实测：真实 Chrome + 微信 UA + 390×844 视口，首页/词卡/单词本/闯关/常用句全流程正常，无 JS 运行错误；生成 8 张词卡。
- 浏览器能力：语音合成可用（3 个语音）、localStorage 可用——为后续听力/发音模块提供基础。

## 已知问题（留待阶段 2/3 处理）

1. **词库质量**：原项目词库的中文释义含成人化含义（例如 "I" 显示"电流；中断；指令"），需在阶段 2 按小学词表筛选并检查释义，不能直接使用整个词库。
2. **自然拼读**：当前项目无独立自然拼读课程（阶段 2 新增）。
3. **10 大生活情景口语**：当前"常用句"是课堂指令模板，不等于生活情景对话（阶段 2 新增）。
4. **听力/发音**：当前仅 TTS 朗读，无录音与发音评分（阶段 2/3 按需）。
5. **免费/VIP 权限**：尚未实现（阶段 3）。
6. **部署域名**：`site.js` 中 `siteOrigin` 暂填 `english-house.workbuddy.cn` 为占位；`wrangler.jsonc` 的自定义域名路由已置空并加 TODO，阶段 4 确认真实域名后再配置。原作者域名 `dict.luciaandrayna.com` 不可在本账号使用。

## 测试截图

见 `screenshots/stage1/`：微信 UA 首页、词卡、单词本、闯关、常用句。

## 复现方式

```bash
cd "D:\work2 git hub\LuciaDictionary"
# 首次需要安装依赖：npm ci
npm run dev -- --host 127.0.0.1 --port 4322
# 手机视口测试脚本：node tests/manual/stage1-mobile-test.cjs
```
