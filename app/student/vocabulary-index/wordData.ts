// app/student/vocabulary-index/wordData.ts
export const wordData = [
  // === 原有数据保留 ===
  
  // === 新增基础词根 ===
  {
    root: "re-",
    origin: "词根",
    meaning: "再次、重新",
    description: "re- 是英语中最常见的前缀之一，表示重复或再次的动作。掌握它可以瞬间理解数百个单词。",
    examples: [
      { word: "rebuild", meaning: "重建", breakdown: { root: "re-" }, explanation: "re(再次) + build(建造) = 重建" },
      { word: "review", meaning: "复习、回顾", breakdown: { root: "re-" }, explanation: "re(再次) + view(看) = 再看一遍" }
    ],
    quiz: { question: "reload 的意思是？", options: ["加载完成", "重新加载", "停止加载", "加载失败"], answer: "重新加载" }
  },
  {
    root: "un-",
    origin: "词根",
    meaning: "否定、相反",
    description: "un- 放在词前表示否定或与原意相反，是构词能力极强的前缀。",
    examples: [
      { word: "unhappy", meaning: "不开心", breakdown: { root: "un-" }, explanation: "un(否定) + happy(开心)" },
      { word: "unlock", meaning: "解锁", breakdown: { root: "un-" }, explanation: "un(相反) + lock(锁上)" }
    ],
    quiz: { question: "unsafe 的意思是？", options: ["非常安全", "不安全", "绝对安全", "有点安全"], answer: "不安全" }
  },
  {
    root: "break the ice",
    origin: "习语",
    meaning: "打破僵局、活跃气氛",
    description: "用于描述在陌生或尴尬场合中，通过某种方式让气氛变得轻松自然。",
    examples: [
      { word: "break the ice with a joke", meaning: "用笑话打破僵局", breakdown: { root: "break the ice" }, explanation: "在初次见面或紧张场合，一个小笑话往往能让大家放松下来" }
    ],
    quiz: { question: "break the ice 最适合用在哪种场合？", options: ["独自学习时", "初次见面时", "考试结束后", "睡觉之前"], answer: "初次见面时" }
  },
  {
    root: "spec/spect",
    origin: "词根",
    meaning: "看、观察",
    description: "来自拉丁语 specere，含义为「看」，由此衍生出大量与观察、审视相关的词汇。",
    examples: [
      { word: "inspect", meaning: "检查、视察", breakdown: { root: "spect" }, explanation: "in(向内) + spect(看) = 向内看 = 检查" },
      { word: "spectator", meaning: "观众", breakdown: { root: "spect" }, explanation: "spect(看) + ator(人) = 观看的人" }
    ],
    quiz: { question: "respect 中 spect 的含义是？", options: ["听", "说", "看", "走"], answer: "看" }
  },
];