// Entirely fictional inputs for isolated Phase 1C visual validation.
export const identities = Object.freeze({
  player: '霧港測試者', alliance: '星苔試演團', home: '霧杉城', homeCoord: '(-74|38)',
  enemy: '灰巖旅人', enemyAlliance: '夜霧測試團',
  villages: [
    {name:'靜灰堡',x:-62,y:29,pop:1480},
    {name:'風燼台',x:51,y:-83,pop:936},
    {name:'松霧寨',x:108,y:44,pop:612}
  ]
});

export const oasisCases = [
  {name:'small',x:-91,y:47,beasts:[['老鼠',12],['蜘蛛',4],['蛇',2]]},
  {name:'mixed',x:33,y:116,beasts:[['蝙蝠',5],['野豬',4],['野狼',3]]},
  {name:'heavy',x:107,y:-42,beasts:[['灰熊',2],['鱷魚',1],['老虎',2],['大象',1]]}
];

export const training = {
  units:[{key:'club1',count:120},{key:'knight1',count:30}],
  stock:{w:19000,c:28000,i:20000,g:6000},
  expectedCost:{w:24900,c:24450,i:19200,g:7200},
  expectedShortfall:{w:5900,c:0,i:0,g:1200}
};

export const npc = {tribe:'germanic',units:{club1:100,spear:40},budget:{w:30000,c:26000,i:18000,g:22000},trainingCropDecoy:52000};

export const waveScenarios = {
  insufficient:{availableClub:600,availableCatapult:30,wavesPerTarget:4,mainCatPerTarget:10},
  sufficient:{availableClub:600,availableCatapult:50,wavesPerTarget:4,mainCatPerTarget:10}
};

export function oasisText(item){
  return `綠洲座標：(${item.x}|${item.y})\n`+item.beasts.map(([name,count])=>`${name} ${count}`).join('\n');
}

export function enemyPaste(population=1530){
  const v=identities.villages[0];
  return `# ${v.name} (${v.x}|${v.y})\n持有人: ${identities.enemy}\n人口: ${population}\n種族: 日耳曼人\n公會: ${identities.enemyAlliance}\n距離: 12 資源田`;
}

export function enemySeed(now=Date.now()){
  const v=identities.villages[0];
  return [{key:`${identities.enemy.toLowerCase()}||${v.name.toLowerCase()}`,player:identities.enemy,village:v.name,role:'敵村',coords:`(${v.x}|${v.y})`,tribe:'日耳曼人',alliance:identities.enemyAlliance,population:1530,distance:12,history:[{ts:now-8*86400000,pop:1290},{ts:now-4*86400000,pop:1370},{ts:now-86400000,pop:1480},{ts:now,pop:1530}]}];
}

export function profileText(population=421){
  const i=identities;
  return `${i.player}\n概要\n種族：日耳曼人\n公會：${i.alliance}\n村莊：3\n遊戲天數：84\n人口 2,160 ${population} 人口\n攻擊者 87 6,240 點數\n防禦者 143 3,150 點數\n英雄等級 14 3,200 經驗\n村莊名字\n${i.home}\n${population}\n${i.homeCoord}\n${i.villages[0].name}\n1,480\n(${i.villages[0].x}|${i.villages[0].y})\n${i.villages[1].name}\n936\n(${i.villages[1].x}|${i.villages[1].y})`;
}

const germanicHeader='棍棒兵\t矛兵\t斧頭兵\t侦察兵\t斧頭騎兵\t條頓騎士\t破城槌\t投石機\t首領\t拓荒者\t英雄';
const dateText=(date)=>`${String(date.getUTCFullYear()).slice(-2)}/${String(date.getUTCMonth()+1).padStart(2,'0')}/${String(date.getUTCDate()).padStart(2,'0')}, ${String(date.getUTCHours()).padStart(2,'0')}:${String(date.getUTCMinutes()).padStart(2,'0')}:${String(date.getUTCSeconds()).padStart(2,'0')}`;
const row=(club)=>`${club}\t0\t0\t0\t0\t0\t0\t0\t0\t0\t1`;

export function battleReport(date=new Date('2026-12-12T09:10:00Z'), index=1){
  const i=identities;
  return `搶奪 ${i.villages[0].name} (${i.villages[0].x}|${i.villages[0].y})\n${dateText(date)}\n\n攻擊者\n[${i.alliance}] ${i.player} 從村莊 ${i.home}\n日耳曼人\n${germanicHeader}\n${row(index===1?220:180)}\n\n防禦者\n[${i.enemyAlliance}] ${i.enemy} 從村莊 ${i.villages[0].name}\n日耳曼人\n${germanicHeader}\n${row(0)}\n\n統計\n戰鬥力量\n18,400\n2,150\n資源損失\n0\n0\n\n資訊\n倉庫受損\n\n收穫\n120\n80\n45\n30`;
}

// Separate fictional oasis report for the oasis database's beast-table parser.
export function oasisBattleReport(date=new Date('2026-12-12T09:10:00Z')){
  const i=identities;
  return `搶奪綠洲 (${i.villages[0].x}|${i.villages[0].y})\n${dateText(date)}\n\n攻擊者\n[${i.alliance}] ${i.player} 從村莊 ${i.home}\n日耳曼人\n${germanicHeader}\n${row(220)}\n\n防禦者\n自然界\n鼠 蜘蛛 毒蛇 蝙蝠 野豬 野狼 灰熊 鱷魚 老虎 大象\n12 4 2 0 0 0 0 0 0 0\n\n統計\n戰鬥力量\n18,400\n2,150\n\n收穫\n120\n80\n45\n30`;
}
