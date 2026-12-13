const OASIS_UNIT_ART={
  club1:"./assets/images/oasis-unit-art-and-card-background.webp",
  knight1:"./assets/images/oasis-unit-art-and-card-background.webp"
};
function oasisPlanArt(p,large=false){
  const keys=p?.mixed?["club1","knight1"]:[p?.u?.k];
  const images=keys.filter(k=>OASIS_UNIT_ART[k]).map(k=>`<img src="${OASIS_UNIT_ART[k]}" alt="${k==="club1"?"棍棒兵":"條頓騎士"}">`).join("");
  return images?`<div class="${large?"oasis-rec-unit-art":"oasis-plan-unit-art"} ${p?.mixed?"mixed":""}">${images}</div>`:"";
}
function oasisPlanNet(p){
  const value=Number(p?.e?.expectedRewardTotal||0)-Number(p?.e?.deathCost||0);
  const sign=value>0?"+":value<0?"−":"";
  return {value,display:sign+Math.abs(Math.round(value)).toLocaleString("zh-TW")};
}
