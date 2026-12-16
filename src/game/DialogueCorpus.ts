import type { PlayableRole, RoomId, TimeOfDay } from '../types';

export interface DialogueTurn {
  speaker: 'a' | 'b';
  text: string;
}

export type PairKey =
  | 'queen_shangze'
  | 'dandan_wenxing'
  | 'shanshan_jin'
  | 'sisters'
  | 'princes'
  | 'npc_royal'
  | 'town_life';

export const PAIR_EXCHANGES: Record<PairKey, DialogueTurn[][]> = {
  queen_shangze: [
    [
      { speaker: 'b', text: '今天路边飘过一朵超级可爱的云，本来想拍给 wxy 看呢。' },
      { speaker: 'a', text: '那怎么没拍到呀？是不是跑得太快了？' },
      { speaker: 'b', text: '因为云跑得太慢，没赶上你落在我心上的速度。' },
    ],
    [
      { speaker: 'a', text: '尚泽你看，红玫瑰的花语是不是“炽热如初”呀？' },
      { speaker: 'b', text: '城堡专属版花语是：女王太可爱了，再不抱抱花就要枯萎啦！' },
    ],
    [
      { speaker: 'b', text: '外面的天气预报说今晚可能要飘小雨，wxy 带伞了吗？' },
      { speaker: 'a', text: '没带伞呀，你带了吗？' },
      { speaker: 'b', text: '我也没带，但我带着奔向你的勇气和这件披风！' },
    ],
    [
      { speaker: 'a', text: '每天在玫瑰王国巡园，怎么都看不够这片花海。' },
      { speaker: 'b', text: '不用去寻什么星辰大海，你低头一笑，我眼里就是整个宇宙。' },
    ],
    [
      { speaker: 'b', text: 'wxy 最近是不是施了什么甜蜜魔法？' },
      { speaker: 'a', text: '哪有呀，明明今天都没放玫瑰祝福光环~' },
      { speaker: 'b', text: '那大概是你每天偷吃太多棉花糖，把整个套房都甜到了！' },
    ],
    [
      { speaker: 'a', text: '皇室主套房的那扇玫瑰彩窗，夕阳一照真是好看。' },
      { speaker: 'b', text: '再好看的彩窗，也只是衬托我家女王在月光下眨眼的小背景~' },
    ],
    [
      { speaker: 'b', text: '听说集齐一千片落叶就能跟神明许愿，我们要不要攒？' },
      { speaker: 'a', text: '才不用等一千片呢，你现在许的愿我都批准啦！' },
    ],
    [
      { speaker: 'b', text: '怎么办，我好像一进城堡就得了失忆症……' },
      { speaker: 'a', text: '啊？难道连玫瑰大厅的路都忘了？' },
      { speaker: 'b', text: '是一看到 wxy，脑子里就只剩“好喜欢你”四个字了！' },
    ],
    [
      { speaker: 'a', text: '大家今天在城堡大厅玩得真开心，要不要也下盘棋牌桌游？' },
      { speaker: 'b', text: '只要和你一队，我连翻牌运气都要变成满分！' },
    ],
    [
      { speaker: 'b', text: '玫瑰会随着季节睡着，但城堡里的偏爱永远在过期前续费一万年。' },
      { speaker: 'a', text: '那今晚的晚安糖果，也要双倍分给黄尚泽王子才行！' },
    ],
    [
      { speaker: 'a', text: '晚风踩着云朵散步，护城河里的白天鹅都成双成对的。' },
      { speaker: 'b', text: '而我踩着心跳，悄悄把今天所有的温柔都打包留给你。' },
    ],
    [
      { speaker: 'b', text: '如果城堡外偶尔起了风，我们的小屋里永远挂着彩虹晴天。' },
      { speaker: 'a', text: '有尚泽殿下在身边，每天都是草莓味的甜童话~' },
    ],
  ],

  dandan_wenxing: [
    [
      { speaker: 'a', text: '文鑫，我今天遇到了一件超级严重的大危机！' },
      { speaker: 'b', text: '是不是零食车又被城堡小信使借走了？' },
      { speaker: 'a', text: '才不是！我照镜子发现我的可爱又溢出来，粉色房间都要装不下啦！' },
    ],
    [
      { speaker: 'b', text: '蛋蛋小心脚下，华尔兹这一步要往右轻轻转半圈哦~' },
      { speaker: 'a', text: '嘻嘻，有潘文鑫王子扶着我，闭着眼睛也能转出花瓣雨！' },
    ],
    [
      { speaker: 'b', text: '兔子先生把胡萝卜都留给了小熊，而我把整片舞池的阳光都留给你。' },
      { speaker: 'a', text: '今天情话好甜呀，给文鑫殿下贴一朵小红花！' },
    ],
    [
      { speaker: 'a', text: '我们那个粉钻情侣房好软绵绵呀，沙发像草莓大福一样~' },
      { speaker: 'b', text: '特意挑了你最爱的樱花粉纱幔，跳完舞回去喝红茶吃马卡龙！' },
    ],
    [
      { speaker: 'b', text: '我觉得蛋蛋公主最近越来越过分了……' },
      { speaker: 'a', text: '哼，我又怎么啦？' },
      { speaker: 'b', text: '越长越像让人只想捧在手心里、怎么都化不掉的甜心棉花糖~' },
    ],
    [
      { speaker: 'a', text: '如果有一天城堡的钟声敲响十二下，我们会变成什么？' },
      { speaker: 'b', text: '我会把所有糖果塞进你口袋，这样你连做梦都是甜甜的粉红味道。' },
    ],
    [
      { speaker: 'b', text: '今天大厅的玫瑰钢琴音色真清亮，一会儿要不要去弹一曲？' },
      { speaker: 'a', text: '好呀好呀，你弹主旋律，我来跟着节拍跳小步舞！' },
    ],
    [
      { speaker: 'a', text: '你是从哪颗星星掉下来的呀？正好撞进我的玫瑰花园里~' },
      { speaker: 'b', text: '可能是专为护送蛋蛋公主跳舞，提前降落的那颗星吧。' },
    ],
    [
      { speaker: 'b', text: '日子慢一些，阳光暖一些，你在舞池中央笑着，这就是最美结局。' },
      { speaker: 'a', text: '呐，拉钩！以后每一支舞的第一圈都要跟我跳哦！' },
    ],
    [
      { speaker: 'a', text: '听说王室大猜谜有个“红色小熊”，猜猜为什么小熊会变红？' },
      { speaker: 'b', text: '因为它偷偷看见你裙摆转圈，吓得害羞脸红了吧哈哈哈！' },
    ],
    [
      { speaker: 'b', text: '蛋蛋跳累了就靠着我歇会儿，我当你的专属骑士兼人形抱枕。' },
      { speaker: 'a', text: '才不累呢，看着你和花海一点都不觉得累~' },
    ],
    [
      { speaker: 'a', text: '今天 wxy女王 夸我们华尔兹越跳越默契啦！' },
      { speaker: 'b', text: '那当然，毕竟我们的幸福度也是王国重点培养对象~' },
    ],
  ],

  shanshan_jin: [
    [
      { speaker: 'a', text: '金王子你看，我们星辰房里的竖琴在灯光下好梦幻呀！' },
      { speaker: 'b', text: '不如今晚月光亮起来时，我弹竖琴，专门唱一首写给珊珊的夜曲。' },
    ],
    [
      { speaker: 'b', text: '这件星辰薰衣草披风和珊珊今天的紫水晶发冠简直绝配。' },
      { speaker: 'a', text: '明明是金王子的金光更耀眼呢，连走廊的吊灯都被比下去了~' },
    ],
    [
      { speaker: 'a', text: '外面的世界偶尔会有小阵雨，幸好我们屋里有永不散场的星空。' },
      { speaker: 'b', text: '因为我的口袋里永远为珊珊留着两颗草莓软糖和全部好天气。' },
    ],
    [
      { speaker: 'b', text: '珊珊猜一个谜语：什么东西一见你笑，就会在城堡上空嘭地炸开？' },
      { speaker: 'a', text: '是烟花嘛？还是……我们此刻扑通扑通的好心情？' },
      { speaker: 'b', text: '答对了一百分！是“小烦恼逃跑，好天气立刻炸开”~' },
    ],
    [
      { speaker: 'a', text: '刚刚在棋牌桌玩玫瑰记忆翻牌，金王子记牌怎么那么快！' },
      { speaker: 'b', text: '其实秘诀只有一条——记住珊珊刚翻过的牌，顺便把你的笑容也记住。' },
    ],
    [
      { speaker: 'b', text: '听说大厅里藏着八朵会发光的水晶金玫瑰，要不要一起去寻宝？' },
      { speaker: 'a', text: '好呀！找到第一朵金玫瑰就送给最闪亮的金王子做胸针~' },
    ],
    [
      { speaker: 'a', text: '黄昏时分天空晕成蜜桃粉色，就像月亮偷喝了水果酒一样。' },
      { speaker: 'b', text: '像极了你每次突然被夸可爱时偷偷泛红的脸颊呢。' },
    ],
    [
      { speaker: 'b', text: '珊珊平时喜欢在花园散步还是在城堡大厅弹钢琴？' },
      { speaker: 'a', text: '只要有金王子陪着走，从东翼套房逛到护城河天鹅旁都喜欢。' },
    ],
    [
      { speaker: 'a', text: '今晚星象一定很清澈，等会儿我想再去看看花园里的祝福灯。' },
      { speaker: 'b', text: '交给我来引路，星辰套房的月亮毯永远替你留好最软的位置。' },
    ],
    [
      { speaker: 'b', text: '如果快乐能装进瓶子，今天整个大厅肯定满得都溢出来啦。' },
      { speaker: 'a', text: '嗯！谢谢金王子把平凡的一天酿成童话蜜糖~' },
    ],
    [
      { speaker: 'a', text: '刚看见花匠爷爷在修剪紫粉玫瑰，香气飘得二楼都闻得见。' },
      { speaker: 'b', text: '待会儿我们也摘几朵插进套房的茶桌水晶瓶里吧。' },
    ],
    [
      { speaker: 'b', text: '世事千变万化，对我而言，珊珊就是闭上眼也笃定出现的春天。' },
      { speaker: 'a', text: '金王子太犯规啦，星辰套房的温度都要升高三度了~' },
    ],
  ],

  sisters: [
    [
      { speaker: 'a', text: '姐妹们今天的礼服都太绝美了，在灯光下像宝石一样闪！' },
      { speaker: 'b', text: '那可不，我刚还去粉钻房挑了好久的珍珠发饰呢~' },
    ],
    [
      { speaker: 'a', text: '等会儿要不要在大厅钢琴旁一起开场姐妹茶话会？' },
      { speaker: 'b', text: '举双手赞成！顺便比比谁在记忆翻牌游戏里步数最少！' },
    ],
    [
      { speaker: 'a', text: '猜猜今天哪位王子讲的冷笑话最逗？' },
      { speaker: 'b', text: '哈哈，感觉三位殿下凑一桌都能开相声茶馆了！' },
    ],
    [
      { speaker: 'a', text: '你们情侣套房都布置得好好呀，每间颜色都像糖果盒子~' },
      { speaker: 'b', text: '随时欢迎串门！甜点和花茶都管够~' },
    ],
    [
      { speaker: 'a', text: '玫瑰园的花瓣雨配合大厅的钢琴声，简直像童话电影大片。' },
      { speaker: 'b', text: '赶紧拍张纪念照留下来，以后天天回来散步！' },
    ],
    [
      { speaker: 'a', text: '听说王国的幸福度还会随着大家一起玩小游戏继续往上涨呢！' },
      { speaker: 'b', text: '冲呀，先把金色玫瑰寻宝挑战拿下！' },
    ],
  ],

  princes: [
    [
      { speaker: 'a', text: '兄弟们，今天城堡里的花灯和钢琴舞曲气氛可太到位了。' },
      { speaker: 'b', text: '必须保持骑士风度，可不能在音游节拍里踩错拍子丢脸哈哈！' },
    ],
    [
      { speaker: 'a', text: '刚偷偷去逛了棋牌茶桌，上面的默契问答题目还真有点刁钻。' },
      { speaker: 'b', text: '放心，关于各自公主最爱的玫瑰颜色和套房细节，我们闭眼都能答对！' },
    ],
    [
      { speaker: 'a', text: '护城河边新开的粉玫瑰配大白鹅，景色比画报还耐看。' },
      { speaker: 'b', text: '难怪女王和公主们每次巡园都笑得那么开心。' },
    ],
    [
      { speaker: 'a', text: '等会儿聚在大厅，比一比谁找到的发光金玫瑰最多？' },
      { speaker: 'b', text: '比就比，谁赢了负责请全城堡喝玫瑰蜜桃茶！' },
    ],
    [
      { speaker: 'a', text: '走动累了记得回套房沙发喝杯热茶，听说茶桌天天换鲜花。' },
      { speaker: 'b', text: '那是，花园花匠爷爷每天清晨挑最饱满的送进来呢。' },
    ],
  ],

  npc_royal: [
    [
      { speaker: 'a', text: '早安！今天玫瑰长廊露水刚好，花开得格外精神呢。' },
      { speaker: 'b', text: '闻着就心情超好！大厅里大家也在讨论新开的玫瑰呢。' },
    ],
    [
      { speaker: 'a', text: '听说城堡里新添了三间情侣套房和大钢琴，热闹极了！' },
      { speaker: 'b', text: '是呀，每走过一间房都能听见轻轻的笑声与琴音~' },
    ],
    [
      { speaker: 'a', text: '护城河上的两只白天鹅刚刚还并肩游过正门石桥哩！' },
      { speaker: 'b', text: '连小天鹅都懂今天玫瑰王国的浪漫气氛~' },
    ],
    [
      { speaker: 'a', text: '如果需要找谁聊聊天，走近按互动键就能听大家的专属故事哦！' },
      { speaker: 'b', text: '真好，这个城堡怎么逛都不会无聊~' },
    ],
  ],

  town_life: [
    [
      { speaker: 'a', text: '今天新到了紫粉库洛米礼服布料和樱花蕾丝，快来看看呀~' },
      { speaker: 'b', text: '哇，我刚烤完草莓泡芙就闻到商店香氛飘过来啦！' },
    ],
    [
      { speaker: 'a', text: '幼儿园的小朋友们今天乖乖排队滑滑梯，一个都没擦伤哦~' },
      { speaker: 'b', text: '太棒啦，大家健健康康的就是圣玫瑰医院最好的消息！' },
    ],
    [
      { speaker: 'a', text: '老镇长爷爷！我今天能拿两颗草莓糖分给暖阳老师吗？' },
      { speaker: 'b', text: '哈哈当然可以，小团子记着分完去洗洗手就好哩！' },
    ],
    [
      { speaker: 'a', text: '城堡到小镇的石头桥真好走，随时都能过来买新衣吃蛋糕~' },
      { speaker: 'b', text: '欢迎王室的殿下和公主们每天都下来串门逛街！' },
    ],
  ],
};

