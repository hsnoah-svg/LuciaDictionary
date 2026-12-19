# -*- coding: utf-8 -*-
"""生成小学核心词库样本（100词）· 最终修订版 v0.4

v0.4 定点修订：短元音统一为 /ɛ/（red/pen/bed/desk/head/friend/leg/yellow/seven/
elephant/ten/chair/pencil/egg/bread 等）；保持 v0.3 的 100 词与 42/39/19 分级。

v0.3 定点修订（不推倒重做，保留 v0.2 的 100 词与 42/39/19 分级）：
1. water 分类由「食物」改为「饮品」。
2. apple 增加 spellingLetters / phonemes / phonicsNote：拼写 5 字母 a-p-p-l-e，
   读音 4 音素 /æ/ + /p/ + /ə/ + /l/，明确区分拼写字母与音素。
3. 复核短元音音标：hot /hɑt/、dog /dɑɡ/、doll /dɑl/ 统一为美式 IPA 的 /ɑ/
   （不用英式 /ɒ/，也不写成 /ɑː/）；其余词逐条复核。
4. gradingBasis 明确写为「教学整理建议」，不是教材官方逐词年级认定。
字段: word, phonetic, pos, meaning, level(G1-2/G3-4/G5-6), category,
      example, exampleZh；apple 另附 spellingLetters / phonemes / phonicsNote。
发音统一用浏览器 TTS（免费、无需 API）。
"""
import json
from collections import Counter

