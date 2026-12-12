// Local paraphrases of Genius Makers, chapter 7, PDF physical pages 101–111.
// Dialogue is adaptation, except the short opening quotation. Archives are
// explicitly narrated recollections, never conversations by guests present.
import {spoken} from './spoken-lines.js';
export function chapterStory({show,close,status,onPhone,onSuite,onEnd,watchFlashback}){
 const progress={phone:false,suite:false,party:false,complete:false,seen:[],choices:[]};let current=null,anchor=null;
 const nodes={
 phone:{who:'Mark · 来电',where:'2013 年 11 月下旬 · Brooklyn｜PDF 101',text:'Hello, this is Mark, from Facebook. 我将去 Lake Tahoe 参加 NIPS，想邀请你在会议开始前到 Harrah’s 套房聊聊。（后句为改编）',options:[['答应见面','travel','接受邀请，与原文一致'],['先问为什么找我','phoneQuestion']]},
 phoneQuestion:{who:'Mark · 改编对白',where:'Brooklyn 电话｜PDF 101–102',text:'你的图像识别研究和神经网络硬件经验很有价值。我们正在组建一个研究团队。',next:'phone'},
 travel:{who:'旅程说明',where:'Brooklyn → Nevada｜PDF 101',text:'Farabet 原本没有计划参加这届 NIPS，接完电话才匆忙安排机票和住宿。现实中这是一次跨越美国的旅行。本模型用三层建筑串联事件，是空间改编。',options:[['收起电话，前往三楼套房',()=>{progress.phone=true;onPhone();close();status('接下来：开门到走廊，在电梯内选三楼，再进入套房。')}]]},
 suite:{who:'Farabet · 观察',where:'Harrah’s 套房 · 会议前一天｜PDF 101–102',text:'门内站着没穿鞋、只穿袜子的 Zuckerberg。沙发上是自己的导师 Yann LeCun，另一位是技术负责人 Mike Schroepfer。原来 Facebook 已经聘请 LeCun 主持新实验室。',next:'pitch'},
 pitch:{who:'Mark · 改编对白',where:'套房招募｜PDF 102',text:'人工智能会成为 Facebook 下一步的重要方向。我们正在招募研究者，你不是今天唯一受邀来这里的人。',options:[['问 LeCun 为什么加入','lecunHint'],['询问团队条件','schrep']]},
 lecunHint:{who:'LeCun · 改编对白',where:'套房｜PDF 102、107–108',text:'开放研究以及保留纽约和 NYU 的联系，对我的决定很关键。稍后的回顾会说明这些条件是如何谈成的。',next:'schrep'},
 schrep:{who:'Schroepfer · 改编对白',where:'套房｜PDF 102、104',text:'我们希望建立长期研究能力，也需要优秀研究者吸引更多同行。你愿意加入，还是继续自己的创业项目？',options:[['继续 Madbits','madbits','继续创业，与 Farabet 的历史选择一致'],['选择加入 FAIR（架空）','alternate','偏离历史：本次体验选择加入 FAIR']]},
 madbits:{who:'历史结果',where:'Farabet 的决定及后续｜PDF 102',text:'Farabet 最终没有加入 FAIR。他和同伴继续经营 Madbits；约六个月后，尚未推出首个产品的公司被 Twitter 收购。',next:'toParty'},
 alternate:{who:'你的架空选择',where:'分支说明｜PDF 102',text:'你选择加入 FAIR。这会写入你的体验记录，但原文中 Farabet 继续经营 Madbits，后来公司被 Twitter 收购。以下共同历史不会被当作你的选择造成的结果。',next:'toParty'},
 toParty:{who:'当晚的邀请',where:'Harrah’s｜PDF 102',text:'当晚 Facebook 在酒店的双层宴会空间举行私人聚会。工程师、学者和研究者聚在主层与阳台。当前宴会厅模型尚未重建原文中的阳台。',options:[['结束会面，去一楼宴会厅',()=>{progress.suite=true;onSuite();close();status('接下来：回走廊坐电梯到一楼，出电梯后向右进入宴会厅，与 LeCun 交谈。')}]]},
 party:{who:'LeCun · 宴会宣布（改编）',where:'当晚 · 私人宴会｜PDF 102',text:'Facebook 将在曼哈顿建立 AI 实验室，离我的 NYU 办公室不远。这个团队叫 FAIR，也就是 Facebook Artificial Intelligence Research。',next:'toast'},
 toast:{who:'LeCun · 举杯（改编）',where:'私人宴会｜PDF 102',text:'纽约让这次合作成为可能。感谢 Mark 和 Schrep。Rob Fergus 已经加入，后续还会有更多研究者来到这里。',options:[['举杯祝贺，问团队怎样建立','origins'],['询问为什么研究者愿意加入','origins']]},
 origins:{who:'回顾入口 · 旁白',where:'以下离开当晚时间线｜PDF 103–111',text:'宴会宣布之前，Facebook 经历了收购碰壁、招募困难和研究文化的转变。以下是档案回顾：你仍可留在模型中阅读，但不是在听宴会来宾亲述所有事件。',next:'deepmind'},
 deepmind:{who:'档案 1 · DeepMind',where:'回顾：2013 年 · Facebook 总部｜PDF 103–105',text:'Peter Thiel 将 DeepMind 与 Facebook 联系起来。计算机视觉研究者 Lubomir Bourdev 向 Zuckerberg 强调其技术值得认真对待。Facebook 尝试收购，但双方在文化与伦理治理上存在分歧；Zuckerberg 不接受独立伦理委员会的合同条款，收购未成。',options:[['查看伦理分歧','ethics'],['继续看招募困境','ranzato']]},
 ethics:{who:'档案补充 · 治理',where:'回顾：DeepMind 谈判｜PDF 104–105',text:'DeepMind 的创始团队并非只看价格，也担心技术的近期和长期影响。Hassabis 认为双方缺乏契合，Facebook 的增长导向也令他犹豫。这里不能把谈判失败仅解释成报价问题。',next:'ranzato'},
 ranzato:{who:'档案 2 · 第一个突破',where:'回顾：2013 年夏 · Google 与 Facebook｜PDF 105–106',text:'Facebook 没有实验室，难以吸引研究者；没有研究者，又难以建实验室。Bourdev 借湾区视觉会议的机会邀请 Google Brain 的 Ranzato 演讲，并持续招募他。Ranzato 希望少做工程、多做创造性研究，LeCun 则提醒他确认 Facebook 是否真的允许研究。',next:'desk'},
 desk:{who:'档案 3 · 老板身边的座位',where:'回顾：Facebook 总部｜PDF 106–107',text:'与 Zuckerberg 会面后，Ranzato 接受了建立长期研究实验室的承诺，办公桌被安排在 CEO 旁边。这与 Facebook 快速开发产品的文化存在张力。Schroepfer 仍在寻找能吸引顶尖人才的实验室领导者。',next:'nips'},
 nips:{who:'档案 4 · 为什么去 NIPS',where:'回顾：2013 年 11 月｜PDF 107',text:'Ranzato 提到自己要参加 NIPS，Zuckerberg 才询问这是什么会议，并希望同行。为了避免突然到场造成骚动，Ranzato 建议安排正式演讲。与此同时，Zuckerberg 邀请来硅谷参加活动的 LeCun 到家里吃饭。',next:'dinner'},
 dinner:{who:'档案 5 · Palo Alto 晚餐',where:'回顾：Zuckerberg 家中｜PDF 107–108',text:'两人讨论识别人脸、语音和翻译，以及更长远的数字智能代理。LeCun 更关心研究是否开放。Zuckerberg 认为 Facebook 的价值在于用户网络，因此愿意分享软件、硬件设计和研究，让外界共同改进。',options:[['记录开放研究为何重要','openness'],['继续到 Aquarium 会谈','aquarium']]},
 openness:{who:'档案补充 · 开放研究',where:'回顾：研究理念｜PDF 108–109',text:'公开成果让同行能够复核、批评和继续推进研究，也更容易吸引优秀研究者。LeCun 与 Zuckerberg 在这一理念上取得共同点。开放不意味着公司间的竞争消失。',next:'aquarium'},
 aquarium:{who:'档案 6 · 两项条件',where:'回顾：次日 · Facebook 的 Aquarium 会议室｜PDF 108',text:'Zuckerberg 明确邀请 LeCun 建立 AI 实验室。LeCun 提出两项条件。请选择原文中的条件组合。',options:[['留在纽约，并保留 NYU 职位','agreement','正确记录 LeCun 的两项条件'],['搬去加州，并辞去教职','conditionsCorrection','条件记录需修正']]},
 conditionsCorrection:{who:'历史校正',where:'Aquarium｜PDF 108',text:'原文恰好相反：LeCun 不离开纽约，也不放弃 NYU 工作。Zuckerberg 当场答应。这里是在辨认历史条件，而非替 LeCun 改写决定。',next:'agreement'},
 agreement:{who:'档案 7 · 团队与公开宣布',where:'回顾结束，回到 NIPS｜PDF 108',text:'Facebook 随后聘请了另一位 NYU 教授 Rob Fergus。他与学生 Matt Zeiler 刚赢得新一届 ImageNet 比赛。私人宴会公布新实验室之后，Zuckerberg 又在会议主厅演讲，向外界公开消息。',next:'hinton'},
 hinton:{who:'档案 8 · 学术与工业之间',where:'背景与后续 · Toronto / New York｜PDF 109',text:'Hinton 加入 Google 时争取保留多伦多大学教职，为后来的学者提供了范例。LeCun 也同时服务 NYU 和 Facebook，每周约一天在大学、四天在公司。学界人员的持续联系帮助开放研究成为行业规范，Google 也更积极发表论文、开放软件。',next:'microsoft'},
 microsoft:{who:'档案 9 · 微软的困境',where:'后续回顾 · Microsoft Research｜PDF 109–111',text:'微软在深度学习语音方面很早就取得进展，Rick Rashid 展示过语音翻译。Zitnick 招募 Girshick，Meg Mitchell 也参与将图像理解与语言结合的研究。但团队受限于少量 GPU，以及将 Linux 社区工具移植到 Windows 的额外工作。',next:'talent'},
 talent:{who:'档案 10 · 人才流动',where:'后续 · 行业竞争｜PDF 110–111',text:'Girshick 和 Zitnick 后来去了 Facebook，Mitchell 去了 Google。Mitchell 还指出 AI 研究者性别构成过于单一的问题。共享工具加快研究，也让能提供资源和开放环境的公司更有吸引力。',next:'cost'},
 cost:{who:'档案 11 · 竞争的代价',where:'跨年份行业回顾｜PDF 111',text:'顶尖人才稀缺，收购、薪酬、奖金和股票一起抬高成本。知名研究者不仅贡献技术，也能吸引团队。原文引用 DeepMind 某年度约 700 人、2.6 亿美元员工成本说明规模；这不是 2013 年宴会当天的统计。',next:'baidu'},
 baidu:{who:'章节收尾 · 新的竞争者',where:'后续 · Silicon Valley / Beijing｜PDF 111',text:'Facebook 建立 FAIR、Google 收购 DeepMind 之后，吴恩达将为百度主持硅谷和北京的实验室。竞争从个别公司的招募，扩展为资源、开放生态与人才的全球争夺。',next:'ending'},
 ending:{who:'第七章 · 完成',where:'RIVALRY｜PDF 101–111',text:'你已经历来电、招募、宴会宣布，并回顾实验室建立、研究理念与人才竞争。你的选择记录见下方；架空选择不会被写成历史事实。',options:[['查看我的选择',()=>show('本次选择记录',progress.choices.join('；')||'尚无选择记录',[['回到结尾',()=>visit('ending')]])],['完成本章，继续自由探索',()=>{progress.complete=true;onEnd();close();status('第七章已完成。可以自由探索，或点击“剧情进度”回顾。')}]]}
 };
 function visit(id,a=anchor){current=id;anchor=a;const n=nodes[id];if(!progress.seen.includes(id))progress.seen.push(id);if(id==='origins')progress.party=true;
 const options=n.options?.map(([label,next,record])=>[label,()=>{if(record)progress.choices.push(record);typeof next==='function'?next():visit(next)}])||[['继续',()=>visit(n.next)]];
 if(id==='toast'&&watchFlashback){
   options.unshift(['问 LeCun：实验室是怎么建起来的？（观看短片）',()=>{
     close();
     watchFlashback(()=>visit('origins',a));
   }]);
 }
 show(n.who,`${n.where}\n\n${n.text}`,options,id==='suite'||id==='pitch'||id==='lecunHint'||id==='schrep'||id==='party'||id==='toast'?a:null,spoken[id]);
 }
 return {progress,nodes,startPhone:()=>visit('phone',null),startSuite:a=>{if(!progress.phone){status('请先在公寓接听电话并接受邀请。');return}visit('suite',a)},startParty:a=>visit('party',a),resume:()=>{if(current)visit(current);else status('从公寓电话开始。')},reply:q=>{const where=current&&nodes[current];return /伦理|DeepMind/.test(q)?'原文中收购未成的重要原因之一，是双方对独立伦理委员会条款存在分歧。':/纽约|NYU|条件/.test(q)?'LeCun 的条件是留在纽约、保留 NYU 职位，Zuckerberg 当场同意。':/微软|Windows|Linux/.test(q)?'原文强调 GPU 资源与 Windows 对 Linux 研究工具的兼容负担，这影响了研究效率和人才流动。':/开放|研究/.test(q)?'开放成果支持同行交流，也帮助吸引研究人才；这种共享和公司竞争同时存在。':`你提到“${q.slice(0,100)}”。当前内容是${where?.who||'第七章'}；本地回复只能依据章节事实回应。你可以继续选择剧情选项。`}};
}