export const SOLO_MUSINGS: Record<PlayableRole, string[]> = {
  queen: [
    '站在玫瑰王国中央，连风都带着淡淡的花香呢~',
    '大厅那架玫瑰大钢琴音色真好，一会儿去弹几节华尔兹吧！',
    '看看大家都在城堡和花园里幸福地散步，真是最温暖的日常。',
  ],
  shangze: [
    '黄尚泽王子在线守护玫瑰城堡：今日浪漫指数 100%~',
    '在玫瑰皇室主套房沏好了两杯花茶，等 wxy 回来一起尝尝。',
    '阳光洒在正门拱廊上的样子，好像镀了一层软金。',
  ],
  dandan: [
    '转个小圈圈，裙摆上的粉钻石也会跟着亮闪闪的！',
    '好想在粉钻房茶桌摆满草莓马卡龙呀~',
    '文鑫王子每次陪我散步都会特意放慢半步，好贴心。',
  ],
  wenxing: [
    '今日步数虽轻，幸福浓度倒是一点没少~',
    '随时准备好接住蛋蛋公主想跳的下一支玫瑰华尔兹！',
    '城堡大厅比花园更暖和，还隐约有壁炉火光劈啪响。',
  ],
  shanshan: [
    '星辰套房的紫水晶灯把梦也染成了甜甜的薰衣草色~',
    '今天想和金王子去挑战一下城堡记忆翻牌记录！',
    '听着远处轻轻的八音盒旋律，整颗心都被治愈了。',
  ],
  jin: [
    '星辰竖琴调好音了，随时可以给珊珊奏一曲晚风协奏曲。',
    '走过玫瑰拱门时，花瓣正好轻轻落在肩头，运气真好~',
    '愿城堡里的每一盏灯，都为最珍爱的人而亮。',
  ],
  gardener: [
    '这批粉白戴安娜玫瑰长势太旺啦，得再多浇半壶晨露~',
    '看着三位殿下与女王公主们成双散步，老花匠心里暖洋洋！',
    '每当玫瑰祝福法术亮起来，花蕾都会偷偷多绽放一分哩。',
  ],
  messenger: [
    '叮咚！来自远方小王国的祝福信件已全部送到城堡大厅啦~',
    '悄悄记下大家甜甜蜜蜜的对话，准备编成下一期王国早报！',
    '听说大理石棋牌桌新开了“甜蜜默契问答”，好想去围观！',
  ],
};

