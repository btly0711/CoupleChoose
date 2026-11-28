/* ============================================================
   问卷内容
   ------------------------------------------------------------
   想改题目、文案或点数，只需要改这个文件。
   cost > 0  → 返还点数（加分）
   cost < 0  → 消耗点数（扣分）
   cost = 0  → 不增不减
   ============================================================ */

window.SURVEY_DATA = {
  budget: 5,

  baseGroups: [
    {
      key: 'family',
      index: '01',
      label: '家境',
      tagline: '经济出身',
      options: [
        { key: 'debt',        name: '负债', cost:  5, desc: '负债 300 万，生活费 0。' },
        { key: 'subsistence', name: '温饱', cost:  2, desc: '家里在五线县城有房，生活费 800 / 月。' },
        { key: 'welloff',     name: '小康', cost:  0, desc: '生活费 1500 / 月。' },
        { key: 'middle',      name: '中产', cost: -3, desc: '生活费 3000 / 月。' },
        { key: 'rich',        name: '富裕', cost: -6, desc: '生活费 10000 / 月。' }
      ]
    },
    {
      key: 'fitness',
      index: '02',
      label: '体质',
      tagline: '身体底子',
      options: [
        { key: 'sickly',  name: '病弱',   cost:  5, desc: '大学体测 0 分。' },
        { key: 'weak',    name: '较差',   cost:  2, desc: '大学体测 50 分。' },
        { key: 'average', name: '中位',   cost:  0, desc: '大学体测 70 分。' },
        { key: 'strong',  name: '健壮',   cost: -3, desc: '大学体测 90 分。' },
        { key: 'athlete', name: '运动员', cost: -6, desc: '一级运动员水平。' }
      ]
    },
    {
      key: 'looks',
      index: '03',
      label: '相貌',
      tagline: '外貌条件',
      options: [
        { key: 'deformed', name: '畸形',     cost:  5, desc: '相貌后 2%（第 98 百分位）。' },
        { key: 'plain',    name: '略丑',     cost:  2, desc: '相貌后 15%（第 85 百分位）。' },
        { key: 'normal',   name: '中位',     cost:  0, desc: '相貌中间 50%（第 50 百分位）。' },
        { key: 'cute',     name: '小帅/小美', cost: -3, desc: '相貌前 15%（第 15 百分位）。' },
        { key: 'star',     name: '班花/班草', cost: -6, desc: '相貌前 2%（第 2 百分位）。' }
      ]
    },
    {
      key: 'intellect',
      index: '04',
      label: '智力',
      tagline: '学历镜像',
      options: [
        { key: 'below',    name: '低于平均', cost:  5, desc: '学历：辍学。' },
        { key: 'mean',     name: '平均',     cost:  2, desc: '学历：大专。' },
        { key: 'good',     name: '较好',     cost:  0, desc: '学历：一本。' },
        { key: 'top',      name: '学霸',     cost: -3, desc: '学历：985。' },
        { key: 'genius',   name: '天才',     cost: -6, desc: '学历：top2。' }
      ]
    },
    {
      key: 'character',
      index: '05',
      label: '性格',
      tagline: '相处底色',
      options: [
        { key: 'abusive',   name: '家暴者',   cost:  5, desc: '以暴力收场的关系，第一次可能不是最后一次。' },
        { key: 'unstable',  name: '情绪不稳', cost:  2, desc: '阴晴不定，需要你随时接住。' },
        { key: 'ordinary',  name: '普通',     cost:  0, desc: '没有惊喜，也没有惊吓。' },
        { key: 'warm',      name: '温暖',     cost: -3, desc: '会在你低落的时候，把灯留着。' },
        { key: 'angel',     name: '天使',     cost: -6, desc: '近乎无条件地善良、耐心与包容。' }
      ]
    }
  ],

  traits: [
    {
      key: 'bipolar',
      name: '躁郁症',
      cost: 6,
      desc: '你会愿意接纳定时炸弹一样的 ta 吗？',
      note: '性格取躁 / 郁均值'
    },
    {
      key: 'yandere',
      name: '病娇',
      cost: 4,
      desc: '只许……看着我一人哦。否则的话……'
    },
    {
      key: 'chef',
      name: '大厨',
      cost: -5,
      desc: 'ta 做的饭永远能让你有家的感觉！'
    },
    {
      key: 'memory',
      name: '记忆超群',
      cost: -2,
      desc: 'ta 会记住你做过的所有事。很难说是好是坏。'
    },
    {
      key: 'busy',
      name: '大忙人',
      cost: 3,
      desc: '你很重要……但没有我手上这五个 ddl 重要。'
    },
    {
      key: 'geek',
      name: '极客',
      cost: -6,
      desc: '并不只是修好电脑。ta 有能力帮你搞好一切软件问题——除了那些 NP 完全的。'
    },
    {
      key: 'disabled',
      name: '残疾',
      cost: 8,
      desc: 'ta 在童年的事故中失去了双腿。',
      note: '体质按上半身体质计算'
    },
    {
      key: 'gamer',
      name: '游戏高手',
      cost: -3,
      desc: 'ta 精通你喜欢玩的所有游戏。如果不会让你自信心被打击的话，试着让 ta 带你？'
    },
    {
      key: 'avoidant',
      name: '回避型依恋',
      cost: 3,
      desc: 'ta 其实很在乎你。但相当拧巴：担心太接近你会被你发现真实的自己进而被讨厌……'
    },
    {
      key: 'secure',
      name: '安全型依恋',
      cost: -6,
      desc: 'ta 爱你。而且不在乎你和其他人的接触。在你被确认出轨之前都永远相信着你。'
    },
    {
      key: 'gpa',
      name: 'GPA4.0',
      cost: -4,
      desc: '真的有人以这个为择偶标准吗。你赢了。'
    },
    {
      key: 'groupchat',
      name: '水群狂魔',
      cost: 3,
      desc: '你在的群 ta 正常水，你不在的群 ta 狠狠水。一天得水 3 个小时。当然，你要求的话还是会暂时不水的。'
    },
    {
      key: 'finance',
      name: '财务管家',
      cost: -4,
      desc: 'ta 有能力把现金流安排得井井有条，在维持生活质量的同时找到海量平替。'
    },
    {
      key: 'meme',
      name: '抽象小鬼',
      cost: 2,
      desc: 'ta 最喜欢的角色是奶蛙，每天玩咕咕嘎嘎 67 和耄耋的梗。即使约会也有时会脱口而出一句。'
    },
    {
      key: 'therapist',
      name: '心理咨询师',
      cost: -6,
      desc: 'ta 能帮你解决一切心理困惑。有了 ta，连面对生活的勇气都提升了。'
    },
    {
      key: 'obedient',
      name: '乖巧',
      cost: 1,
      desc: 'ta 没什么主体性。你说什么 ta 就信什么。但这种性格在外面容易被骗的！'
    },
    {
      key: 'fx',
      name: 'FX战士',
      cost: 8,
      desc: '嗜赌成性的 ta 一旦手上有个几百块就会上满杠杆去玩金融衍生品。祝你好运。'
    },
    {
      key: 'anorexia',
      name: '厌食症',
      cost: 4,
      desc: '你原以为 ta 的减肥成功是源于规律的生活习惯。大错特错。ta 只是每两天吃一顿饭。',
      note: '体质将视为病弱'
    },
    {
      key: 'maimai',
      name: '舞萌痴',
      cost: -2,
      desc: 'ta 每周必须至少去机厅打三把舞萌，每一次起码三小时，回来一身汗味。',
      note: '体质将在半年内慢慢 +1 阶'
    },
    {
      key: 'streamer',
      name: '大主播',
      cost: -3,
      desc: '还没毕业，ta 就已经通过直播支撑起了自己的生活。但过度接触互联网，并非没有代价……'
    },
    {
      key: 'neet',
      name: '平成废宅',
      cost: -2,
      desc: '非必要不想出门。但不也挺好吗——ta 的二次元周边还挺多的。'
    },
    {
      key: 'coser',
      name: 'coser',
      cost: -5,
      desc: 'ta 活跃于各大漫展，并且常常出你喜欢的角色。',
      note: '化妆只能给相貌 +1 阶'
    },
    {
      key: 'longdistance',
      name: '异地恋',
      cost: 4,
      desc: '至少大学这几年，你和 ta 的接触机会非常有限……'
    },
    {
      key: 'gossip',
      name: '小道消息',
      cost: -3,
      desc: '在你身边发生的事，ta 的信息总快你一步。这无法让你炒股发财，但可以增加掌控感。'
    },
    {
      key: 'gender',
      name: '性别错乱',
      cost: 10,
      desc: 'ta 的性别和你的性取向不一致。',
      note: '双性恋者不允许选择这一项'
    }
  ]
};
