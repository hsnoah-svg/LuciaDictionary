# -*- coding: utf-8 -*-
"""生成自然拼读课程 JSON（最终修订版 v0.4）。

v0.4 定点修订：
1. 短元音 e 全项目统一为 /ɛ/（meta.ipaNotation、p04、p08、Aa 对比、Bb 的 bed
   音素拆分与拼读过程、听力解释、互动练习、复习提示、pencil 例词）。
2. C 软音归类修正：软音 /s/ 属于字母发音规律，不归入 sh/ch/th 字母组合课程；
   明确在 p21「拼读规律」复习强化、p24 闯关复测。
3. 教学环节统一为「八个」（含术语区分），与预览 ①–⑧ 一致。

v0.3 定点修订（保留 v0.2 的 6 单元 24 课目录与 Aa/Bb/Cc 三课完整结构）：
1. meta.ipaNotation 明确 General American + 美式 IPA 标注规范；Short o 统一为 /ɑ/。
2. apple 音素分解为 /æ/ + /p/ + /ə/ + /l/（4 音素），与 5 个拼写字母严格区分。
3. /k/ 发音提示改为「舌后部抵软腭→堵气流→放开冲出」的准确动作说明。
4. 其余复核：短元音 /æ/ /ɛ/ /ɪ/ /ɑ/ /ʌ/、长元音 /eɪ/ /iː/ /aɪ/ /oʊ/ /uː/、
   r 控制元音 /ɑːr/ /ɔːr/ /ɜːr/ 均按美式 IPA 标注。
"""
import json

terminology = {
    "letterName": "字母名称：字母本身的叫法，如 A 读作 /eɪ/、B 读作 /biː/、C 读作 /siː/。说「这个字母叫什么」时用。",
    "letterSound": "字母发音：字母在单词里通常代表的音，如 a 在 cat 里发 /æ/、b 在 bus 里发 /b/。拼读时用的是这个音，不是字母名称。",
    "phoneme": "音素：声音的最小单位，用 / / 标出，如 /æ/、/b/、/k/。一个音素可能由多个字母组成（如 sh = /ʃ/），也可能一个字母发多个音（如 c 可发 /k/ 或 /s/）。",
    "blend": "拼读（blending）：把几个音素从左往右连起来读成一个词，如 /k/ + /æ/ + /t/ → cat。",
    "digraph": "字母组合：两个或多个字母合起来发一个音，如 sh /ʃ/、ee /iː/。它们要当作一个整体，不拆开逐个读。",
    "syllableE": "词尾不发音的 e：像 cake、bike 结尾的 e 本身不发音，但会让前面的元音读长音（Magic E），后续单元详讲。",
}

