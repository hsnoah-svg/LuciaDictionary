# -*- coding: utf-8 -*-
"""生成自包含的内容样本修订预览页（嵌入JSON数据，支持TTS发音）。"""
import json

vocab = json.load(open("content/vocab/primary-100.json", encoding="utf-8"))
phonics = json.load(open("content/phonics/phonics-curriculum.json", encoding="utf-8"))
conv = json.load(open("content/conversation/conversation-curriculum.json", encoding="utf-8"))
design_md = open("content/design/listening-and-games-design.md", encoding="utf-8").read()

data_json = json.dumps(
    {"vocab": vocab, "phonics": phonics, "conv": conv},
    ensure_ascii=False,
).replace("</", "<\\/")

html = r'''<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>地道英语口语屋 · 阶段2内容样本最终修订预览 v0.4</title>
<style>
:root{--ink:#77509d;--ink-deep:#603d84;--ink-soft:#f0e9f6;--paper:#fbfaf6;--line:#e9e3d8;--moss:#587a48;--moss-soft:#ecf1e7;--tangerine:#e8924a;--tangerine-soft:#fcefe0;--red:#c05a4a;--text:#2b2620;--mute:#6d6257;--card:#fff}
*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--text);font-family:system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;line-height:1.6}
.wrap{max-width:1000px;margin:0 auto;padding:24px 16px 80px}
header{background:linear-gradient(135deg,#77509d,#a274c9);color:#fff;border-radius:20px;padding:28px;margin-bottom:20px}
header h1{margin:0 0 6px;font-size:1.6rem}header p{margin:3px 0;opacity:.92;font-size:.9rem}
.nav{display:flex;gap:8px;flex-wrap:wrap;margin:18px 0;position:sticky;top:8px;z-index:9}
.nav button{border:1px solid var(--ink-soft);background:#fff;color:var(--ink);border-radius:20px;padding:8px 16px;font-size:.88rem;cursor:pointer;font-weight:600}
.nav button.active{background:var(--ink);color:#fff;border-color:var(--ink)}
section{display:none}section.active{display:block}
h2{color:var(--ink);border-left:5px solid var(--ink);padding-left:12px;font-size:1.22rem;margin:26px 0 12px}
h3{color:var(--ink-deep);margin:18px 0 8px;font-size:1rem}
h4{color:var(--moss);margin:12px 0 6px;font-size:.92rem}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:16px 18px;margin:12px 0}
.card.lesson{border-left:4px solid var(--moss)}
.sub{color:var(--mute);font-size:.86rem}
.tag{display:inline-block;background:var(--ink-soft);color:var(--ink);border-radius:12px;padding:2px 10px;font-size:.78rem;margin-right:6px;font-weight:600}
.tag.g2{background:#e6f0dc;color:#3f5e33}.tag.g3{background:#fcefe0;color:#9a5c1e}
.tag.hard{background:#e6f0dc;color:#3f5e33}.tag.soft{background:#fcefe0;color:#9a5c1e}
.speak{background:var(--moss);color:#fff;border:none;border-radius:50%;width:32px;height:32px;cursor:pointer;font-size:14px;display:inline-flex;align-items:center;justify-content:center;vertical-align:middle;flex-shrink:0}
.speak:active{background:var(--moss-soft);color:var(--moss)}
.speak.sm{width:24px;height:24px;font-size:11px}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:10px}
.word{background:#fff;border:1px solid var(--line);border-left:4px solid var(--ink);border-radius:10px;padding:10px 12px}
.word .w{font-size:1.1rem;font-weight:700;color:var(--ink-deep)}
.word .ph{color:#667085;font-size:.9rem;margin:0 6px}.word .pos{color:var(--mute);font-size:.8rem;font-style:italic}
.word .mean{font-size:.95rem;margin:4px 0;color:var(--text)}
.word .ex{font-size:.85rem;color:var(--mute);background:var(--paper);padding:4px 8px;border-radius:6px;margin-top:4px}
.kpi{display:flex;gap:12px;flex-wrap:wrap;margin:14px 0}
.kpi div{background:#fff;border:1px solid var(--line);border-radius:10px;padding:10px 16px;flex:1;min-width:96px;text-align:center}
.kpi b{display:block;font-size:1.5rem;color:var(--ink)}.kpi span{font-size:.78rem;color:var(--mute)}
table{width:100%;border-collapse:collapse;background:#fff;border-radius:10px;overflow:hidden;font-size:.86rem;margin:10px 0}
th,td{border:1px solid var(--line);padding:7px 10px;text-align:left;vertical-align:top}th{background:var(--ink-soft);color:var(--ink)}
.dlg{display:flex;gap:10px;margin:8px 0;padding:8px 10px;border-radius:10px;background:var(--paper)}
.dlg.a{background:var(--moss-soft)}.dlg .who{font-weight:700;color:var(--ink);min-width:52px;font-size:.85rem}
.dlg .en{font-weight:600}.dlg .cn{color:var(--mute);font-size:.86rem}
.q{padding:6px 0;border-bottom:1px dashed var(--line)}.q:last-child{border:none}
.note{background:#fff8ec;border-left:4px solid var(--tangerine);padding:10px 14px;border-radius:8px;margin:10px 0;font-size:.9rem}
.ok{color:var(--moss);font-weight:700}.bad{color:var(--red);font-weight:700}
ul{padding-left:20px}li{margin:4px 0}code{background:#f3eee4;padding:1px 5px;border-radius:4px;font-size:.85rem}
.phon{font-family:ui-monospace,Consolas,monospace;background:#eef5e8;color:#3f5e33;padding:1px 6px;border-radius:5px;font-size:.9rem}
.step{background:var(--paper);border-radius:8px;padding:8px 12px;margin:6px 0;font-size:.9rem}
.diff{width:100%;border-collapse:collapse;font-size:.84rem}.diff td,.diff th{padding:6px 9px}
@media(max-width:600px){.grid{grid-template-columns:1fr}header h1{font-size:1.35rem}.nav button{padding:7px 12px;font-size:.82rem}}
</style>
</head>
<body>
<div class="wrap">
<header>
  <h1>🎒 地道英语口语屋 · 阶段2内容样本（最终修订版 v0.4）</h1>
  <p>开发基础：VeteranXYZ/LuciaDictionary（Apache-2.0）　|　分支：dev/kids-english　|　版本：v0.4-sample-final</p>
  <p>本页仅供内容质量检查 · 点击 🔊 听发音（浏览器 TTS，无需付费）· 修订时间 2026-12-19</p>
</header>

<div class="nav">
  <button class="active" onclick="show('s0',this)">📋 修订说明</button>
  <button onclick="show('s1',this)">A · 小学词库100词</button>
  <button onclick="show('s2',this)">B · 自然拼读 Aa/Bb/Cc</button>
  <button onclick="show('s3',this)">C · 口语2主题</button>
  <button onclick="show('s4',this)">D · 听力与闯关设计</button>
</div>

<section id="s0" class="active">
  <h2>本轮修订说明（按审核意见逐条落实）</h2>
  <div id="rev-summary"></div>
</section>

<section id="s1">
  <h2>A · 小学核心词库样本（100词 · 修订）</h2>
  <div class="kpi" id="v-kpi"></div>
  <div class="note" id="v-basis"></div>
  <h3>按分类查看（点击单词旁 🔊 听发音）</h3>
  <div id="v-cats"></div>
</section>

<section id="s2">
  <h2>B · 自然拼读课程（Aa / Bb / Cc 三课完整样本）</h2>
  <div class="note" id="p-note"></div>
  <h3>核心术语区分</h3>
  <div id="p-term"></div>
  <h3>完整课程目录（6单元 · 24课）</h3>
  <div id="p-outline"></div>
  <h3>三课详细示范（八大教学环节：① 学习目标 / ② 术语区分 / ③ 发音指导 / ④ 例词 / ⑤ 拼读过程 / ⑥ 听音辨音 / ⑦ 互动练习 / ⑧ 课后复习）</h3>
  <div id="p-detail"></div>
</section>

<section id="s3">
  <h2>C · 10大生活情景口语课程（2主题完整示范）</h2>
  <div class="note" id="c-note"></div>
  <h3>主题目录（均含角色扮演设计）</h3>
  <div id="c-outline"></div>
  <h3>完整示范主题（2个）</h3>
  <div id="c-detail"></div>
</section>

<section id="s4">
  <h2>D · 听力训练与趣味闯关设计（修订）</h2>
  <div id="d-content"></div>
</section>

</div>
<script>
const DATA = __DATA__;
const speak = (text) => {
  if(!('speechSynthesis' in window)){alert('当前浏览器不支持语音朗读');return;}
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang='en-US'; u.rate=0.85;
  window.speechSynthesis.speak(u);
};
const esc = s => String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
const q = s => esc(s).replace(/'/g,"\\'");
function show(id,btn){
  document.querySelectorAll('section').forEach(s=>s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
  document.querySelectorAll('.nav button').forEach(b=>b.classList.remove('active'));
  btn.classList.add('active');
  window.scrollTo(0,0);
}
// 0 修订说明
document.getElementById('rev-summary').innerHTML=`
<div class="card"><h3>一、短元音 /ɛ/ 统一（v0.4 核心修订）</h3><ul>
<li>全项目短元音 e 统一为 <b>/ɛ/</b>：red /rɛd/、pen /pɛn/、bed /bɛd/、desk /dɛsk/、head /hɛd/、friend /frɛnd/、leg /lɛɡ/。</li>
<li>同类词一并修正：yellow /ˈjɛloʊ/、seven /ˈsɛvən/、elephant /ˈɛlɪfənt/、ten /tɛn/、chair /tʃɛr/、pencil /ˈpɛnsəl/、egg /ɛɡ/、bread /brɛd/。</li>
<li>已同步：词库 JSON、拼读 JSON、口语重点词 JSON、构建脚本、Aa 对比说明、Bb 的 bed 音素拆分与拼读过程、听力解释与互动练习、meta.ipaNotation。</li>
<li>/eɪ/ 双元音（cake / yellow 等）与 /ɑ/、/æ/ 等其他已统一音标<b>未改动</b>。</li>
</ul></div>
<div class="card"><h3>二、C 软音课程安排修正</h3><ul>
<li>C 课明确两条字母发音规律：c 在 a/o/u 前通常发 /k/，在 e/i/y 前通常发 /s/；保留硬软音初步辨音练习。</li>
<li>软音 c 属于字母发音规律，<b>不归入 sh/ch/th/wh 辅音字母组合单元</b>（p18 已注明）。</li>
<li>后续在第 21 课「拼读规律：开音节与闭音节」复习强化，第 24 课综合闯关检测；24 课目录未重构。</li>
</ul></div>
<div class="card"><h3>三、教学环节数量统一</h3><ul>
<li>Aa / Bb / Cc 统一为<b>八大教学环节</b>，与预览编号 ①–⑧ 一致：学习目标 / 术语区分 / 发音指导 / 例词 / 拼读过程 / 听音辨音 / 互动练习 / 课后复习。</li>
<li>差异说明与课程元数据中的旧环节数量表述已全部改为「八大」。</li>
</ul></div>
<div class="card"><h3>四、保持不变（沿用 v0.3）</h3><ul>
<li>100 词数量、42 / 39 / 19 分级、两篇完整口语对话、听力与闯关设计均不变。</li>
<li>不批量开发、不改 main 分支、不接入支付或付费 API、不保存儿童录音、不收集多余儿童信息。</li>
</ul></div>`;
// A 词库
(function(){
  const v=DATA.vocab, words=v.words;
  const cnt={}; words.forEach(w=>cnt[w.category]=(cnt[w.category]||0)+1);
  const lv={}; words.forEach(w=>lv[w.level]=(lv[w.level]||0)+1);
  document.getElementById('v-kpi').innerHTML =
    `<div><b>${words.length}</b><span>核心词</span></div>`+
    `<div><b>${Object.keys(cnt).length}</b><span>主题分类</span></div>`+
    `<div><b>${lv['G1-2']||0}</b><span>低年级</span></div>`+
    `<div><b>${lv['G3-4']||0}</b><span>中年级</span></div>`+
    `<div><b>${lv['G5-6']||0}</b><span>高年级</span></div>`;
  document.getElementById('v-basis').innerHTML=`<b>分级依据：</b>${esc(v.meta.gradingBasis)}<br><b>发音标准：</b>${esc(v.meta.accent)}`;
  const byCat={}; words.forEach(w=>{(byCat[w.category]=byCat[w.category]||[]).push(w)});
  let h='';
  for(const [cat,ws] of Object.entries(byCat)){
    h+=`<h3>${esc(cat)}（${ws.length}词）</h3><div class="grid">`;
    ws.forEach(w=>{
      const tagCls = w.level==='G1-2'?'':(w.level==='G3-4'?'g2':'g3');
      h+=`<div class="word"><span class="w">${esc(w.word)}</span>`+
         `<button class="speak sm" onclick="speak('${q(w.word)}')" title="发音">🔊</button>`+
         `<span class="ph">${esc(w.phonetic)}</span><span class="pos">${esc(w.pos)}</span>`+
         `<span class="tag ${tagCls}">${esc(w.level)}</span>`+
         `<div class="mean">${esc(w.meaning)}</div>`+
         `<div class="ex">例：${esc(w.example)} <button class="speak sm" onclick="speak('${q(w.example)}')">🔊</button><br>${esc(w.exampleZh)}</div>`+
         (w.phonemes?`<div class="ex">拼写字母：${esc(w.spellingLetters.join('-'))}（${w.spellingLetters.length} 个）→ 音素：<span class="phon">${w.phonemes.join(' + ')}</span>（${w.phonemes.length} 个）<br>${esc(w.phonicsNote)}</div>`:'')+
         `</div>`;
    });
    h+='</div>';
  }
  document.getElementById('v-cats').innerHTML=h;
})();
// B 拼读
(function(){
  const p=DATA.phonics;
  document.getElementById('p-note').innerHTML=`<b>发音与音标规范：</b>${esc(p.meta.accent)}<br>${esc(p.meta.ipaNotation)}<br>${esc(p.meta.pedagogy)} ${esc(p.meta.note)}`;
  const TERM_LABEL={letterName:'字母名称',letterSound:'字母发音',phoneme:'音素',blend:'拼读(blending)',digraph:'字母组合',syllableE:'词尾不发音的e'};
  let t='<table><tr><th>概念</th><th>说明</th></tr>';
  for(const [k,v] of Object.entries(p.meta.terminology)) t+=`<tr><td>${esc(TERM_LABEL[k]||k)}</td><td>${esc(v)}</td></tr>`;
  document.getElementById('p-term').innerHTML=t+'</table>';
  let h='<table><tr><th>单元</th><th>课程</th><th>重点</th><th>状态</th></tr>';
  p.units.forEach(u=>u.lessons.forEach(l=>{
    h+=`<tr><td>${esc(u.titleZh)}</td><td>${esc(l.title)}</td><td>${esc(l.focus)}</td><td>${l.status==='detailed'?'<span class="ok">完整示范</span>':'大纲'}</td></tr>`;
  }));
  document.getElementById('p-outline').innerHTML=h+'</table>';
  let d='';
  p.detailed_lessons.forEach(l=>{
    d+=`<div class="card lesson"><h3>${esc(l.titleZh)} · <span class="phon">${esc(l.sound||l.pronunciationGuide.letterSound)}</span></h3>`;
    d+=`<p class="sub">${esc(l.accent)}</p>`;
    d+=`<h4>① 学习目标</h4><ul>${l.objectives.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`;
    d+=`<h4>② 术语区分</h4><ul>${l.terminology.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`;
    d+=`<h4>③ 发音指导</h4><ul>`;
    const PG_LABEL={letterName:'字母名称',letterSound:'字母发音',hardSound:'硬音',softSound:'软音',mouthTip:'口型提示',compare:'对比辨析',rule:'发音规则',accentNote:'美式说明'};
    for(const [k,v] of Object.entries(l.pronunciationGuide)) d+=`<li><b>${esc(PG_LABEL[k]||k)}：</b>${esc(v)}</li>`;
    d+='</ul>';
    if(l.hardAndSoft){
      d+=`<div class="note"><b>C 的硬音与软音：</b>${esc(l.hardAndSoft.hard.rule)} → <span class="phon">${esc(l.hardAndSoft.hard.sound)}</span>（${l.hardAndSoft.hard.examples.map(e=>esc(e.word)).join('、')}）；${esc(l.hardAndSoft.soft.rule)} → <span class="phon">${esc(l.hardAndSoft.soft.sound)}</span>（${l.hardAndSoft.soft.examples.map(e=>esc(e.word)).join('、')}）。<br>${esc(l.hardAndSoft.scope)}</div>`;
    }
    d+=`<h4>④ 例词（区分字母拆分与音素拼读）</h4><table><tr><th>单词</th><th>音标</th><th>中文</th><th>字母拼写</th><th>音素分解</th><th>说明</th></tr>`;
    l.examples.forEach(e=>{
      d+=`<tr><td>${esc(e.word)} <button class="speak sm" onclick="speak('${q(e.word)}')">🔊</button></td><td>${esc(e.phonetic)}</td><td>${esc(e.cn)}</td><td>${esc(e.spellingLetters.join('-'))}</td><td><span class="phon">${e.phonemes.join(' + ')}</span></td><td class="sub">${esc(e.note)}</td></tr>`;
    });
    d+=`</table><h4>⑤ 拼读过程</h4><p class="sub">${esc(l.blending.concept)}</p>`;
    l.blending.steps.forEach(s=>{d+=`<div class="step">${esc(s.letters)} → <span class="phon">${esc(s.sound)}</span>　${esc(s.action)}</div>`});
    d+=`<h4>⑥ 听音辨音（先听后选）</h4><div class="card">${esc(l.listening.prompt)} <button class="speak sm" onclick="speak('${q(l.listening.options.find(o=>o===l.listening.answer)||l.listening.answer)}')">🔊</button>`+
       `<div>选项：${l.listening.options.map(esc).join(' / ')} → 答案 <span class="ok">${esc(l.listening.answer)}</span></div>`+
       `<div class="sub ok">答对：${esc(l.listening.explainRight)}</div>`+
       `<div class="sub bad">答错：${esc(l.listening.explainWrong)}</div></div>`;
    d+=`<h4>⑦ 互动练习</h4>`;
    l.practice.forEach(p=>{d+=`<div class="q"><b>${esc(p.type)}：</b>${esc(p.prompt)} `+
      `<div class="sub">选项：${Array.isArray(p.options)?p.options.map(esc).join(' / '):esc(p.options)}</div>`+
      `<div class="ok">答案：${esc(JSON.stringify(p.answer))}</div>`+
      (p.explain?`<div class="sub">${esc(p.explain)}</div>`:'')+
      (p.tip?`<div class="sub">提示：${esc(p.tip)}</div>`:'')+`</div>`});
    d+=`<h4>⑧ 课后复习</h4><ol>${l.review.map(x=>`<li>${esc(x)}</li>`).join('')}</ol>`;
    d+=`<p class="sub">奖励：⭐${l.reward.stars} · 徽章「${esc(l.reward.badge)}」</p></div>`;
  });
  document.getElementById('p-detail').innerHTML=d;
})();
// C 口语
(function(){
  const c=DATA.conv;
  document.getElementById('c-note').textContent=c.meta.note+' 交付标准：'+c.meta.deliveryStandard;
  let h='<table><tr><th>#</th><th>主题</th><th>视觉</th><th>角色扮演</th><th>状态</th></tr>';
  c.topics.forEach((t,i)=>{
    h+=`<tr><td>${i+1}</td><td>${esc(t.title)} · ${esc(t.titleZh)}</td><td>${esc(t.visual)}</td><td class="sub">${esc(t.rolePlay.task)}</td><td>${t.status==='detailed'?'<span class="ok">完整对话</span>':'大纲+角色'}</td></tr>`;
  });
  document.getElementById('c-outline').innerHTML=h+'</table>';
  let d='';
  c.detailed_topics.forEach(t=>{
    d+=`<div class="card"><h3>${esc(t.title)} · ${esc(t.titleZh)}</h3>`+
       `<p class="sub">场景：${esc(t.scene)}</p>`+
       `<h4>学习目标</h4><ul>${t.objectives.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`;
    d+=`<h4>完整对话（${t.dialogue.length}句）</h4>`;
    t.dialogue.forEach(x=>{
      d+=`<div class="dlg ${x.speaker==='B'||x.speaker==='Kid'?'a':''}"><span class="who">${esc(x.speaker)}</span><div><div class="en">${esc(x.en)} <button class="speak sm" onclick="speak('${q(x.en)}')">🔊</button></div><div class="cn">${esc(x.cn)}</div></div></div>`;
    });
    d+=`<h4>重点单词</h4><table><tr><th>单词</th><th>音标</th><th>中文</th></tr>`;
    t.keyWords.forEach(w=>{d+=`<tr><td>${esc(w.word)} <button class="speak sm" onclick="speak('${q(w.word)}')">🔊</button></td><td>${esc(w.phonetic)}</td><td>${esc(w.cn)}</td></tr>`});
    d+=`</table><h4>重点表达</h4><ul>${t.keyExpressions.map(x=>`<li>${esc(x.en)} — ${esc(x.cn)} <span class="sub">${esc(x.tip||'')}</span></li>`).join('')}</ul>`;
    d+=`<h4>逐句跟读</h4><ul>${t.shadowing.map(x=>`<li>${esc(x.en)} — ${esc(x.cn)} <button class="speak sm" onclick="speak('${q(x.en)}')">🔊</button><div class="sub">${esc(x.tip)}</div></li>`).join('')}</ul>`;
    d+=`<h4>完整对话练习</h4><ol>${['step1','step2','step3','step4'].map(k=>`<li>${esc(t.fullDialoguePractice[k])}</li>`).join('')}</ol>`;
    d+=`<h4>角色扮演</h4><div class="card sub">角色：${t.rolePlay.roles.map(esc).join('、')}<br>道具：${t.rolePlay.props.map(esc).join('、')}<br>任务：${esc(t.rolePlay.task)}<br>句型框架：<code>${esc(t.rolePlay.frame)}</code><br>提示：${esc(t.rolePlay.tips)}</div>`;
    d+=`<h4>理解测试（含解析）</h4>`;
    t.quiz.forEach(z=>{d+=`<div class="q"><b>${esc(z.q)}</b><div class="sub">选项：${z.options.map(esc).join(' / ')} → 答案 <span class="ok">${esc(z.answer)}</span></div><div class="sub">解析：${esc(z.explain)}</div></div>`});
    d+=`<p class="sub">奖励：⭐${t.reward.stars} · 徽章「${esc(t.reward.badge)}」</p></div>`;
  });
  document.getElementById('c-detail').innerHTML=d;
})();
// D 设计（静态摘要，按修订版要点）
document.getElementById('d-content').innerHTML=`
<div class="note">复用 speech.js / quiz.js / streak.js / mission.js / app-state.js；零付费；不保存儿童录音、不收集个人信息；<b>所有听力题先播放语音再解锁选项</b>。</div>
<h3>一、听力训练 4 类（先听后选）</h3>
<table><tr><th>类型</th><th>说明</th><th>数据来源</th></tr>
<tr><td>单词听力</td><td>播放单词发音 → 选单词/中文</td><td>词库100词</td></tr>
<tr><td>句子听力</td><td>播放例句 → 选听到的句子</td><td>词库例句+口语对话</td></tr>
<tr><td>听音选词</td><td>播放一个音 → 4选1</td><td>拼读听音辨音题</td></tr>
<tr><td>对话理解</td><td>播放对话 → 回答理解题</td><td>口语课程对话</td></tr></table>
<div class="card"><b>统一流程：</b>显示题目（选项禁用）→ 点🔊播放 → <b>onEnd 回调后解锁选项</b> → 选择 → 即时反馈（答错给正确答案+简单解释）→ 记录。可重播≤3次，可降速0.6。无TTS时降级为文字模式。</div>
<h3>二、错题复习机制（新增）</h3>
<ul><li>答错即入错题本（题ID+错误次数+时间），写入 localStorage。</li>
<li>每次进入听力页先抽2–3题热身；同一错题1天、3天后间隔重现；答对2次移出。</li>
<li>复习答对同样给星星，不惩罚。</li></ul>
<h3>三、趣味闯关</h3>
<ul><li>每关5–10题，正确率≥80%解锁下一关，未解锁显示🔒。</li>
<li>⭐答对+1星、全对+3星；🏆徽章；🔥连续学习；🎯每日任务。积分仅本地激励，无付费兑换。</li></ul>
<h3>四、每日任务与学习记录</h3>
<p>首页3张任务卡（学5词/读1课/过1关），按日期重置。学习记录字段：learnedWords / completedLessons / stars / badges / dailyTasks / wrongBook / progressByModule / streak，经 app-state.js 统一管理、storage.js 并发加锁。</p>
<h3>五、TTS 手机端与微信内置浏览器兼容</h3>
<ul>
<li>设备差异：pickVoice() 优先本地/美式语音，统一 en-US；音色不同属正常，设置里可切换慢速(0.6)。</li>
<li>微信 iOS：首次点击「开启语音」解锁；安卓 X5：语音列表空则降级本地语音/提示。</li>
<li>兜底：不支持TTS→文字模式；onEnd不触发→超时解锁；页面隐藏→cancel()停读。</li>
</ul>`;
</script>
</body>
</html>
'''

html = html.replace("__DATA__", data_json)
out = "../reports/阶段2_内容样本最终修订预览_v0.4.html"
with open(out, "w", encoding="utf-8") as f:
    f.write(html)
print("修订预览页已生成:", out, len(html), "字符")
