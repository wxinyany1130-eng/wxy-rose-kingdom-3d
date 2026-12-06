import type { AnyActorRole, ExpressionType } from '../types';

export interface StoryBeat {
  expression: ExpressionType;
  emoteIcon: string;
  text: string;
}

const CHARACTER_STORIES: Record<AnyActorRole, StoryBeat[]> = {
  queen: [
    {
      expression: 'happy',
      emoteIcon: '👑',
      text: '「第1章 · 王国晨愿」城堡正门已经彻底向花园与玫瑰谷小镇敞开啦，今天我想亲自巡游每一间套房和店铺！',
    },
    {
      expression: 'proud',
      emoteIcon: '🦁',
      text: '「第2章 · 金碧殿堂」皇室主套房里陈列着鎏金雄狮与双人宝座，那是黄尚泽王子亲手督造给王国的荣光见证。',
    },
    {
      expression: 'love',
      emoteIcon: '💖',
      text: '「第3章 · 永恒约誓」无论逛多久，有大家伴着花海与笑声，玫瑰王国就永远闪闪发光~',
    },
  ],
  shangze: [
    {
      expression: 'proud',
      emoteIcon: '🦁',
      text: '「第1章 · 雄狮守约」把皇室主套房铺满红金织锦，是希望能配得上我家霸气又温柔的 wxy 女王。',
    },
    {
      expression: 'shy',
      emoteIcon: '😳',
      text: '「第2章 · 地球仪秘密」办公桌上的鎏金地球仪其实标注着小镇甜品屋，每逢周末我都偷偷去买草莓塔！',
    },
    {
      expression: 'love',
      emoteIcon: '💖',
      text: '「第3章 · 并肩前行」套房里的双人宝座永远有一张为你留着，今天的每一分钟都只偏爱 wxy。',
    },
  ],
  dandan: [
    {
      expression: 'happy',
      emoteIcon: '🌸',
      text: '「第1章 · 花蛋奇缘」看我们西翼套房满满的樱花和彩蛋篮子！每只彩蛋上都画了潘文鑫王子的笑脸呢~',
    },
    {
      expression: 'shy',
      emoteIcon: '🐣',
      text: '「第2章 · 蛋蛋画架」窗边那座画架是我最喜欢的小角落，花瓣飘落在蛋壳上像童话明信片一样！',
    },
    {
      expression: 'love',
      emoteIcon: '💖',
      text: '「第3章 · 舞池星光」不管转多少圈华尔兹，只要拉着文鑫的手，永远都不会踩错节拍~',
    },
  ],
  wenxing: [
    {
      expression: 'happy',
      emoteIcon: '⚔',
      text: '「第1章 · 骑士护花」为蛋蛋把西翼套房打造成唯美花海，再放上一窝讨喜的小彩蛋，她果然一眼就爱上了。',
    },
    {
      expression: 'proud',
      emoteIcon: '🎹',
      text: '「第2章 · 琴键约定」刚从大厅大钢琴学了一首四手联弹，只差拉着蛋蛋公主上台合奏咯~',
    },
    {
      expression: 'love',
      emoteIcon: '💖',
      text: '「第3章 · 一生骑士」无论风吹花落，我永远是蛋蛋身边最稳固又懂浪漫的守护骑士。',
    },
  ],
  shanshan: [
    {
      expression: 'happy',
      emoteIcon: '😈',
      text: '「第1章 · 紫粉甜心」猜猜我们东翼套房里一共藏了几只紫粉库洛米公仔？床上、沙发、化妆镜全都有！',
    },
    {
      expression: 'shy',
      emoteIcon: '💜',
      text: '「第2章 · 金王子送的发箍」其实金王子偷偷在小镇服饰店定制了库洛米小恶魔耳饰，戴上超显灵！',
    },
    {
      expression: 'love',
      emoteIcon: '💖',
      text: '「第3章 · 星辰竖琴夜」今晚月亮升起来时，我们要在紫粉地毯上听着竖琴喝紫葡萄花茶~',
    },
  ],
  jin: [
    {
      expression: 'proud',
      emoteIcon: '🌟',
      text: '「第1章 · 心头偏好」虽然大家都叫我光芒闪耀的金王子，但只要珊珊喜欢紫粉库洛米，整间东翼就全换成她的颜色！',
    },
    {
      expression: 'happy',
      emoteIcon: '🎵',
      text: '「第2章 · 星辰琴谱」那架金色竖琴调成了温柔的晚安音律，每天哄完珊珊开心才去散步呢。',
    },
    {
      expression: 'love',
      emoteIcon: '💖',
      text: '「第3章 · 全世界偏爱」能把酷酷又软萌的小库洛米套房变成我们的家，是我最骄傲的成就~',
    },
  ],
  gardener: [
    {
      expression: 'happy',
      emoteIcon: '🌷',
      text: '「第1章 · 晨露玫瑰」我在这片花圃照料玫瑰三十年啦，多亏那场玫瑰魔法让城堡花卉一年四季都在盛放。',
    },
    {
      expression: 'surprised',
      emoteIcon: '✨',
      text: '「第2章 · 花蛋联动」听说蛋蛋公主房里要插鲜花篮，我天天清晨摘最水灵的戴安娜玫瑰送上去咧！',
    },
    {
      expression: 'happy',
      emoteIcon: '🌈',
      text: '「第3章 · 通往小镇」顺着花园东北角小路过石桥就能去玫瑰谷小镇，甜品屋阿布还常用我种的可食用玫瑰做点心呢！',
    },
  ],
  messenger: [
    {
      expression: 'happy',
      emoteIcon: '🕊',
      text: '「第1章 · 跨城邮差」我每天背着小邮包跑遍城堡与玫瑰谷小镇，大家彼此送来的小情书我都小心收好啦！',
    },
    {
      expression: 'surprised',
      emoteIcon: '💌',
      text: '「第2章 · 小镇大新闻」服饰店的莉莉刚进了一批超酷库洛米与花仙DIY布料，全王国的公主都心动啦！',
    },
    {
      expression: 'proud',
      emoteIcon: '🏅',
      text: '「第3章 · 王国通达」从花园一路走到镇长厅全无阻拦，下次再带你一起搜罗八朵发光金玫瑰！',
    },
  ],
  shopkeeper: [
    {
      expression: 'happy',
      emoteIcon: '🛍',
      text: '「第1章 · 魔法裁缝铺」欢迎光临魔法服饰商店！紫粉库洛米耳饰、皇室丝绒裙、星辰纱衣全都能点顶部「👗 换装」现做哦~',
    },
    {
      expression: 'shy',
      emoteIcon: '✨',
      text: '「第2章 · 秘密订单」上周金王子悄悄跑来下单了双人紫粉库洛米发饰，他挑丝带时的认真劲儿可甜啦！',
    },
    {
      expression: 'love',
      emoteIcon: '💃',
      text: '「第3章 · 闪耀秀场」不管王室还是小镇居民，穿上亲手 DIY 搭配的礼服与妆容，你就是全王国最闪亮的星！',
    },
  ],
  doctor: [
    {
      expression: 'happy',
      emoteIcon: '🩺',
      text: '「第1章 · 圣玫瑰医馆」你好呀，我是白羽医生！圣玫瑰医院专治不开心、低血糖和跳舞累了的小腿酸~',
    },
    {
      expression: 'surprised',
      emoteIcon: '🍓',
      text: '「第2章 · 甜度警示」萌娃小团子昨天又偷吃了甜品屋三块草莓泡芙，害我开了一剂“跳十下操才能再吃”的处方！',
    },
    {
      expression: 'proud',
      emoteIcon: '🌿',
      text: '「第3章 · 治愈草药」谢谢花匠爷爷送来的芳香玫瑰瓣，泡成安神花茶放在大厅给所有人润喉呢。',
    },
  ],
  teacher: [
    {
      expression: 'happy',
      emoteIcon: '🌻',
      text: '「第1章 · 晴天幼儿园」欢迎来到向日葵幼儿园！滑梯刚擦得亮晶晶的，小朋友们天天都在这儿排排唱童谣。',
    },
    {
      expression: 'love',
      emoteIcon: '🎨',
      text: '「第2章 · 手工彩蛋」前阵子我和蛋蛋公主一起举办了手绘彩蛋课，最可爱的三只现在还摆在她房里呢！',
    },
    {
      expression: 'happy',
      emoteIcon: '🌈',
      text: '「第3章 · 镇上春游」下周我想带小团子去城堡前的大理石舞池看华尔兹，大家肯定欢呼雀跃~',
    },
  ],
  kid: [
    {
      expression: 'happy',
      emoteIcon: '🎈',
      text: '「第1章 · 滑梯大王」哇哇！你看我的向日葵蓝小滑梯超好玩！你要不要也变小跟我滑两圈？',
    },
    {
      expression: 'surprised',
      emoteIcon: '🧁',
      text: '「第2章 · 马卡龙梦想」等我长大了我要跟阿布师傅学做十层高的草莓马卡龙，全分给女王姐姐吃！',
    },
    {
      expression: 'love',
      emoteIcon: '😆',
      text: '「第3章 · 王国好朋友」每天能看到国王王子公主还有白羽医生，我们玫瑰谷小镇是最快乐的地方！',
    },
  ],
  baker: [
    {
      expression: 'happy',
      emoteIcon: '🧁',
      text: '「第1章 · 刚出炉甜香」草莓甜品屋刚烤好玫瑰香草松饼和覆盆子马卡龙！香味是不是飘到喷泉边了？',
    },
    {
      expression: 'proud',
      emoteIcon: '🍰',
      text: '「第2章 · 独家配方」珊珊公主最爱吃紫薯芋泥库洛米小蛋糕，而 wxy 女王偏爱清甜白桃气泡舒芙蕾~',
    },
    {
      expression: 'love',
      emoteIcon: '💖',
      text: '「第3章 · 甜度守护」只要有人来逛玫瑰谷，永远都有热乎乎的小甜点等着治愈你！',
    },
  ],
  mayor: [
    {
      expression: 'proud',
      emoteIcon: '🎩',
      text: '「第1章 · 镇长欢迎词」老朽代表玫瑰谷小镇全体居民向尊贵的王室致敬！桥修通之后，小镇比以往热闹十倍！',
    },
    {
      expression: 'happy',
      emoteIcon: '🕰',
      text: '「第2章 · 百年钟楼」镇长厅的金色时钟每当整点响起，河上的白天鹅就会游成爱心队形祝福全镇呢。',
    },
    {
      expression: 'love',
      emoteIcon: '🌟',
      text: '「第3章 · 家园共荣」商店、医院、幼儿园与甜品屋各司其职，愿城堡与玫瑰谷永远温暖和谐！',
    },
  ],
};

export class StorySystem {
  private readonly progress = new Map<AnyActorRole, number>();
  private readonly completedChapters = new Set<string>();

  public advanceStory(role: AnyActorRole): {
    beat: StoryBeat;
    chapter: number;
    total: number;
    isNewChapter: boolean;
  } {
    const beats = CHARACTER_STORIES[role];
    const idx = this.progress.get(role) ?? 0;
    const beat = beats[idx % beats.length];
    const chapter = (idx % beats.length) + 1;
    const key = `${role}_${chapter}`;
    const isNewChapter = !this.completedChapters.has(key);
    this.completedChapters.add(key);
    this.progress.set(role, idx + 1);
    return { beat, chapter, total: beats.length, isNewChapter };
  }

  public getTotalStoriesRead(): number {
    return this.completedChapters.size;
  }
}