units = [
    {
        "id": "u1", "title": "字母与字母发音", "titleZh": "第1单元 · 认识字母的音",
        "lessons": [
            {"id": "p01", "title": "Letter A a", "focus": "字母名 /eɪ/；短音 /æ/", "status": "detailed"},
            {"id": "p02", "title": "Letter B b", "focus": "字母名 /biː/；音 /b/", "status": "detailed"},
            {"id": "p03", "title": "Letter C c", "focus": "字母名 /siː/；硬音 /k/ 与软音 /s/", "status": "detailed"},
            {"id": "p04", "title": "Letters D d – F f", "focus": "/d/ /ɛ/ /f/", "status": "outline"},
            {"id": "p05", "title": "Letters G g – L l", "focus": "/g/ /h/ /ɪ/ /dʒ/ /k/ /l/", "status": "outline"},
            {"id": "p06", "title": "Letters M m – Z z", "focus": "其余字母常见发音", "status": "outline"},
        ],
    },
    {
        "id": "u2", "title": "辅音与短元音", "titleZh": "第2单元 · 辅音 + 短元音（CVC 拼读）",
        "lessons": [
            {"id": "p07", "title": "Short a: cat, hat, map", "focus": "CVC 词中的 /æ/", "status": "outline"},
            {"id": "p08", "title": "Short e: pen, bed, red", "focus": "CVC 词中的 /ɛ/", "status": "outline"},
            {"id": "p09", "title": "Short i: pig, big, sit", "focus": "CVC 词中的 /ɪ/", "status": "outline"},
            {"id": "p10", "title": "Short o: dog, box, hot", "focus": "CVC 词中的 /ɑ/（美式IPA，非英式 /ɒ/、非 /ɑː/）", "status": "outline"},
            {"id": "p11", "title": "Short u: sun, cup, bus", "focus": "CVC 词中的 /ʌ/", "status": "outline"},
        ],
    },
    {
        "id": "u3", "title": "长元音与 Magic E", "titleZh": "第3单元 · 长元音（神奇的 e）",
        "lessons": [
            {"id": "p12", "title": "Magic e: a_e (cake, name)", "focus": "长音 /eɪ/", "status": "outline"},
            {"id": "p13", "title": "Magic e: e_e (these, Pete)", "focus": "长音 /iː/", "status": "outline"},
            {"id": "p14", "title": "Magic e: i_e (bike, kite)", "focus": "长音 /aɪ/", "status": "outline"},
            {"id": "p15", "title": "Magic e: o_e (nose, home)", "focus": "长音 /oʊ/", "status": "outline"},
            {"id": "p16", "title": "Magic e: u_e (cute, tube)", "focus": "长音 /uː/ 或 /juː/", "status": "outline"},
        ],
    },
    {
        "id": "u4", "title": "常见字母组合", "titleZh": "第4单元 · 字母组合一起发音",
        "lessons": [
            {"id": "p17", "title": "Consonant blends: bl, cl, fl, st", "focus": "辅音连缀（两个音都读）", "status": "outline"},
            {"id": "p18", "title": "Digraphs: sh, ch, th, wh", "focus": "辅音字母组合（一个音）；软音 c 属于字母发音规律，不归本课，见 p21", "status": "outline"},
            {"id": "p19", "title": "Vowel teams: ee, ea, oo", "focus": "元音字母组合", "status": "outline"},
            {"id": "p20", "title": "R-controlled: ar, or, er", "focus": "r 控制的元音", "status": "outline"},
        ],
    },
    {
        "id": "u5", "title": "拼读规律与听音辨音", "titleZh": "第5单元 · 拼读规律与听音辨音",
        "lessons": [
            {"id": "p21", "title": "拼读规律：开音节与闭音节", "focus": "音节与元音长短；复习强化软音 c（c+e/i/y → /s/），与硬音 /k/ 对比", "reviewOf": ["p03 软音 c"], "status": "outline"},
            {"id": "p22", "title": "听音辨音：分辨短元音", "focus": "最小对立对", "status": "outline"},
            {"id": "p23", "title": "听音辨音：分辨字母组合", "focus": "sh/ch, th/s", "status": "outline"},
        ],
    },
    {
        "id": "u6", "title": "趣味测试与闯关", "titleZh": "第6单元 · 闯关复习",
        "lessons": [
            {"id": "p24", "title": "拼读大闯关（综合）", "focus": "综合复习（含软音 c 硬/软辨音检测）", "reviewOf": ["p03 软音 c", "p21"], "status": "outline"},
        ],
    },
]