export const ROOM_REMARKS: Record<RoomId, string[]> = {
  garden: [
    '花园喷泉折射着太阳光，连水雾都是彩色的呢。',
    '沿着东北石桥路走下去，就能直接漫步到玫瑰谷活力小镇哦~',
  ],
  hall: [
    '抬头看！中央水晶吊灯把整条红毯照得像星河一样。',
    '三扇拱门全都打通啦！东边库洛米房、西边花蛋房、北边金碧皇室主卧随心走~',
  ],
  suite_queen: [
    '威武霸气的金碧皇室主套房，金狮守门、双王座高台与鎏金地球仪熠熠生辉！',
    '女王与黄尚泽最喜欢在这里并肩商议王国庆典大事~',
  ],
  suite_dandan: [
    '蛋蛋与潘文鑫的唯美花蛋房，花枝绕梁，桌上摆满可爱彩绘甜蛋~',
    '柔和花香伴着画架与粉纱甜梦榻，怎么看都像童话绘本一样治愈！',
  ],
  suite_shanshan: [
    '珊珊与金王子的紫粉库洛米套房，沙发床头与展柜上住着一排酷萌库洛米！',
    '暗夜紫粉结与星辰竖琴相映成趣，又酷又甜就是她们的专属风格~',
  ],
  town: [
    '玫瑰谷小镇热闹极了！服饰店、医院、幼儿园、甜品屋和镇长厅都有故事居民驻守~',
    '在小镇中心喷泉旁歇歇脚，随便找一位居民都能听完他们的三段专属小故事！',
  ],
  riviera: [
    '绯红日落海滨大道太有度假氛围啦！霓虹棕榈树下开敞篷超跑兜风超级拉风~',
    '走到观海栈桥尽头的音乐凉亭，还能开星光快艇在翡翠海湾自由冲浪哦！',
  ],
  highlands: [
    '风语圣崖的双子大风车转得好浪漫！站进上升风场展开玫瑰风之翼，一口气就能滑翔回城堡！',
    '古石柱遗迹俯瞰整个 720 米无界王国，黄昏光影美得像电影画卷~',
  ],
  sakura: [
    '穿过朱金鸟居大道就是樱雪星镜秘境，千年发光樱花神树下藏着紫晶秘宝呢！',
    '星镜圣泉倒映着漫天花瓣与极光，简直是全王国最梦幻的拍照打卡点~',
  ],
  frost_peak: [
    '登上 26 米高的凛冬雪晶冰宫峰顶啦！从南侧滑翔跳台纵身一跃就能俯瞰整座玫瑰王国！',
    '晶莹冰柱与极光交织，高处风雪清冽却一点都不冷，反而浪漫极了~',
  ],
  sunfield: [
    '黄金向日葵与薰衣草花海随风起伏，头顶还有彩色热气球缓缓飘过呢！',
    '沿着 1.1 公里环城观景公路飙车经过庄园，满眼都是金色阳光与紫色花浪~',
  ],
};