# (word, phonetic, pos, meaning, level, category, example, exampleZh)
W = [
    # ---------- 颜色 10 ----------
    ("red", "/rɛd/", "adj.", "红色（的）", "G1-2", "颜色", "My kite is red.", "我的风筝是红色的。"),
    ("blue", "/bluː/", "adj.", "蓝色（的）", "G1-2", "颜色", "The sky is blue.", "天空是蓝色的。"),
    ("yellow", "/ˈjɛloʊ/", "adj.", "黄色（的）", "G1-2", "颜色", "The banana is yellow.", "香蕉是黄色的。"),
    ("green", "/ɡriːn/", "adj.", "绿色（的）", "G1-2", "颜色", "The grass is green.", "草是绿色的。"),
    ("black", "/blæk/", "adj.", "黑色（的）", "G1-2", "颜色", "I have a black cat.", "我有一只黑猫。"),
    ("white", "/waɪt/", "adj.", "白色（的）", "G1-2", "颜色", "The cloud is white.", "云是白色的。"),
    ("orange", "/ˈɔːrɪndʒ/", "adj.", "橙色（的）", "G3-4", "颜色", "My pencil box is orange.", "我的文具盒是橙色的。"),
    ("pink", "/pɪŋk/", "adj.", "粉色（的）", "G3-4", "颜色", "She has a pink bag.", "她有一个粉色的包。"),
    ("purple", "/ˈpɜːrpəl/", "adj.", "紫色（的）", "G3-4", "颜色", "I like the purple flower.", "我喜欢那朵紫色的花。"),
    ("brown", "/braʊn/", "adj.", "棕色（的）", "G3-4", "颜色", "The dog is brown.", "这只狗是棕色的。"),
    # ---------- 数字 10 ----------
    ("one", "/wʌn/", "num.", "一", "G1-2", "数字", "I have one pencil.", "我有一支铅笔。"),
    ("two", "/tuː/", "num.", "二", "G1-2", "数字", "I see two birds.", "我看见两只鸟。"),
    ("three", "/θriː/", "num.", "三", "G1-2", "数字", "There are three cats.", "有三只猫。"),
    ("four", "/fɔːr/", "num.", "四", "G1-2", "数字", "My sister is four.", "我妹妹四岁。"),
    ("five", "/faɪv/", "num.", "五", "G3-4", "数字", "I have five fingers.", "我有五根手指。"),
    ("six", "/sɪks/", "num.", "六", "G3-4", "数字", "Six ducks are swimming.", "六只鸭子在游泳。"),
    ("seven", "/ˈsɛvən/", "num.", "七", "G3-4", "数字", "There are seven days in a week.", "一周有七天。"),
    ("eight", "/eɪt/", "num.", "八", "G3-4", "数字", "I go to bed at eight.", "我八点睡觉。"),
    ("nine", "/naɪn/", "num.", "九", "G3-4", "数字", "I can count to nine.", "我能数到九。"),
    ("ten", "/tɛn/", "num.", "十", "G3-4", "数字", "I have ten crayons.", "我有十支蜡笔。"),
    # ---------- 动物 12 ----------
    ("cat", "/kæt/", "n.", "猫", "G1-2", "动物", "The cat is sleeping.", "猫在睡觉。"),
    ("dog", "/dɑɡ/", "n.", "狗", "G1-2", "动物", "My dog can run fast.", "我的狗跑得很快。"),
    ("bird", "/bɜːrd/", "n.", "鸟", "G1-2", "动物", "A bird is singing.", "一只鸟在唱歌。"),
    ("fish", "/fɪʃ/", "n.", "鱼", "G1-2", "动物", "The fish can swim.", "鱼会游泳。"),
    ("rabbit", "/ˈræbɪt/", "n.", "兔子", "G3-4", "动物", "The rabbit has long ears.", "兔子有长耳朵。"),
    ("duck", "/dʌk/", "n.", "鸭子", "G3-4", "动物", "The duck is in the water.", "鸭子在水里。"),
    ("panda", "/ˈpændə/", "n.", "熊猫", "G5-6", "动物", "The panda is eating bamboo.", "熊猫在吃竹子。"),
    ("monkey", "/ˈmʌŋki/", "n.", "猴子", "G5-6", "动物", "The monkey is climbing a tree.", "猴子在爬树。"),
    ("tiger", "/ˈtaɪɡər/", "n.", "老虎", "G5-6", "动物", "The tiger is strong.", "老虎很强壮。"),
    ("elephant", "/ˈɛlɪfənt/", "n.", "大象", "G5-6", "动物", "The elephant has a long nose.", "大象有长鼻子。"),
    ("lion", "/ˈlaɪən/", "n.", "狮子", "G5-6", "动物", "The lion is big.", "狮子很大。"),
    ("horse", "/hɔːrs/", "n.", "马", "G5-6", "动物", "I can ride a horse.", "我会骑马。"),
    # ---------- 人物与关系 8 ----------
    ("mother", "/ˈmʌðər/", "n.", "妈妈", "G1-2", "人物与关系", "My mother is a teacher.", "我妈妈是老师。"),
    ("father", "/ˈfɑːðər/", "n.", "爸爸", "G1-2", "人物与关系", "My father is tall.", "我爸爸很高。"),
    ("sister", "/ˈsɪstər/", "n.", "姐姐；妹妹", "G1-2", "人物与关系", "I have one sister.", "我有一个姐姐。"),
    ("brother", "/ˈbrʌðər/", "n.", "哥哥；弟弟", "G1-2", "人物与关系", "My brother is seven.", "我弟弟七岁。"),
    ("grandma", "/ˈɡrænmɑː/", "n.", "奶奶；外婆", "G3-4", "人物与关系", "Grandma makes good cakes.", "奶奶做的蛋糕很好吃。"),
    ("grandpa", "/ˈɡrænpɑː/", "n.", "爷爷；外公", "G3-4", "人物与关系", "Grandpa likes to read.", "爷爷喜欢读书。"),
    ("family", "/ˈfæməli/", "n.", "家人", "G5-6", "人物与关系", "I love my family.", "我爱我的家人。"),
    ("friend", "/frɛnd/", "n.", "朋友", "G5-6", "人物与关系", "She is my best friend.", "她是我最好的朋友。"),
    # ---------- 食物 12 ----------
    ("apple", "/ˈæpəl/", "n.", "苹果", "G1-2", "食物", "I eat an apple every day.", "我每天吃一个苹果。"),
    ("banana", "/bəˈnænə/", "n.", "香蕉", "G1-2", "食物", "The banana is sweet.", "香蕉很甜。"),
    ("bread", "/brɛd/", "n.", "面包", "G1-2", "食物", "I have bread for breakfast.", "我早餐吃面包。"),
    ("milk", "/mɪlk/", "n.", "牛奶", "G1-2", "食物", "I drink milk every morning.", "我每天早上喝牛奶。"),
    ("egg", "/ɛɡ/", "n.", "鸡蛋", "G1-2", "食物", "I like eggs.", "我喜欢鸡蛋。"),
    ("rice", "/raɪs/", "n.", "米饭", "G1-2", "食物", "We eat rice for lunch.", "我们午饭吃米饭。"),
    ("water", "/ˈwɔːtər/", "n.", "水", "G3-4", "饮品", "I drink water every day.", "我每天喝水。"),
    ("cake", "/keɪk/", "n.", "蛋糕", "G3-4", "食物", "This cake is yummy.", "这个蛋糕很好吃。"),
    ("chicken", "/ˈtʃɪkɪn/", "n.", "鸡肉", "G3-4", "食物", "I like chicken.", "我喜欢鸡肉。"),
    ("noodles", "/ˈnuːdəlz/", "n.", "面条", "G3-4", "食物", "I like noodles for lunch.", "我午饭喜欢吃面条。"),
    ("tomato", "/təˈmeɪtoʊ/", "n.", "西红柿", "G3-4", "食物", "The tomato is red.", "西红柿是红色的。"),
    ("ice cream", "/ˈaɪs kriːm/", "n.", "冰淇淋", "G5-6", "食物", "I love ice cream.", "我爱吃冰淇淋。"),
    # ---------- 学校 12 ----------
    ("book", "/bʊk/", "n.", "书", "G1-2", "学校", "This is my book.", "这是我的书。"),
    ("pen", "/pɛn/", "n.", "钢笔", "G1-2", "学校", "I write with a pen.", "我用钢笔写字。"),
    ("pencil", "/ˈpɛnsəl/", "n.", "铅笔", "G1-2", "学校", "My pencil is short.", "我的铅笔很短。"),
    ("bag", "/bæɡ/", "n.", "书包", "G1-2", "学校", "My bag is heavy.", "我的书包很重。"),
    ("desk", "/dɛsk/", "n.", "书桌", "G1-2", "学校", "The book is on the desk.", "书在书桌上。"),
    ("chair", "/tʃɛr/", "n.", "椅子", "G3-4", "学校", "Sit on the chair, please.", "请坐在椅子上。"),
    ("teacher", "/ˈtiːtʃər/", "n.", "老师", "G3-4", "学校", "She is my teacher.", "她是我的老师。"),
    ("school", "/skuːl/", "n.", "学校", "G3-4", "学校", "I go to school every day.", "我每天去上学。"),
    ("student", "/ˈstuːdənt/", "n.", "学生", "G3-4", "学校", "I am a student.", "我是一名学生。"),
    ("classroom", "/ˈklæsruːm/", "n.", "教室", "G3-4", "学校", "Our classroom is big.", "我们的教室很大。"),
    ("ruler", "/ˈruːlər/", "n.", "尺子", "G3-4", "学校", "Can I use your ruler?", "我能用一下你的尺子吗？"),
    ("eraser", "/ɪˈreɪsər/", "n.", "橡皮", "G3-4", "学校", "I have a new eraser.", "我有一块新橡皮。"),
    # ---------- 身体 8 ----------
    ("head", "/hɛd/", "n.", "头", "G1-2", "身体", "Touch your head.", "摸摸你的头。"),
    ("eye", "/aɪ/", "n.", "眼睛", "G1-2", "身体", "She has big eyes.", "她有一双大眼睛。"),
    ("ear", "/ɪr/", "n.", "耳朵", "G3-4", "身体", "Rabbits have long ears.", "兔子有长耳朵。"),
    ("nose", "/noʊz/", "n.", "鼻子", "G1-2", "身体", "The elephant has a long nose.", "大象有长鼻子。"),
    ("mouth", "/maʊθ/", "n.", "嘴", "G1-2", "身体", "Open your mouth.", "张开你的嘴。"),
    ("hand", "/hænd/", "n.", "手", "G3-4", "身体", "Wash your hands.", "洗洗你的手。"),
    ("foot", "/fʊt/", "n.", "脚", "G3-4", "身体", "My foot hurts.", "我的脚疼。"),
    ("leg", "/lɛɡ/", "n.", "腿", "G3-4", "身体", "The bird has two legs.", "鸟有两条腿。"),
    # ---------- 玩具 4 ----------
    ("ball", "/bɔːl/", "n.", "球", "G1-2", "玩具", "Let's play ball.", "我们一起玩球吧。"),
    ("car", "/kɑːr/", "n.", "小汽车", "G3-4", "玩具", "I have a toy car.", "我有一辆玩具汽车。"),
    ("doll", "/dɑl/", "n.", "洋娃娃", "G3-4", "玩具", "She likes her doll.", "她喜欢她的洋娃娃。"),
    ("kite", "/kaɪt/", "n.", "风筝", "G3-4", "玩具", "We fly a kite in the park.", "我们在公园放风筝。"),
    # ---------- 动作 10 ----------
    ("run", "/rʌn/", "v.", "跑", "G1-2", "动作", "I can run fast.", "我能跑得很快。"),
    ("jump", "/dʒʌmp/", "v.", "跳", "G1-2", "动作", "The rabbit can jump.", "兔子会跳。"),
    ("swim", "/swɪm/", "v.", "游泳", "G1-2", "动作", "I can swim.", "我会游泳。"),
    ("sing", "/sɪŋ/", "v.", "唱歌", "G3-4", "动作", "Let's sing a song.", "我们唱首歌吧。"),
    ("dance", "/dæns/", "v.", "跳舞", "G3-4", "动作", "She can dance.", "她会跳舞。"),
    ("play", "/pleɪ/", "v.", "玩", "G1-2", "动作", "I play with my friends.", "我和朋友们一起玩。"),
    ("eat", "/iːt/", "v.", "吃", "G3-4", "动作", "I eat breakfast at seven.", "我七点吃早餐。"),
    ("sleep", "/sliːp/", "v.", "睡觉", "G3-4", "动作", "I sleep at nine.", "我九点睡觉。"),
    ("read", "/riːd/", "v.", "阅读", "G5-6", "动作", "I read books every day.", "我每天读书。"),
    ("write", "/raɪt/", "v.", "写", "G5-6", "动作", "I can write my name.", "我会写我的名字。"),
    # ---------- 自然 6 ----------
    ("sun", "/sʌn/", "n.", "太阳", "G1-2", "自然", "The sun is bright.", "太阳很明亮。"),
    ("tree", "/triː/", "n.", "树", "G1-2", "自然", "The tree is tall.", "这棵树很高。"),
    ("rain", "/reɪn/", "v.", "下雨", "G5-6", "自然", "It is raining now.", "现在正在下雨。"),
    ("wind", "/wɪnd/", "n.", "风", "G5-6", "自然", "The wind is strong.", "风很大。"),
    ("cloud", "/klaʊd/", "n.", "云", "G5-6", "自然", "There are white clouds.", "天上有白云。"),
    ("snow", "/snoʊ/", "n.", "雪", "G5-6", "自然", "I like snow.", "我喜欢雪。"),
    # ---------- 形容词与情感 8 ----------
    ("big", "/bɪɡ/", "adj.", "大的", "G3-4", "形容词", "The elephant is big.", "大象很大。"),
    ("small", "/smɔːl/", "adj.", "小的", "G1-2", "形容词", "My cat is small.", "我的猫很小。"),
    ("good", "/ɡʊd/", "adj.", "好的", "G3-4", "形容词", "You are a good student.", "你是个好学生。"),
    ("new", "/nuː/", "adj.", "新的", "G1-2", "形容词", "I have a new pen.", "我有一支新笔。"),
    ("happy", "/ˈhæpi/", "adj.", "开心的", "G5-6", "情感", "I am happy today.", "我今天很开心。"),
    ("hot", "/hɑt/", "adj.", "热的", "G5-6", "形容词", "It is hot today.", "今天很热。"),
    ("cold", "/koʊld/", "adj.", "冷的", "G5-6", "形容词", "It is cold in winter.", "冬天很冷。"),
    ("love", "/lʌv/", "v.", "喜爱", "G5-6", "情感", "I love my family.", "我爱我的家人。"),
]