detailed_lessons = [
    {
        "id": "p01",
        "title": "Letter A a",
        "titleZh": "字母 A a：短音 /æ/",
        "accent": "美式发音（General American）",
        "objectives": [
            "能说出字母 A 的名称 /eɪ/，并知道它和字母音 /æ/ 不一样",
            "听辨并发出短音 /æ/",
            "能拼读至少 3 个含短音 /æ/ 的单词（如 cat、ant、map）",
        ],
        "terminology": [
            "字母名称：A 读作 /eɪ/。",
            "字母发音：a 在 cat、ant 里发短音 /æ/。",
            "音素：/æ/ 是一个音素，拼读时要读的是 /æ/，不是字母名称 /eɪ/。",
        ],
        "pronunciationGuide": {
            "letterName": "字母名称 /eɪ/：先发一个靠前的元音，再滑向 /ɪ/，像说字母表里的「A」。",
            "letterSound": "字母音 /æ/：短元音，嘴巴张大、上下拉开，舌头放平放低，下巴放松，短促发出「æ」。",
            "mouthTip": "像小老虎张嘴「啊」，但嘴角向两边拉开一点；不要用中文「啊」代替——中文「啊」舌位更靠后、嘴巴更圆，英语 /æ/ 舌位靠前、嘴角向两边拉。",
            "compare": "对比练：/æ/（cat）嘴巴张得更大、舌位靠前；/ɛ/（pen）嘴型小一些。本阶段先练准 /æ/。",
            "accentNote": "美式 /æ/ 比英式更靠前、更夸张；统一用美式发音。",
        },
        "examples": [
            {
                "word": "apple", "phonetic": "/ˈæpəl/", "cn": "苹果",
                "spellingLetters": ["a", "p", "p", "l", "e"],
                "phonemes": ["/æ/", "/p/", "/ə/", "/l/"],
                "note": "拼写 5 个字母 a-p-p-l-e，读音 4 个音素 /æ/ + /p/ + /ə/ + /l/：两个 p 只发一个 /p/；词尾 -le 整体读 /əl/（/ə/ 是轻读元音，/l/ 由舌尖抵上齿龈发出）。字母数量、字母组合数量与音素数量是三回事，不能混为一谈。本课只抓开头的 /æ/，不要求完整拼读整个词。",
            },
            {
                "word": "ant", "phonetic": "/ænt/", "cn": "蚂蚁",
                "spellingLetters": ["a", "n", "t"],
                "phonemes": ["/æ/", "/n/", "/t/"],
                "note": "字母和音素一一对应，适合完整拼读：/æ/ + /n/ + /t/ → ant。",
            },
            {
                "word": "cat", "phonetic": "/kæt/", "cn": "猫",
                "spellingLetters": ["c", "a", "t"],
                "phonemes": ["/k/", "/æ/", "/t/"],
                "note": "a 在中间，发短音 /æ/。/k/ + /æ/ + /t/ → cat。",
            },
            {
                "word": "map", "phonetic": "/mæp/", "cn": "地图",
                "spellingLetters": ["m", "a", "p"],
                "phonemes": ["/m/", "/æ/", "/p/"],
                "note": "/m/ + /æ/ + /p/ → map。",
            },
        ],
        "blending": {
            "concept": "拼读是把音素连起来，不是念字母名称。先分开读，再慢慢连快。",
            "steps": [
                {"letters": "a", "sound": "/æ/", "action": "读字母音 /æ/，不读字母名 /eɪ/"},
                {"letters": "at", "sound": "/æt/", "action": "/æ/ 和 /t/ 连读成 /æt/"},
                {"letters": "cat", "sound": "/kæt/", "action": "前面加 /k/，/k/ + /æt/ → cat"},
            ],
        },
        "listening": {
            "prompt": "听一听，哪个单词里有短音 /æ/？",
            "options": ["cat", "pen", "dog"],
            "answer": "cat",
            "explainRight": "cat 里的 a 发 /æ/，所以 cat 有这个音。",
            "explainWrong": "pen 里的 e 发 /ɛ/，dog 里的 o 发 /ɑ/，都没有 /æ/。再听一遍，注意嘴巴张大、舌位靠前的「æ」音。",
        },
        "practice": [
            {"type": "听音选词", "prompt": "播放 /æ/ /æ/，选出你听到的音对应的字母", "options": ["A a", "E e", "O o"], "answer": "A a"},
            {"type": "跟读", "prompt": "跟着读：/æ/ → /æt/ → cat，每个读 3 遍", "tip": "先慢后快，嘴型保持张大"},
            {"type": "找朋友", "prompt": "下面哪些词有 /æ/？", "options": ["ant", "map", "sun", "bag"], "answer": ["ant", "map", "bag"], "explain": "sun 里的 u 发 /ʌ/，不是 /æ/。"},
        ],
        "review": [
            "跟读 4 个例词各 3 遍，重点听 apple 开头的 /æ/。",
            "找一找家里有 /æ/ 音的东西（如 apple、bag），说给家长听。",
            "下次课前听音辨音小测：分得清 /æ/ 和 /ɛ/。",
        ],
        "reward": {"stars": 3, "badge": "字母小达人"},
    },
    {
        "id": "p02",
        "title": "Letter B b",
        "titleZh": "字母 B b：音 /b/",
        "accent": "美式发音（General American）",
        "objectives": [
            "能说出字母 B 的名称 /biː/，并知道 b 在单词里发 /b/",
            "听辨并发出 /b/，感受声带振动",
            "能拼读至少 3 个含 b 的单词（如 bed、bus、bag）",
        ],
        "terminology": [
            "字母名称：B 读作 /biː/。",
            "字母发音：b 在 bus、bed 里发 /b/。",
            "音素：/b/ 是一个音素，是「双唇爆破音」；拼读时读 /b/，不读字母名 /biː/。",
        ],
        "pronunciationGuide": {
            "letterName": "字母名称 /biː/：读成「B」，长音 /iː/ 收尾。",
            "letterSound": "字母音 /b/：双唇先紧闭，气流憋住，再突然打开冲出，声带要振动。",
            "mouthTip": "把手放在喉咙上发 /b/，能摸到震动（声带振动）；双唇一定要先闭紧再打开。",
            "compare": "对比 /p/：/p/ 不振动声带、气流更强；/b/ 振动声带。今天先练准 /b/。",
            "accentNote": "美式和英式 /b/ 基本一致；统一用美式发音。",
        },
        "examples": [
            {
                "word": "ball", "phonetic": "/bɔːl/", "cn": "球",
                "spellingLetters": ["b", "a", "l", "l"],
                "phonemes": ["/b/", "/ɔː/", "/l/"],
                "note": "拼写有 4 个字母，读音 3 个音素：两个 l 只发一个 /l/。本课抓开头 /b/。",
            },
            {
                "word": "bed", "phonetic": "/bɛd/", "cn": "床",
                "spellingLetters": ["b", "e", "d"],
                "phonemes": ["/b/", "/ɛ/", "/d/"],
                "note": "字母与音素一一对应，可完整拼读：/b/ + /ɛ/ + /d/ → bed。",
            },
            {
                "word": "bus", "phonetic": "/bʌs/", "cn": "公共汽车",
                "spellingLetters": ["b", "u", "s"],
                "phonemes": ["/b/", "/ʌ/", "/s/"],
                "note": "/b/ + /ʌ/ + /s/ → bus。",
            },
            {
                "word": "bag", "phonetic": "/bæɡ/", "cn": "书包",
                "spellingLetters": ["b", "a", "g"],
                "phonemes": ["/b/", "/æ/", "/ɡ/"],
                "note": "复习上一课 /æ/：/b/ + /æ/ + /ɡ/ → bag。",
            },
        ],
        "blending": {
            "concept": "先读 /b/，再连上后面的音，越读越快就成词了。",
            "steps": [
                {"letters": "b", "sound": "/b/", "action": "双唇闭紧再打开，读 /b/，不读字母名 /biː/"},
                {"letters": "ed", "sound": "/ɛd/", "action": "/ɛ/ 和 /d/ 连读成 /ɛd/"},
                {"letters": "bed", "sound": "/bɛd/", "action": "/b/ + /ɛd/ → bed"},
            ],
        },
        "listening": {
            "prompt": "听一听，哪个单词以 /b/ 开头？",
            "options": ["ball", "cat", "sun"],
            "answer": "ball",
            "explainRight": "ball 开头是 /b/，双唇先闭紧再打开。",
            "explainWrong": "cat 开头是 /k/，sun 开头是 /s/。再听一遍，找「双唇闭上又打开」的那个音。",
        },
        "practice": [
            {"type": "听音选词", "prompt": "播放 /b/，选出以这个音开头的单词", "options": ["bus", "dog", "egg"], "answer": "bus"},
            {"type": "对比辨音", "prompt": "听 /b/ 和 /p/，把手放喉咙上，哪一个是振动的？", "answer": "/b/", "explain": "/b/ 声带振动，/p/ 不振动。"},
            {"type": "跟读", "prompt": "跟着读：/b/ → /ɛd/ → bed，每个读 3 遍", "tip": "双唇先闭紧，再「啵」地打开"},
        ],
        "review": [
            "跟读 4 个例词各 3 遍，摸着喉咙感受 /b/ 的振动。",
            "和家长玩「说一个以 b 开头的词」小游戏（ball、bag、bus……）。",
            "下次课前听音辨音小测：分得清 /b/ 和 /p/。",
        ],
        "reward": {"stars": 3, "badge": "字母小达人"},
    },
    {
        "id": "p03",
        "title": "Letter C c",
        "titleZh": "字母 C c：硬音 /k/ 与软音 /s/",
        "accent": "美式发音（General American）",
        "objectives": [
            "能说出字母 C 的名称 /siː/",
            "知道 c 有硬音 /k/ 和软音 /s/ 两种常见发音，能说出各自的规则",
            "能拼读至少 3 个含硬音 /k/ 的单词（如 cat、cup、car）",
        ],
        "terminology": [
            "字母名称：C 读作 /siː/。",
            "字母发音：同一个字母 c 在不同单词里可能发不同的音——cat 里发 /k/，city 里发 /s/。",
            "音素：/k/ 和 /s/ 是两个不同的音素；同一个字母对应多个音，这是英语的常见现象。",
            "字母组合：本课的 ck 以后会学到——两个字母合起来仍只发一个 /k/，要当一个整体。",
        ],
        "pronunciationGuide": {
            "letterName": "字母名称 /siː/：读成「C」，长音 /iː/ 收尾，不要读成 /k/ 或 /s/。",
            "hardSound": "硬音 /k/（清辅音）：舌后部（舌根）抬起抵住软腭（口腔上膛后部），把气流堵在口腔里，然后舌后部突然放开，气流从口中冲出；声带不振动。这是「堵住—放开」的爆破动作。注意：不要靠喉咙用力来找这个音，重点是舌后部与软腭的接触和放开。",
            "softSound": "软音 /s/：舌尖靠近上齿龈，气流从窄缝里挤出，像小蛇「嘶——」，声带不振动。",
            "mouthTip": "发 /k/ 时嘴唇自然张开、不圆唇；关键是舌后部顶住软腭再放开，气流短促冲出。把手放在喉咙上，/k/ 不振动（和 /b/ 不同）。发 /s/ 时牙齿几乎合上，气流细长。",
            "rule": "c 后面跟 a、o、u 时，通常发硬音 /k/（cat、cup、car）；c 后面跟 e、i、y 时，通常发软音 /s/（city、ice、pencil）。",
            "accentNote": "美式和英式 /k/、/s/ 基本一致；统一用美式发音。",
        },
        "hardAndSoft": {
            "hard": {
                "sound": "/k/",
                "rule": "c 后面是 a、o、u → 硬音 /k/",
                "examples": [
                    {"word": "cat", "phonetic": "/kæt/", "cn": "猫"},
                    {"word": "cup", "phonetic": "/kʌp/", "cn": "杯子"},
                    {"word": "car", "phonetic": "/kɑːr/", "cn": "小汽车"},
                ],
            },
            "soft": {
                "sound": "/s/",
                "rule": "c 后面是 e、i、y → 软音 /s/",
                "examples": [
                    {"word": "city", "phonetic": "/ˈsɪti/", "cn": "城市"},
                    {"word": "ice", "phonetic": "/aɪs/", "cn": "冰"},
                    {"word": "pencil", "phonetic": "/ˈpɛnsəl/", "cn": "铅笔"},
                ],
            },
            "scope": "本课同时介绍两条字母发音规律：c 在 a、o、u 前通常发硬音 /k/，在 e、i、y 前通常发软音 /s/。硬音要求会拼读，软音先做初步辨音。软音 c 是字母发音规律，不属于 sh / ch / th 等辅音字母组合；后续在第21课「拼读规律：开音节与闭音节」复习强化，并在第24课综合闯关中检测。",
        },
        "examples": [
            {
                "word": "cat", "phonetic": "/kæt/", "cn": "猫",
                "spellingLetters": ["c", "a", "t"],
                "phonemes": ["/k/", "/æ/", "/t/"],
                "note": "c 后面是 a，发硬音 /k/。字母与音素一一对应，可完整拼读。",
            },
            {
                "word": "cup", "phonetic": "/kʌp/", "cn": "杯子",
                "spellingLetters": ["c", "u", "p"],
                "phonemes": ["/k/", "/ʌ/", "/p/"],
                "note": "c 后面是 u，发硬音 /k/。/k/ + /ʌ/ + /p/ → cup。",
            },
            {
                "word": "car", "phonetic": "/kɑːr/", "cn": "小汽车",
                "spellingLetters": ["c", "a", "r"],
                "phonemes": ["/k/", "/ɑː/", "/r/"],
                "note": "c 后面是 a，发硬音 /k/；ar 组合的 /ɑːr/ 以后单元详讲，本课抓开头 /k/。",
            },
            {
                "word": "city", "phonetic": "/ˈsɪti/", "cn": "城市",
                "spellingLetters": ["c", "i", "t", "y"],
                "phonemes": ["/s/", "/ɪ/", "/t/", "/i/"],
                "note": "c 后面是 i，发软音 /s/。这里只做认识，不要求拼读整个词。",
            },
        ],
        "blending": {
            "concept": "拼读时读的是音素 /k/，不是字母名称 /siː/。",
            "steps": [
                {"letters": "c", "sound": "/k/", "action": "c 后面是 a/u，读硬音 /k/，不读字母名 /siː/"},
                {"letters": "at", "sound": "/æt/", "action": "/æ/ 和 /t/ 连读成 /æt/"},
                {"letters": "cat", "sound": "/kæt/", "action": "/k/ + /æt/ → cat"},
            ],
        },
        "listening": {
            "prompt": "听一听，哪个单词以硬音 /k/ 开头？",
            "options": ["cup", "sun", "red"],
            "answer": "cup",
            "explainRight": "cup 开头是硬音 /k/：舌后部抵住软腭，堵住气流后突然放开冲出，声带不振动。",
            "explainWrong": "sun 开头是 /s/，red 开头是 /r/。再听一遍，找舌后部顶住软腭再放开、气流冲出来的那个音。",
        },
        "practice": [
            {"type": "听音选词", "prompt": "播放 /k/，选出以这个音开头的单词", "options": ["car", "ice", "milk"], "answer": "car"},
            {"type": "软硬分类", "prompt": "把单词按 c 的读音分类", "options": ["cat", "city", "cup", "ice"], "answer": {"硬音 /k/": ["cat", "cup"], "软音 /s/": ["city", "ice"]}, "explain": "看 c 后面跟的字母：a/o/u 通常硬 /k/，e/i/y 通常软 /s/。这是字母发音规律，不是辅音字母组合。"},
            {"type": "跟读", "prompt": "跟着读：/k/ → /æt/ → cat，每个读 3 遍", "tip": "舌后部顶住软腭憋住气，再突然放开送出 /k/，接着连读 /æt/。"},
        ],
        "review": [
            "跟读 4 个例词各 3 遍，重点分清 cat 的 /k/ 和 city 的 /s/。",
            "说出「c 后面跟哪些字母发 /k/、哪些发 /s/」的小口诀。",
            "下次课前听音辨音小测：分得清硬音 /k/ 和软音 /s/。",
        ],
        "reward": {"stars": 3, "badge": "字母小达人"},
    },
]

