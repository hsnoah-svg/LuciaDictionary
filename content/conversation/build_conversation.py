# -*- coding: utf-8 -*-
"""生成10大生活情景口语课程 JSON（最终修订版 v0.4）。

v0.4 定点修订：仅把重点单词 friend 的音标由 /frend/ 统一为 /frɛnd/，
对话文本、中英对照、跟读、练习、角色扮演、测试与 10 个主题均不变。

v0.3 定点修订（保留 10 主题与两课完整结构）：
1. 餐厅对话「And what about you, little boy?」改为「And what about you?」，中文同步改为「那你呢？」。
2. 复核两篇对话的自然度、年龄适配性与中英对应；t01 末句补足「I like noodles, too.」使回应更自然。
3. 逐句跟读、完整对话练习、角色扮演、理解测试全部保留，未改动结构。
"""
import json

topics = [
    {"id": "t01", "title": "Introducing Myself", "titleZh": "自我介绍", "visual": "👋 两个小朋友挥手打招呼", "status": "detailed", "dialogueLines": 12,
     "rolePlay": {"roles": ["小朋友A", "小朋友B"], "props": ["姓名卡", "一张画着自己爱好的小画"], "task": "互相认识，说出名字、年龄、爱好和喜欢的食物", "frame": "Hi, I'm ... / What's your name? / I like ... / My favorite food is ..."}},
    {"id": "t02", "title": "My Family", "titleZh": "我的家庭", "visual": "👨‍👩‍👧 全家福照片", "status": "outline",
     "rolePlay": {"roles": ["小朋友", "同学"], "props": ["全家福照片"], "task": "指着照片介绍家人", "frame": "This is my ... / He / She is ..."}},
    {"id": "t03", "title": "At School", "titleZh": "在学校", "visual": "🏫 教室和课桌", "status": "outline",
     "rolePlay": {"roles": ["学生", "老师"], "props": ["课本", "书包"], "task": "课堂问答与借文具", "frame": "Can I use your ...? / Sure, here you are."}},
    {"id": "t04", "title": "Shopping", "titleZh": "购物", "visual": "🛒 购物车和玩具", "status": "outline",
     "rolePlay": {"roles": ["顾客", "店员"], "props": ["玩具标价牌", "钱币卡片"], "task": "问价、挑选、付款", "frame": "How much is it? / I'll take it."}},
    {"id": "t05", "title": "At the Restaurant", "titleZh": "在餐厅", "visual": "🍔 汉堡和饮料", "status": "detailed", "dialogueLines": 12,
     "rolePlay": {"roles": ["小朋友", "服务员", "家长"], "props": ["菜单", "食物卡片"], "task": "看菜单点餐、表达喜好、礼貌回应", "frame": "What would you like? / I'd like ..., please. / Anything else?"}},
    {"id": "t06", "title": "Asking for Directions", "titleZh": "问路", "visual": "🗺️ 地图和路牌", "status": "outline",
     "rolePlay": {"roles": ["问路人", "指路人"], "props": ["简易地图"], "task": "问路和指路", "frame": "Where is the ...? / Turn left / right."}},
    {"id": "t07", "title": "Weather and Seasons", "titleZh": "天气与季节", "visual": "☀️🌧️ 太阳和雨滴", "status": "outline",
     "rolePlay": {"roles": ["小朋友A", "小朋友B"], "props": ["天气图卡"], "task": "谈论今天天气与喜欢的季节", "frame": "How's the weather? / It's ... / I like ..."}},
    {"id": "t08", "title": "Hobbies and Sports", "titleZh": "爱好与运动", "visual": "⚽ 足球和画笔", "status": "outline",
     "rolePlay": {"roles": ["小朋友A", "小朋友B"], "props": ["运动器材卡片"], "task": "说自己的爱好、邀请一起玩", "frame": "I like ... / Do you like ...? / Let's ..."}},
    {"id": "t09", "title": "At the Doctor's", "titleZh": "看医生", "visual": "🩺 听诊器和医生", "status": "outline",
     "rolePlay": {"roles": ["医生", "小朋友"], "props": ["玩具听诊器"], "task": "描述不舒服、听医嘱", "frame": "What's wrong? / I have a ... / Take care."}},
    {"id": "t10", "title": "Traveling", "titleZh": "旅行", "visual": "✈️ 飞机和行李箱", "status": "outline",
     "rolePlay": {"roles": ["小朋友", "家长/同伴"], "props": ["行李箱", "车票/机票卡"], "task": "谈论要去哪里、旅途见闻", "frame": "Where are you going? / I'm going to ... / It's fun."}},
]