keys = ["word", "phonetic", "pos", "meaning", "level", "category", "example", "exampleZh"]
data = [dict(zip(keys, row)) for row in W]

# apple 专项：区分「拼写字母（5个）」与「音素（4个）」，作为全词库的拼读示范
for d in data:
    if d["word"] == "apple":
        d["spellingLetters"] = ["a", "p", "p", "l", "e"]
        d["phonemes"] = ["/æ/", "/p/", "/ə/", "/l/"]
        d["phonicsNote"] = (
            "拼写 5 个字母 a-p-p-l-e，读音 4 个音素 /æ/ + /p/ + /ə/ + /l/："
            "两个 p 只发一个 /p/；词尾 -le 整体读 /əl/（/ə/ 是轻读元音，/l/ 由舌尖抵上齿龈发出）。"
            "字母数量、字母组合数量与音素数量是三回事，不能混为一谈。"
        )

# 质量检查
assert len(data) == 100, f"词数应为100，实际{len(data)}"
words = [d["word"] for d in data]
assert len(words) == len(set(words)), "有重复词"
for d in data:
    for k in keys:
        assert d.get(k), f"{d['word']} 缺字段 {k}"
    assert d["phonetic"].startswith("/") and d["phonetic"].endswith("/"), f"{d['word']} 音标格式错误"
    assert d["level"] in ("G1-2", "G3-4", "G5-6"), f"{d['word']} 分级错误"
    # 每个词只保留一个义项：中文释义不出现"；"堆砌（sister/brother 的"姐姐；妹妹"是同一概念的两个称呼，单独放行）
    if "；" in d["meaning"] and d["word"] not in ("sister", "brother", "grandma", "grandpa"):
        raise AssertionError(f"{d['word']} 释义堆砌多义词: {d['meaning']}")