out = {
    "meta": {
        "name": "自然拼读系统课程",
        "version": "0.4-sample-final",
        "audience": "中国6-12岁儿童",
        "accent": "美式发音（General American），音标为美式IPA",
        "ipaNotation": (
            "音标规范：统一 General American（GA，美式发音，r 化音）与美式 IPA。"
            "短元音不带长音符：/æ/ /ɛ/ /ɪ/ /ɑ/ /ʌ/ /ʊ/ /ə/；"
            "长元音与双元音：/iː/ /eɪ/ /aɪ/ /oʊ/ /uː/ /aʊ/ /ɔː/；"
            "r 控制元音：/ɑːr/（ar）、/ɔːr/（or）、/ɜːr/（er/ir/ur）。"
            "Short o（LOT 元音）写作 /ɑ/：hot /hɑt/、box /bɑks/、dog /dɑɡ/，"
            "不用英式 /ɒ/，也不标成 /ɑː/；father 的 PALM 元音用 /ɑː/。"
            "Short e（DRESS 元音）写作 /ɛ/：red /rɛd/、pen /pɛn/、bed /bɛd/、"
            "desk /dɛsk/、head /hɛd/，不用字母 e 的音标表示短元音；字母 e 只作为 /eɪ/ 双元音的起点出现。"
        ),
        "audio": "browser-tts",
        "note": "目录为完整设计（6单元24课）；前3课为详细示范（含八大教学环节），其余为大纲，供确认后批量补齐。",
        "pedagogy": "由易到难：字母音→短元音→长元音(Magic E)→字母组合→拼读规律与听音辨音→趣味闯关。每课含八个教学环节：学习目标、术语区分、发音指导、例词、拼读过程、听音辨音、互动练习、课后复习。",
        "terminology": terminology,
    },
    "units": units,
    "detailed_lessons": detailed_lessons,
}

with open("content/phonics/phonics-curriculum.json", "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, indent=2)

print("拼读课程生成成功:", len(units), "单元 /", sum(len(u["lessons"]) for u in units), "课")
print("详细示范课:", len(detailed_lessons), "课")
for lesson in detailed_lessons:
    print("  -", lesson["titleZh"], "| 环节:",
          "、".join(["学习目标", "术语区分", "发音指导", "例词", "拼读过程", "听音辨音", "互动练习", "课后复习"]))
