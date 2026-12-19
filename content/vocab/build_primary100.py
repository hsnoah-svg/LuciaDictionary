# -*- coding: utf-8 -*-
"""生成小学核心词库样本（100词）。
字段: word, phonetic, pos, meaning, level(G1-2/G3-4/G5-6), category,
      example, exampleZh。发音统一用浏览器 TTS（免费、可商用、无需 API）。
编写原则：中国小学教材高频词；释义取小学最常用义，剔除成人化含义；
例句短小、生活化、儿童可理解。
"""
import json

# (word, phonetic, pos, meaning, level, category, example, exampleZh)
W = [
    # ---------- 颜色 10 ----------
    ("red", "/red/", "adj.", "红色（的）", "G1-2", "颜色", "The apple is red.", "苹果是红色的。"),
    ("blue", "/bluː/", "adj.", "蓝色（的）", "G1-2", "颜色", "The sky is blue.", "天空是蓝色的。"),
    ("yellow", "/ˈjeləʊ/", "adj.", "黄色（的）", "G1-2", "颜色", "The banana is yellow.", "香蕉是黄色的。"),
    ("green", "/ɡriːn/", "adj.", "绿色（的）", "G1-2", "颜色", "The grass is green.", "草是绿色的。"),
    ("black", "/blæk/", "adj.", "黑色（的）", "G1-2", "颜色", "The cat is black.", "这只猫是黑色的。"),
    ("white", "/waɪt/", "adj.", "白色（的）", "G1-2", "颜色", "The cloud is white.", "云是白色的。"),
    ("orange", "/ˈɒrɪndʒ/", "adj./n.", "橙色（的）；橙子", "G1-2", "颜色", "I like orange juice.", "我喜欢橙汁。"),
    ("pink", "/pɪŋk/", "adj.", "粉色（的）", "G1-2", "颜色", "She has a pink bag.", "她有一个粉色的包。"),
    ("purple", "/ˈpɜːpl/", "adj.", "紫色（的）", "G3-4", "颜色", "I like the purple flower.", "我喜欢那朵紫色的花。"),
    ("brown", "/braʊn/", "adj.", "棕色（的）", "G3-4", "颜色", "The dog is brown.", "这只狗是棕色的。"),
    # ---------- 数字 10 ----------
    ("one", "/wʌn/", "num.", "一", "G1-2", "数字", "I have one pen.", "我有一支笔。"),
    ("two", "/tuː/", "num.", "二", "G1-2", "数字", "I see two birds.", "我看见两只鸟。"),
    ("three", "/θriː/", "num.", "三", "G1-2", "数字", "There are three cats.", "有三只猫。"),
    ("four", "/fɔː(r)/", "num.", "四", "G1-2", "数字", "I am four years old.", "我四岁了。"),
    ("five", "/faɪv/", "num.", "五", "G1-2", "数字", "I have five fingers.", "我有五根手指。"),
    ("six", "/sɪks/", "num.", "六", "G3-4", "数字", "Six ducks are swimming.", "六只鸭子在游泳。"),
    ("seven", "/ˈsevn/", "num.", "七", "G3-4", "数字", "There are seven days in a week.", "一周有七天。"),
    ("eight", "/eɪt/", "num.", "八", "G3-4", "数字", "It is eight o'clock.", "现在八点了。"),
    ("nine", "/naɪn/", "num.", "九", "G3-4", "数字", "I can count to nine.", "我能数到九。"),
    ("ten", "/ten/", "num.", "十", "G3-4", "数字", "I have ten crayons.", "我有十支蜡笔。"),
    # ---------- 动物 12 ----------
    ("cat", "/kæt/", "n.", "猫", "G1-2", "动物", "The cat is sleeping.", "猫在睡觉。"),
    ("dog", "/dɒɡ/", "n.", "狗", "G1-2", "动物", "The dog can run fast.", "狗能跑得很快。"),
    ("bird", "/bɜːd/", "n.", "鸟", "G1-2", "动物", "A bird is singing.", "一只鸟在唱歌。"),
    ("fish", "/fɪʃ/", "n.", "鱼", "G1-2", "动物", "The fish can swim.", "鱼会游泳。"),
    ("rabbit", "/ˈræbɪt/", "n.", "兔子", "G1-2", "动物", "The rabbit has long ears.", "兔子有长耳朵。"),
    ("duck", "/dʌk/", "n.", "鸭子", "G1-2", "动物", "The duck is in the water.", "鸭子在水里。"),
    ("panda", "/ˈpændə/", "n.", "熊猫", "G3-4", "动物", "The panda is eating bamboo.", "熊猫在吃竹子。"),
    ("tiger", "/ˈtaɪɡə(r)/", "n.", "老虎", "G3-4", "动物", "The tiger is big and strong.", "老虎又大又壮。"),
    ("elephant", "/ˈelɪfənt/", "n.", "大象", "G3-4", "动物", "The elephant has a long nose.", "大象有长鼻子。"),
    ("monkey", "/ˈmʌŋki/", "n.", "猴子", "G3-4", "动物", "The monkey is climbing a tree.", "猴子在爬树。"),
    ("lion", "/ˈlaɪən/", "n.", "狮子", "G3-4", "动物", "The lion looks very strong.", "狮子看起来很强壮。"),
    ("horse", "/hɔːs/", "n.", "马", "G5-6", "动物", "I can ride a horse.", "我会骑马。"),
    # ---------- 家庭 8 ----------
    ("mother", "/ˈmʌðə(r)/", "n.", "妈妈", "G1-2", "家庭", "My mother is a teacher.", "我妈妈是老师。"),
    ("father", "/ˈfɑːðə(r)/", "n.", "爸爸", "G1-2", "家庭", "My father is tall.", "我爸爸很高。"),
    ("sister", "/ˈsɪstə(r)/", "n.", "姐姐；妹妹", "G1-2", "家庭", "I have one sister.", "我有一个姐姐。"),
    ("brother", "/ˈbrʌðə(r)/", "n.", "哥哥；弟弟", "G1-2", "家庭", "My brother is seven.", "我弟弟七岁。"),
    ("grandma", "/ˈɡrænmɑː/", "n.", "奶奶；外婆", "G3-4", "家庭", "Grandma makes good cakes.", "奶奶做的蛋糕很好吃。"),
    ("grandpa", "/ˈɡrænpɑː/", "n.", "爷爷；外公", "G3-4", "家庭", "Grandpa likes to read.", "爷爷喜欢读书。"),
    ("family", "/ˈfæməli/", "n.", "家庭；家人", "G3-4", "家庭", "I love my family.", "我爱我的家人。"),
    ("friend", "/frend/", "n.", "朋友", "G3-4", "家庭", "She is my best friend.", "她是我最好的朋友。"),
    # ---------- 食物 12 ----------
    ("apple", "/ˈæpl/", "n.", "苹果", "G1-2", "食物", "I eat an apple every day.", "我每天吃一个苹果。"),
    ("banana", "/bəˈnɑːnə/", "n.", "香蕉", "G1-2", "食物", "The banana is sweet.", "香蕉很甜。"),
    ("bread", "/bred/", "n.", "面包", "G1-2", "食物", "I have bread for breakfast.", "我早餐吃面包。"),
    ("milk", "/mɪlk/", "n.", "牛奶", "G1-2", "食物", "I drink milk every morning.", "我每天早上喝牛奶。"),
    ("egg", "/eɡ/", "n.", "鸡蛋", "G1-2", "食物", "I like eggs.", "我喜欢鸡蛋。"),
    ("rice", "/raɪs/", "n.", "米饭", "G1-2", "食物", "We eat rice for lunch.", "我们午饭吃米饭。"),
    ("water", "/ˈwɔːtə(r)/", "n.", "水", "G1-2", "食物", "I drink a lot of water.", "我喝很多水。"),
    ("cake", "/keɪk/", "n.", "蛋糕", "G1-2", "食物", "The cake is very nice.", "这个蛋糕很好吃。"),
    ("chicken", "/ˈtʃɪkɪn/", "n.", "鸡肉", "G3-4", "食物", "I like chicken.", "我喜欢鸡肉。"),
    ("noodles", "/ˈnuːdlz/", "n.", "面条", "G3-4", "食物", "I like noodles for lunch.", "我午饭喜欢吃面条。"),
    ("tomato", "/təˈmɑːtəʊ/", "n.", "西红柿", "G3-4", "食物", "The tomato is red.", "西红柿是红色的。"),
    ("ice cream", "/aɪs kriːm/", "n.", "冰淇淋", "G3-4", "食物", "I love ice cream.", "我爱吃冰淇淋。"),
    # ---------- 学校 12 ----------
    ("book", "/bʊk/", "n.", "书", "G1-2", "学校", "This is my book.", "这是我的书。"),
    ("pen", "/pen/", "n.", "钢笔", "G1-2", "学校", "I write with a pen.", "我用钢笔写字。"),
    ("pencil", "/ˈpensl/", "n.", "铅笔", "G1-2", "学校", "My pencil is short.", "我的铅笔很短。"),
    ("bag", "/bæɡ/", "n.", "书包；包", "G1-2", "学校", "My bag is heavy.", "我的书包很重。"),
    ("desk", "/desk/", "n.", "书桌", "G1-2", "学校", "The book is on the desk.", "书在书桌上。"),
    ("chair", "/tʃeə(r)/", "n.", "椅子", "G1-2", "学校", "Sit on the chair, please.", "请坐在椅子上。"),
    ("teacher", "/ˈtiːtʃə(r)/", "n.", "老师", "G1-2", "学校", "She is my teacher.", "她是我的老师。"),
    ("school", "/skuːl/", "n.", "学校", "G1-2", "学校", "I go to school every day.", "我每天去上学。"),
    ("student", "/ˈstjuːdnt/", "n.", "学生", "G3-4", "学校", "I am a student.", "我是一名学生。"),
    ("classroom", "/ˈklɑːsruːm/", "n.", "教室", "G3-4", "学校", "Our classroom is big.", "我们的教室很大。"),
    ("ruler", "/ˈruːlə(r)/", "n.", "尺子", "G3-4", "学校", "Can I use your ruler?", "我能用一下你的尺子吗？"),
    ("eraser", "/ɪˈreɪzə(r)/", "n.", "橡皮", "G3-4", "学校", "I have a new eraser.", "我有一块新橡皮。"),
    # ---------- 身体 8 ----------
    ("head", "/hed/", "n.", "头", "G1-2", "身体", "Touch your head.", "摸摸你的头。"),
    ("eye", "/aɪ/", "n.", "眼睛", "G1-2", "身体", "She has big eyes.", "她有一双大眼睛。"),
    ("ear", "/ɪə(r)/", "n.", "耳朵", "G1-2", "身体", "Rabbits have long ears.", "兔子有长耳朵。"),
    ("nose", "/nəʊz/", "n.", "鼻子", "G1-2", "身体", "The elephant has a long nose.", "大象有长鼻子。"),
    ("mouth", "/maʊθ/", "n.", "嘴", "G1-2", "身体", "Open your mouth.", "张开你的嘴。"),
    ("hand", "/hænd/", "n.", "手", "G1-2", "身体", "Wash your hands.", "洗洗你的手。"),
    ("foot", "/fʊt/", "n.", "脚", "G3-4", "身体", "My foot hurts.", "我的脚疼。"),
    ("leg", "/leɡ/", "n.", "腿", "G3-4", "身体", "The bird has two legs.", "鸟有两条腿。"),
    # ---------- 玩具 4 ----------
    ("ball", "/bɔːl/", "n.", "球", "G1-2", "玩具", "Let's play ball.", "我们一起玩球吧。"),
    ("car", "/kɑː(r)/", "n.", "小汽车", "G1-2", "玩具", "I have a toy car.", "我有一辆玩具汽车。"),
    ("doll", "/dɒl/", "n.", "洋娃娃", "G1-2", "玩具", "She likes her doll.", "她喜欢她的洋娃娃。"),
    ("kite", "/kaɪt/", "n.", "风筝", "G3-4", "玩具", "We fly a kite in the park.", "我们在公园放风筝。"),
    # ---------- 动作 10 ----------
    ("run", "/rʌn/", "v.", "跑", "G1-2", "动作", "I can run fast.", "我能跑得很快。"),
    ("jump", "/dʒʌmp/", "v.", "跳", "G1-2", "动作", "The rabbit can jump.", "兔子会跳。"),
    ("swim", "/swɪm/", "v.", "游泳", "G1-2", "动作", "I can swim.", "我会游泳。"),
    ("sing", "/sɪŋ/", "v.", "唱歌", "G1-2", "动作", "Let's sing a song.", "我们唱首歌吧。"),
    ("dance", "/dɑːns/", "v.", "跳舞", "G1-2", "动作", "She can dance.", "她会跳舞。"),
    ("play", "/pleɪ/", "v.", "玩；踢；打（球）", "G1-2", "动作", "I play with my friends.", "我和朋友们一起玩。"),
    ("eat", "/iːt/", "v.", "吃", "G1-2", "动作", "I eat breakfast at seven.", "我七点吃早餐。"),
    ("sleep", "/sliːp/", "v.", "睡觉", "G1-2", "动作", "I sleep at nine.", "我九点睡觉。"),
    ("read", "/riːd/", "v.", "读；阅读", "G3-4", "动作", "I read books every day.", "我每天读书。"),
    ("write", "/raɪt/", "v.", "写", "G3-4", "动作", "I can write my name.", "我会写我的名字。"),
    # ---------- 天气自然 6 ----------
    ("sun", "/sʌn/", "n.", "太阳", "G1-2", "自然", "The sun is bright.", "太阳很明亮。"),
    ("tree", "/triː/", "n.", "树", "G1-2", "自然", "The tree is tall.", "这棵树很高。"),
    ("rain", "/reɪn/", "n./v.", "雨；下雨", "G3-4", "自然", "It is raining now.", "现在正在下雨。"),
    ("wind", "/wɪnd/", "n.", "风", "G3-4", "自然", "The wind is strong.", "风很大。"),
    ("cloud", "/klaʊd/", "n.", "云", "G3-4", "自然", "There are white clouds.", "天上有白云。"),
    ("snow", "/snəʊ/", "n./v.", "雪；下雪", "G3-4", "自然", "I like snow.", "我喜欢雪。"),
    # ---------- 常用形容词与情感 8 ----------
    ("big", "/bɪɡ/", "adj.", "大的", "G1-2", "形容词", "The elephant is big.", "大象很大。"),
    ("small", "/smɔːl/", "adj.", "小的", "G1-2", "形容词", "The ant is small.", "蚂蚁很小。"),
    ("good", "/ɡʊd/", "adj.", "好的", "G1-2", "形容词", "You are a good student.", "你是个好学生。"),
    ("new", "/njuː/", "adj.", "新的", "G1-2", "形容词", "I have a new pen.", "我有一支新笔。"),
    ("happy", "/ˈhæpi/", "adj.", "快乐的", "G3-4", "形容词", "I am happy today.", "我今天很开心。"),
    ("hot", "/hɒt/", "adj.", "热的", "G3-4", "形容词", "It is hot today.", "今天很热。"),
    ("cold", "/kəʊld/", "adj.", "冷的", "G3-4", "形容词", "It is cold in winter.", "冬天很冷。"),
    ("love", "/lʌv/", "v.", "爱；喜爱", "G3-4", "形容词", "I love my family.", "我爱我的家人。"),
]

keys = ["word", "phonetic", "pos", "meaning", "level", "category", "example", "exampleZh"]
data = [dict(zip(keys, row)) for row in W]

# 质量检查
assert len(data) == 100, f"词数应为100，实际{len(data)}"
words = [d["word"] for d in data]
assert len(words) == len(set(words)), "有重复词"
for d in data:
    for k in keys:
        assert d.get(k), f"{d['word']} 缺字段 {k}"

out = {
    "meta": {
        "name": "小学核心英语词汇样本",
        "version": "0.1-sample",
        "count": len(data),
        "levels": {"G1-2": "小学低年级", "G3-4": "小学中年级", "G5-6": "小学高年级"},
        "audio": "browser-tts",
        "note": "按中国小学教材高频词筛选；释义取小学常用义，已剔除成人化含义；例句儿童化。发音用浏览器TTS，无需付费API。",
    },
    "words": data,
}
with open("content/vocab/primary-100.json", "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, indent=2)

from collections import Counter
print("生成成功:", len(data), "词")
print("分级分布:", dict(Counter(d["level"] for d in data)))
print("分类分布:", dict(Counter(d["category"] for d in data)))
print("文件: content/vocab/primary-100.json")