detailed_topics = [
    {
        "id": "t01",
        "title": "Introducing Myself",
        "titleZh": "自我介绍",
        "visual": "👋 两个小朋友挥手打招呼的卡通插画",
        "scene": "新学期的第一天，两个小朋友在教室门口第一次见面",
        "objectives": [
            "会用 Hi / Hello 打招呼并说出自己的名字",
            "会问「你几岁」并回答",
            "能说出自己的爱好和喜欢的食物",
            "会用 Nice to meet you 礼貌收尾",
        ],
        "dialogue": [
            {"speaker": "A", "en": "Hi! I'm Lily. What's your name?", "cn": "嗨！我叫莉莉。你叫什么名字？"},
            {"speaker": "B", "en": "My name's Tom. Nice to meet you!", "cn": "我叫汤姆。很高兴认识你！"},
            {"speaker": "A", "en": "Nice to meet you, too. How old are you?", "cn": "我也很高兴认识你。你几岁了？"},
            {"speaker": "B", "en": "I'm nine. And you?", "cn": "我九岁。你呢？"},
            {"speaker": "A", "en": "I'm nine, too! I like drawing. Do you like drawing?", "cn": "我也九岁！我喜欢画画。你喜欢画画吗？"},
            {"speaker": "B", "en": "No, I don't. I like playing soccer.", "cn": "不，我不喜欢。我喜欢踢足球。"},
            {"speaker": "A", "en": "Cool! My favorite food is pizza. What's yours?", "cn": "太酷了！我最喜欢的食物是披萨。你呢？"},
            {"speaker": "B", "en": "I love noodles! My mom makes them at home.", "cn": "我爱吃面条！我妈妈在家做面条。"},
            {"speaker": "A", "en": "Yummy! I like noodles, too. Let's be friends!", "cn": "真好吃！我也喜欢面条。我们做朋友吧！"},
            {"speaker": "B", "en": "Sure! See you at school.", "cn": "好呀！学校见。"},
        ],
        "keyWords": [
            {"word": "name", "cn": "名字", "phonetic": "/neɪm/"},
            {"word": "friend", "cn": "朋友", "phonetic": "/frɛnd/"},
            {"word": "drawing", "cn": "画画", "phonetic": "/ˈdrɔːɪŋ/"},
            {"word": "favorite", "cn": "最喜欢的", "phonetic": "/ˈfeɪvərɪt/"},
        ],
        "keyExpressions": [
            {"en": "What's your name?", "cn": "你叫什么名字？", "tip": "口语里常把 What is 缩读成 What's"},
            {"en": "I like ... / I don't like ...", "cn": "我喜欢…… / 我不喜欢……"},
            {"en": "My favorite food is ...", "cn": "我最喜欢的食物是……"},
            {"en": "Nice to meet you, too.", "cn": "我也很高兴认识你。"},
        ],
        "shadowing": [
            {"en": "Hi! I'm Lily. What's your name?", "cn": "嗨！我叫莉莉。你叫什么名字？", "tip": "I'm 是 I am 的缩写，读得像「爱姆」；整句一口气读完"},
            {"en": "I like drawing. Do you like drawing?", "cn": "我喜欢画画。你喜欢画画吗？", "tip": "第二句句尾语调上扬，表示在提问"},
            {"en": "My favorite food is pizza. What's yours?", "cn": "我最喜欢的食物是披萨。你呢？", "tip": "favorite 重音在最前：FEI-vo-rit；yours 读 /jʊrz/"},
            {"en": "Nice to meet you, too.", "cn": "我也很高兴认识你。", "tip": "too 放在句尾，读得轻一点"},
        ],
        "fullDialoguePractice": {
            "step1": "逐句跟读：点 🔊 听一句，暂停，模仿语音语调跟读一遍，再听一遍对比。",
            "step2": "看中文说英文：只看中文提示，尝试说出对应英文句子，说不出再点开看。",
            "step3": "完整对话：两人一组，分角色 A / B 从头到尾演一遍。",
            "step4": "替换练习：把 drawing、pizza、nine 换成自己的真实信息，重新介绍一次。",
        },
        "rolePlay": {
            "roles": ["小朋友A（莉莉）", "小朋友B（汤姆）"],
            "props": ["写有自己名字的姓名卡", "一张画着爱好的小画", "一张食物图片"],
            "task": "第一次见面：打招呼 → 问名字 → 问年龄 → 聊爱好和喜欢的食物 → 成为朋友",
            "frame": "Hi, I'm ... / What's your name? / I like ... / My favorite food is ... / Let's be friends!",
            "tips": "看着对方的眼睛说；声音响亮；记得微笑。",
        },
        "quiz": [
            {"q": "Lily 几岁了？", "options": ["8岁", "9岁", "10岁"], "answer": "9岁", "explain": "Lily 说「I'm nine, too!」，所以她九岁。"},
            {"q": "Tom 喜欢什么？", "options": ["画画", "踢足球", "吃披萨"], "answer": "踢足球", "explain": "Tom 说「I like playing soccer.」soccer 是足球。"},
            {"q": "Lily 最喜欢的食物是什么？", "options": ["披萨", "面条", "米饭"], "answer": "披萨", "explain": "Lily 说「My favorite food is pizza.」面条是 Tom 爱吃的。"},
            {"q": "「很高兴认识你」用英语怎么说？", "options": ["Nice to meet you.", "See you later.", "Thank you."], "answer": "Nice to meet you.", "explain": "「See you later」是「回头见」，「Thank you」是「谢谢」。"},
        ],
        "reward": {"stars": 5, "badge": "社交小达人"},
    },
    {
        "id": "t05",
        "title": "At the Restaurant",
        "titleZh": "在餐厅",
        "visual": "🍔 卡通汉堡和饮料，小朋友坐在餐桌前看菜单",
        "scene": "周末和妈妈在餐厅吃饭，服务员过来点餐",
        "objectives": [
            "会回答 What would you like，用 I'd like ... 点餐",
            "会用 Would you like ...? 与 Yes, please / No, thanks 回应",
            "能说出自己喜欢的食物",
            "会礼貌地道谢和回应",
        ],
        "dialogue": [
            {"speaker": "Waiter", "en": "Hello! What would you like to eat?", "cn": "你好！你们想吃点什么？"},
            {"speaker": "Mom", "en": "I'd like some rice and chicken, please.", "cn": "我想要一些米饭和鸡肉，谢谢。"},
            {"speaker": "Waiter", "en": "Sure. And what about you?", "cn": "好的。那你呢？"},
            {"speaker": "Kid", "en": "I'd like a hamburger and some milk, please.", "cn": "我想要一个汉堡和一些牛奶，谢谢。"},
            {"speaker": "Waiter", "en": "Would you like some fries, too?", "cn": "你还想要一些薯条吗？"},
            {"speaker": "Kid", "en": "Yes, please! I love fries. They're my favorite.", "cn": "好的，谢谢！我爱吃薯条，它们是我的最爱。"},
            {"speaker": "Mom", "en": "And could I have some water, please?", "cn": "那能给我一些水吗，谢谢？"},
            {"speaker": "Waiter", "en": "Of course. Here's your food. Enjoy your meal!", "cn": "当然。这是你们的食物。祝你们用餐愉快！"},
            {"speaker": "Kid", "en": "Thank you! It looks yummy.", "cn": "谢谢！看起来很好吃。"},
            {"speaker": "Waiter", "en": "You're welcome!", "cn": "不客气！"},
        ],
        "keyWords": [
            {"word": "hamburger", "cn": "汉堡", "phonetic": "/ˈhæmbɜːrɡər/"},
            {"word": "fries", "cn": "薯条", "phonetic": "/fraɪz/"},
            {"word": "milk", "cn": "牛奶", "phonetic": "/mɪlk/"},
            {"word": "water", "cn": "水", "phonetic": "/ˈwɔːtər/"},
        ],
        "keyExpressions": [
            {"en": "What would you like?", "cn": "你想要什么？", "tip": "服务员常用的问话"},
            {"en": "I'd like ..., please.", "cn": "我想要……，谢谢。", "tip": "I'd like 是 I would like 的缩写，比 I want 更礼貌"},
            {"en": "Would you like ...? — Yes, please. / No, thanks.", "cn": "你想要……吗？—— 好的，谢谢。/ 不用了，谢谢。"},
            {"en": "Enjoy your meal!", "cn": "祝你用餐愉快！"},
        ],
        "shadowing": [
            {"en": "I'd like a hamburger and some milk, please.", "cn": "我想要一个汉堡和一些牛奶，谢谢。", "tip": "I'd like 连读，句尾 please 语调稍微下扬，更有礼貌"},
            {"en": "Would you like some fries, too?", "cn": "你还想要一些薯条吗？", "tip": "这是问句，句尾 too 语调上扬"},
            {"en": "Yes, please! I love fries. They're my favorite.", "cn": "好的，谢谢！我爱吃薯条，它们是我的最爱。", "tip": "favorite 重音在最前，读出开心的感觉"},
            {"en": "Thank you! It looks yummy.", "cn": "谢谢！看起来很好吃。", "tip": "yummy 是小朋友常说的「好吃」，比 delicious 更口语"},
        ],
        "fullDialoguePractice": {
            "step1": "逐句跟读：点 🔊 听一句，暂停模仿，重点练 I'd like 和 Would you like 的语调。",
            "step2": "角色配音：关掉文字，只看说话人，凭记忆把整段对话说出来。",
            "step3": "完整表演：三人一组分角色（服务员 / 妈妈 / 小朋友）从头演到尾。",
            "step4": "换菜单练习：把 hamburger、fries 换成自己爱吃的食物，重新点一次餐。",
        },
        "rolePlay": {
            "roles": ["小朋友（顾客）", "服务员", "妈妈"],
            "props": ["一张儿童菜单", "食物图片卡", "玩具钱币"],
            "task": "看菜单点一份自己爱吃的套餐：礼貌打招呼 → 点主食和饮料 → 回应推荐 → 道谢",
            "frame": "What would you like? / I'd like ..., please. / Would you like ...? / Yes, please / No, thanks / Enjoy your meal!",
            "tips": "点餐时看着菜单说；记得说 please 和 thank you；声音清楚。",
        },
        "quiz": [
            {"q": "小朋友点了什么喝的？", "options": ["果汁", "牛奶", "水"], "answer": "牛奶", "explain": "小朋友说「I'd like a hamburger and some milk.」water 是妈妈要的。"},
            {"q": "小朋友最喜欢吃什么？", "options": ["薯条", "米饭", "鸡肉"], "answer": "薯条", "explain": "小朋友说「I love fries. They're my favorite.」fries 就是薯条。"},
            {"q": "「我想要一个汉堡」用英语怎么说？", "options": ["I'd like a hamburger.", "I have a hamburger.", "I see a hamburger."], "answer": "I'd like a hamburger.", "explain": "I'd like 表示「我想要」，比 I want 更礼貌。"},
            {"q": "服务员说 Enjoy your meal 是什么意思？", "options": ["祝你用餐愉快", "请买单", "这是菜单"], "answer": "祝你用餐愉快", "explain": "meal 是一餐，Enjoy your meal 是祝人吃得开心。"},
        ],
        "reward": {"stars": 5, "badge": "点餐小能手"},
    },
]