out = {
    "meta": {
        "name": "小学核心英语词汇样本",
        "version": "0.4-sample-final",
        "count": len(data),
        "levels": {"G1-2": "小学低年级", "G3-4": "小学中年级", "G5-6": "小学高年级"},
        "audio": "browser-tts",
        "accent": "美式英语（General American），音标为美式IPA",
        "gradingBasis": (
            "本分级是教学整理建议，不是任何教材或考试机构的官方逐词年级认定。"
            "整理规则：参考人教版PEP（三年级起点）和外研版（三年级起点）常用词汇表的"
            "出现顺序与主题分布，结合中国小学生一般学习进度，按「首次系统接触该词的年级段」"
            "归入 G1-2 / G3-4 / G5-6；同一词即使在高年级阅读与写作中高频复现，"
            "仍保留在首次学习段，不重复计词。G1-2 多为启蒙阶段已接触的颜色、数字、身体、"
            "基础动作与日常名词；G3-4 为三四年级教材核心词；G5-6 为高年级阅读写作常用的"
            "动物、天气、情感、家庭等主题词。不同版本教材、地区与学校进度存在差异，"
            "实际教学可按班级情况调整。"
        ),
        "note": (
            "每词只保留最常用、最值得孩子掌握的一个义项；例句逐条按 6–12 岁儿童生活经验复核；"
            "water 归入「饮品」；apple 附拼写字母与音素分解示例（5 字母 / 4 音素）；"
            "短元音 hot/dog/doll 统一美式 IPA /ɑ/；短元音 e 统一为 /ɛ/（GA 美式 IPA）。发音用浏览器 TTS（免费、无需付费 API）。"
        ),
    },
    "words": data,
}
with open("content/vocab/primary-100.json", "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, indent=2)

print("生成成功:", len(data), "词")
print("分级分布:", dict(Counter(d["level"] for d in data)))
print("分类分布:", dict(Counter(d["category"] for d in data)))
print("文件: content/vocab/primary-100.json")
