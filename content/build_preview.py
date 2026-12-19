# -*- coding: utf-8 -*-
"""生成自包含的内容样本预览页（嵌入JSON数据，支持TTS发音）。"""
import json

vocab = json.load(open("content/vocab/primary-100.json", encoding="utf-8"))
phonics = json.load(open("content/phonics/phonics-curriculum.json", encoding="utf-8"))
conv = json.load(open("content/conversation/conversation-curriculum.json", encoding="utf-8"))

data_json = json.dumps(
    {"vocab": vocab, "phonics": phonics, "conv": conv},
    ensure_ascii=False,
).replace("</", "<\\/")

html = r'''<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1.0">
<title>地道英语口语屋 · 阶段2内容样本预览</title>
<style>
:root{--ink:#77509d;--ink-deep:#603d84;--ink-soft:#f0e9f6;--paper:#fbfaf6;--line:#e9e3d8;--moss:#587a48;--moss-soft:#ecf1e7;--tangerine:#e8924a;--tangerine-soft:#fcefe0;--text:#2b2620;--mute:#6d6257;--card:#fff}
*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--text);font-family:system-ui,-apple-system,"PingFang SC","Microsoft YaHei",sans-serif;line-height:1.6}
.wrap{max-width:1000px;margin:0 auto;padding:24px 16px 80px}
header{background:linear-gradient(135deg,#77509d,#a274c9);color:#fff;border-radius:20px;padding:28px;margin-bottom:20px}
header h1{margin:0 0 6px;font-size:1.7rem}header p{margin:3px 0;opacity:.92;font-size:.92rem}
.nav{display:flex;gap:8px;flex-wrap:wrap;margin:18px 0;position:sticky;top:8px;z-index:9}
.nav button{border:1px solid var(--ink-soft);background:#fff;color:var(--ink);border-radius:20px;padding:8px 16px;font-size:.9rem;cursor:pointer;font-weight:600}
.nav button.active{background:var(--ink);color:#fff;border-color:var(--ink)}
section{display:none}section.active{display:block}
h2{color:var(--ink);border-left:5px solid var(--ink);padding-left:12px;font-size:1.25rem;margin:26px 0 12px}
h3{color:var(--ink-deep);margin:18px 0 8px;font-size:1rem}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:16px 18px;margin:12px 0}
.sub{color:var(--mute);font-size:.86rem}
.tag{display:inline-block;background:var(--ink-soft);color:var(--ink);border-radius:12px;padding:2px 10px;font-size:.78rem;margin-right:6px;font-weight:600}
.tag.g2{background:#e6f0dc;color:#3f5e33}.tag.g3{background:#fcefe0;color:#9a5c1e}
.speak{background:var(--moss);color:#fff;border:none;border-radius:50%;width:32px;height:32px;cursor:pointer;font-size:14px;display:inline-flex;align-items:center;justify-content:center;vertical-align:middle;flex-shrink:0}
.speak:active{background:var(--moss-soft);color:var(--moss)}
.grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:10px}
.word{background:#fff;border:1px solid var(--line);border-left:4px solid var(--ink);border-radius:10px;padding:10px 12px}
.word .w{font-size:1.1rem;font-weight:700;color:var(--ink-deep)}
.word .ph{color:var(--phonetic,#667085);font-size:.9rem;margin:0 6px}
.word .pos{color:var(--mute);font-size:.8rem;font-style:italic}
.word .mean{font-size:.95rem;margin:4px 0;color:var(--text)}
.word .ex{font-size:.85rem;color:var(--mute);background:var(--paper);padding:4px 8px;border-radius:6px;margin-top:4px}
.kpi{display:flex;gap:12px;flex-wrap:wrap;margin:14px 0}
.kpi div{background:#fff;border:1px solid var(--line);border-radius:10px;padding:10px 16px;flex:1;min-width:110px;text-align:center}
.kpi b{display:block;font-size:1.4rem;color:var(--ink)}.kpi span{font-size:.78rem;color:var(--mute)}
table{width:100%;border-collapse:collapse;background:#fff;border-radius:10px;overflow:hidden;font-size:.88rem;margin:10px 0}
th,td{border:1px solid var(--line);padding:7px 10px;text-align:left}th{background:var(--ink-soft);color:var(--ink)}
.dlg{display:flex;gap:10px;margin:8px 0;padding:8px 10px;border-radius:10px;background:var(--paper)}
.dlg.a{background:var(--moss-soft)}.dlg .who{font-weight:700;color:var(--ink);min-width:52px;font-size:.85rem}
.dlg .en{font-weight:600}.dlg .cn{color:var(--mute);font-size:.86rem}
.q{padding:6px 0;border-bottom:1px dashed var(--line)}.q:last-child{border:none}
.note{background:#fff8ec;border-left:4px solid var(--tangerine);padding:10px 14px;border-radius:8px;margin:10px 0;font-size:.9rem}
.ok{color:var(--moss);font-weight:700}
ul{padding-left:20px}li{margin:4px 0}
code{background:#f3eee4;padding:1px 5px;border-radius:4px;font-size:.85rem}
@media(max-width:600px){.grid{grid-template-columns:1fr}header h1{font-size:1.4rem}}
</style>
</head>
<body>
<div class="wrap">
<header>
  <h1>🎒 地道英语口语屋 · 阶段2内容样本</h1>
  <p>开发基础：VeteranXYZ/LuciaDictionary（Apache-2.0）　|　分支：dev/kids-english</p>
  <p>本页仅供内容质量检查 · 点击 🔊 可听发音（浏览器 TTS，无需付费）· 生成时间 2026-12-19</p>
</header>

<div class="nav">
  <button class="active" onclick="show('s1',this)">A · 小学词库100词</button>
  <button onclick="show('s2',this)">B · 自然拼读课程</button>
  <button onclick="show('s3',this)">C · 情景口语课程</button>
  <button onclick="show('s4',this)">D · 听力与闯关设计</button>
</div>

<section id="s1" class="active">
  <h2>A · 小学核心词库样本（100词）</h2>
  <div class="kpi" id="v-kpi"></div>
  <div class="note" id="v-note"></div>
  <h3>按分类查看（点击单词旁 🔊 听发音）</h3>
  <div id="v-cats"></div>
</section>

<section id="s2">
  <h2>B · 自然拼读系统课程</h2>
  <div class="note" id="p-note"></div>
  <h3>完整课程目录（6单元 · 24课）</h3>
  <div id="p-outline"></div>
  <h3>第一批详细示范课（3课）</h3>
  <div id="p-detail"></div>
</section>

<section id="s3">
  <h2>C · 10大生活情景口语课程</h2>
  <div class="note" id="c-note"></div>
  <h3>主题目录</h3>
  <div id="c-outline"></div>
  <h3>完整示范主题（2个）</h3>
  <div id="c-detail"></div>
</section>

<section id="s4">
  <h2>D · 听力训练与趣味闯关设计</h2>
  <div id="d-content"></div>
</section>

</div>
<script>
const DATA = __DATA__;
const speak = (text) => {
  if(!('speechSynthesis' in window)){alert('当前浏览器不支持语音朗读');return;}
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang='en-US'; u.rate=0.8;
  window.speechSynthesis.speak(u);
};
const esc = s => String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
function show(id,btn){
  document.querySelectorAll('section').forEach(s=>s.classList.remove('active'));
  document.getElementById(id).classList.add('active');
  document.querySelectorAll('.nav button').forEach(b=>b.classList.remove('active'));
  btn.classList.add('active');
}
// A 词库
(function(){
  const v=DATA.vocab, words=v.words;
  const cnt={}; words.forEach(w=>cnt[w.category]=(cnt[w.category]||0)+1);
  const lv={}; words.forEach(w=>lv[w.level]=(lv[w.level]||0)+1);
  document.getElementById('v-kpi').innerHTML =
    `<div><b>${words.length}</b><span>核心词</span></div>`+
    `<div><b>${Object.keys(cnt).length}</b><span>主题分类</span></div>`+
    `<div><b>${lv['G1-2']||0}</b><span>低年级词</span></div>`+
    `<div><b>${lv['G3-4']||0}</b><span>中年级词</span></div>`;
  document.getElementById('v-note').textContent = v.meta.note;
  const byCat={}; words.forEach(w=>{(byCat[w.category]=byCat[w.category]||[]).push(w)});
  let h='';
  for(const [cat,ws] of Object.entries(byCat)){
    h+=`<h3>${esc(cat)}（${ws.length}词）</h3><div class="grid">`;
    ws.forEach(w=>{
      const tagCls = w.level==='G1-2'?'':(w.level==='G3-4'?'g2':'g3');
      h+=`<div class="word"><span class="w">${esc(w.word)}</span>`+
         `<button class="speak" onclick="speak('${esc(w.word).replace(/'/g,"\\'")}')" title="发音">🔊</button>`+
         `<span class="ph">${esc(w.phonetic)}</span><span class="pos">${esc(w.pos)}</span>`+
         `<span class="tag ${tagCls}">${esc(w.level)}</span>`+
         `<div class="mean">${esc(w.meaning)}</div>`+
         `<div class="ex">例：${esc(w.example)} <button class="speak" style="width:24px;height:24px;font-size:11px" onclick="speak('${esc(w.example).replace(/'/g,"\\'")}')">🔊</button><br>${esc(w.exampleZh)}</div></div>`;
    });
    h+='</div>';
  }
  document.getElementById('v-cats').innerHTML=h;
})();
// B 拼读
(function(){
  const p=DATA.phonics;
  document.getElementById('p-note').textContent=p.meta.pedagogy+' '+p.meta.note;
  let h='<table><tr><th>单元</th><th>课程</th><th>重点</th><th>状态</th></tr>';
  p.units.forEach(u=>u.lessons.forEach(l=>{
    h+=`<tr><td>${esc(u.titleZh)}</td><td>${esc(l.title)}</td><td>${esc(l.focus)}</td><td>${l.status==='detailed'?'<span class="ok">已做示范</span>':'大纲'}</td></tr>`;
  }));
  h+='</table>';
  document.getElementById('p-outline').innerHTML=h;
  let d='';
  p.detailed_lessons.forEach(l=>{
    d+=`<div class="card"><h3>${esc(l.titleZh)} · ${esc(l.sound)}</h3>`+
       `<p class="sub">发音提示：${esc(l.soundHint)}</p>`+
       `<p><b>学习目标：</b>${l.objectives.map(esc).join('；')}</p>`+
       `<p><b>例词：</b></p><table><tr><th>单词</th><th>音标</th><th>中文</th><th>拼读分解</th></tr>`;
    l.examples.forEach(e=>{
      d+=`<tr><td>${esc(e.word)} <button class="speak" style="width:24px;height:24px;font-size:11px" onclick="speak('${esc(e.word)}')">🔊</button></td><td>${esc(e.phonetic)}</td><td>${esc(e.cn)}</td><td>${esc(e.decompose)}</td></tr>`;
    });
    d+='</table><p><b>拼读练习：</b>'+l.blending.map(esc).join(' → ')+'</p>'+
       `<p><b>听音辨音：</b>${esc(l.listening.prompt)} → 答案：<span class="ok">${esc(l.listening.answer)}</span></p>`+
       '<p><b>趣味测试：</b></p>';
    l.quiz.forEach(q=>{d+=`<div class="q">${esc(q.q)}　选项：${q.options.map(esc).join(' / ')} → <span class="ok">${esc(q.answer)}</span></div>`});
    d+=`<p class="sub">奖励：⭐${l.reward.stars} · 徽章「${esc(l.reward.badge)}」</p></div>`;
  });
  document.getElementById('p-detail').innerHTML=d;
})();
// C 口语
(function(){
  const c=DATA.conv;
  document.getElementById('c-note').textContent=c.meta.note;
  let h='<table><tr><th>#</th><th>主题</th><th>视觉元素</th><th>状态</th></tr>';
  c.topics.forEach((t,i)=>{
    h+=`<tr><td>${i+1}</td><td>${esc(t.title)} · ${esc(t.titleZh)}</td><td>${esc(t.visual)}</td><td>${t.status==='detailed'?'<span class="ok">完整示范</span>':'大纲'}</td></tr>`;
  });
  h+='</table>';
  document.getElementById('c-outline').innerHTML=h;
  let d='';
  c.detailed_topics.forEach(t=>{
    d+=`<div class="card"><h3>${esc(t.title)} · ${esc(t.titleZh)}</h3>`+
       `<p class="sub">${esc(t.visual)}　|　场景：${esc(t.scene)}</p>`+
       `<p><b>学习目标：</b>${t.objectives.map(esc).join('；')}</p><h3>对话（中英对照）</h3>`;
    t.dialogue.forEach(x=>{
      d+=`<div class="dlg ${x.speaker==='B'||x.speaker==='Kid'?'a':''}"><span class="who">${esc(x.speaker)}</span><div><div class="en">${esc(x.en)} <button class="speak" style="width:24px;height:24px;font-size:11px" onclick="speak('${esc(x.en).replace(/'/g,"\\'")}')">🔊</button></div><div class="cn">${esc(x.cn)}</div></div></div>`;
    });
    d+='<h3>重点单词</h3><table><tr><th>单词</th><th>音标</th><th>中文</th></tr>';
    t.keyWords.forEach(w=>{d+=`<tr><td>${esc(w.word)} <button class="speak" style="width:24px;height:24px;font-size:11px" onclick="speak('${esc(w.word)}')">🔊</button></td><td>${esc(w.phonetic)}</td><td>${esc(w.cn)}</td></tr>`});
    d+='</table><h3>重点表达</h3><ul>'+t.keyExpressions.map(x=>`<li>${esc(x.en)} — ${esc(x.cn)}</li>`).join('')+'</ul>';
    d+='<h3>跟读练习</h3><ul>'+t.shadowing.map(x=>`<li>${esc(x.en)} — ${esc(x.cn)} <span class="sub">（${esc(x.tip)}）</span></li>`).join('')+'</ul>';
    d+='<h3>理解测试</h3>';t.quiz.forEach(q=>{d+=`<div class="q">${esc(q.q)}　选项：${q.options.map(esc).join(' / ')} → <span class="ok">${esc(q.answer)}</span></div>`});
    d+=`<p class="sub">奖励：⭐${t.reward.stars} · 徽章「${esc(t.reward.badge)}」</p></div>`;
  });
  document.getElementById('c-detail').innerHTML=d;
})();
// D 设计文档（静态摘要）
document.getElementById('d-content').innerHTML=`
<div class="note">设计原则：复用原项目 speech.js（TTS）、quiz.js（测验）、streak.js（连续学习）、app-state.js（本地存储）；零付费、不收集儿童信息、不保存录音。</div>
<h3>一、听力训练（4类，难度递增）</h3>
<table><tr><th>类型</th><th>说明</th><th>数据来源</th><th>复用原项目</th></tr>
<tr><td>单词听力</td><td>播放单词发音，选正确单词/中文</td><td>100词样本</td><td>speech.js + quiz.js</td></tr>
<tr><td>句子听力</td><td>播放例句，选出听到的句子</td><td>词库例句+口语对话</td><td>speech.js + quiz.js</td></tr>
<tr><td>听音选词</td><td>播放一个音，从4词中选</td><td>拼读听音辨音题</td><td>speech.js + quiz.js</td></tr>
<tr><td>听对话答题</td><td>播放对话，回答理解题</td><td>口语课程quiz</td><td>speech.js + quiz.js</td></tr></table>
<p class="sub">交互流程：点击播放 → 可重播（限3次）→ 选择 → 即时反馈 → 记录到学习档案。</p>
<h3>二、趣味闯关机制</h3>
<ul>
<li><b>关卡结构：</b>每模块分若干关，每关5–10题，答对得星，全对额外奖励，按顺序解锁。</li>
<li><b>奖励体系：</b>⭐星星（每题1星）、🏆徽章（成就）、🔥连续学习（原项目已有）、🎯每日任务（每天3个）。</li>
<li><b>积分规则：</b>答对+10、过关+50、连续学习+20。仅本地激励，不涉及付费或兑换。</li>
</ul>
<h3>三、每日学习任务</h3>
<p>首页3张任务卡：学5个新单词 / 完成1节拼读或口语课 / 通过1个听力关卡。用 localStorage 按日期记录与重置。</p>
<h3>四、与现有代码对接</h3>
<ul>
<li><code>speech.js</code>：新增 playWord()/playSentence() 参数化调用</li>
<li><code>quiz.js</code>：新增听力题型（先播放音频再选）</li>
<li><code>streak.js</code> / <code>app-state.js</code>：复用并扩展学习记录字段</li>
<li>新增 PhonicsPage / ConversationPage / ListeningPage，接入 BottomNav</li>
</ul>
<h3>五、本轮交付范围</h3>
<p>先交付内容样本（本页）供质量检查；确认后批量补齐词库、24课拼读、10主题口语，并接入应用、手机实测截图。</p>
<h3>六、阶段2明确不做</h3>
<p>不接入真实支付、不启用付费 API、不保存儿童语音、不收集个人信息、不做 AI 陪练与高级发音评分。</p>`;
</script>
</body>
</html>
'''

html = html.replace("__DATA__", data_json)
out = "../reports/阶段2_内容样本预览.html"
with open(out, "w", encoding="utf-8") as f:
    f.write(html)
print("预览页已生成:", out, len(html), "字符")