export const TOWN_SOLO_LINES = [
  '🛍 莉莉店长：「点击顶部的「👗 换装」，随时替任意角色DIY衣服、发型和妆容哦~」',
  '🏥 白羽医生：「保持心情甜甜的，每天散散步就是全王国最好的养生秘方！」',
  '🌻 暖阳老师：「向日葵幼儿园的大班小朋友们今天在学画鸡蛋和玫瑰花呢。」',
  '🎈 小团子：「嘻嘻，小滑梯和喷泉水雾一起闪闪发光，超像游乐园！」',
  '🧁 阿布师傅：「紫粉库洛米蛋糕配冰桃气泡茶，下午茶绝配刚出炉~」',
  '🎩 老镇长：「从城堡穿过花径石桥就是我们玫瑰谷，热热闹闹真好！」',
];

export function getTimeRemark(time: TimeOfDay): string {
  if (time === 'day') return '晴空下的白昼城堡清晰又明亮，正适合在园里寻宝散步！';
  if (time === 'night') return '星夜降临啦，魔法祝福灯与水晶吊灯一起点亮整个王国！';
  return '金色黄昏刚好最温柔，晚风把花香吹得漫山遍野都是~';
}

export function pickPairExchange(a: PlayableRole, b: PlayableRole): {
  key: PairKey;
  reversed: boolean;
  turns: DialogueTurn[];
} {
  if ((a === 'queen' && b === 'shangze') || (a === 'shangze' && b === 'queen')) {
    const list = PAIR_EXCHANGES.queen_shangze;
    return { key: 'queen_shangze', reversed: a === 'shangze', turns: list[Math.floor(Math.random() * list.length)] };
  }
  if ((a === 'dandan' && b === 'wenxing') || (a === 'wenxing' && b === 'dandan')) {
    const list = PAIR_EXCHANGES.dandan_wenxing;
    return { key: 'dandan_wenxing', reversed: a === 'wenxing', turns: list[Math.floor(Math.random() * list.length)] };
  }
  if ((a === 'shanshan' && b === 'jin') || (a === 'jin' && b === 'shanshan')) {
    const list = PAIR_EXCHANGES.shanshan_jin;
    return { key: 'shanshan_jin', reversed: a === 'jin', turns: list[Math.floor(Math.random() * list.length)] };
  }
  const ladies: PlayableRole[] = ['queen', 'dandan', 'shanshan'];
  const gents: PlayableRole[] = ['shangze', 'wenxing', 'jin'];
  if (ladies.includes(a) && ladies.includes(b)) {
    const list = PAIR_EXCHANGES.sisters;
    return { key: 'sisters', reversed: false, turns: list[Math.floor(Math.random() * list.length)] };
  }
  if (gents.includes(a) && gents.includes(b)) {
    const list = PAIR_EXCHANGES.princes;
    return { key: 'princes', reversed: false, turns: list[Math.floor(Math.random() * list.length)] };
  }
  const list = PAIR_EXCHANGES.npc_royal;
  return { key: 'npc_royal', reversed: false, turns: list[Math.floor(Math.random() * list.length)] };
}