out = {
    "meta": {
        "name": "10大生活情景口语课程",
        "version": "0.4-sample-final",
        "audience": "中国6-12岁儿童",
        "accent": "美式发音（General American）",
        "audio": "browser-tts",
        "note": "保留用户指定的 10 个主题。每个主题都有角色扮演设计。t01、t05 为完整对话示范（含逐句跟读、完整对话练习、角色扮演、理解测试）；其余 8 个主题为大纲+角色扮演框架，确认后按同一标准批量补齐完整对话——后续每个主题都会包含完整对话，而不只是大纲。",
        "deliveryStandard": "每个主题完整交付须含：自然地道儿童对话、中英对照、重点单词与表达、逐句跟读、完整对话练习、角色扮演设计、理解测试（带解析）、发音与奖励。",
    },
    "topics": topics,
    "detailed_topics": detailed_topics,
}

with open("content/conversation/conversation-curriculum.json", "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, indent=2)

print("口语课程生成成功:", len(topics), "个主题")
print("含角色扮演设计的主题:", sum(1 for t in topics if "rolePlay" in t))
print("完整对话示范:", len(detailed_topics), "个")
for t in detailed_topics:
    print("  -", t["title"], "| 对话", len(t["dialogue"]), "句 | 跟读", len(t["shadowing"]), "句 | 测试", len(t["quiz"]), "题")
