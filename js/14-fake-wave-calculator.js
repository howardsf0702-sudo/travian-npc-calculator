(function(){
  const $ = id => document.getElementById(id);
  const targetsEl = $("fakeWaveTargets");
  const wavesEl = $("fakeWavesPerTarget");
  const realTargetsEl = $("realWaveTargets");
  const realWavesEl = $("realWavesPerTarget");
  const realFollowClubEl = $("realFollowClubPerWave");
  const realFollowCatEl = $("realFollowCatPerWave");
  const clubEl = $("fakeWaveClubAvailable");
  const catEl = $("fakeWaveCatapultAvailable");
  const resultEl = $("fakeWaveResult");
  const calcBtn = $("fakeWaveCalc");
  const resetBtn = $("fakeWaveReset");
  if(!targetsEl || !wavesEl || !realTargetsEl || !realWavesEl || !realFollowClubEl || !realFollowCatEl || !clubEl || !catEl || !resultEl || !calcBtn || !resetBtn) return;

  const num = el => Math.max(0, Math.floor(Number(el.value) || 0));
  const fmt = n => Math.round(n).toLocaleString("zh-TW");

  function calculateAllocation(overrides={}){
    const readValue=(key,el)=>{
      const value=Object.prototype.hasOwnProperty.call(overrides,key)
        ? overrides[key]
        : num(el);
      return Math.max(0,Math.floor(Number(value)||0));
    };

    const fakeTargets=readValue('fakeTargets',targetsEl);
    const fakeWavesPerTarget=readValue('fakeWavesPerTarget',wavesEl);
    const realTargets=readValue('realTargets',realTargetsEl);
    const realWavesPerTarget=Math.max(1,readValue('realWavesPerTarget',realWavesEl));
    const followClubPerWave=readValue('followClubPerWave',realFollowClubEl);
    const followCatPerWave=readValue('followCatPerWave',realFollowCatEl);
    const availableClub=readValue('availableClub',clubEl);
    const availableCat=readValue('availableCat',catEl);
    const hasMainCatPerTarget=Object.prototype.hasOwnProperty.call(overrides,'mainCatPerTarget');
    const mainCatPerTarget=readValue('mainCatPerTarget',{value:0});

    // 原計算器規則 1：假波每波 19 棍棒兵 + 1 投石車。
    const totalFakeWaves=fakeTargets*fakeWavesPerTarget;
    const fakeClub=totalFakeWaves*19;
    const fakeCat=totalFakeWaves;

    // 原計算器規則 2：真波每個目標第 1 波為主力，其餘波次為固定跟波。
    const followWavesPerTarget=Math.max(0,realWavesPerTarget-1);
    const totalRealFollowWaves=realTargets*followWavesPerTarget;
    const followClub=totalRealFollowWaves*followClubPerWave;
    const followCat=totalRealFollowWaves*followCatPerWave;

    // 原計算器規則 3：先扣假波，再扣真波後續波。
    // 作戰指揮中心若有指定主力第一波投石車數量，則先預留「每個真波目標 × 每波指定數量」。
    const mainClub=availableClub-fakeClub-followClub;
    const mainCatRequired=hasMainCatPerTarget ? realTargets*mainCatPerTarget : 0;
    const mainCat=availableCat-fakeCat-followCat-mainCatRequired;
    const shortClub=Math.max(0,fakeClub+followClub-availableClub);
    const shortCat=Math.max(0,fakeCat+followCat+mainCatRequired-availableCat);
    const enough=mainClub>=0&&mainCat>=0;

    const maxFakeWaves=Math.min(Math.floor(availableClub/19),availableCat);
    const maxFollowWaves=Math.min(
      Math.floor(Math.max(0,availableClub-fakeClub)/20),
      Math.max(0,availableCat-fakeCat)
    );
    const avgMainClub=realTargets>0?mainClub/realTargets:0;
    const avgMainCat=hasMainCatPerTarget?mainCatPerTarget:(realTargets>0?mainCat/realTargets:0);

    return {
      fakeTargets,fakeWavesPerTarget,realTargets,realWavesPerTarget,
      followWavesPerTarget,followClubPerWave,followCatPerWave,
      availableClub,availableCat,totalFakeWaves,fakeClub,fakeCat,
      totalRealFollowWaves,followClub,followCat,mainClub,mainCat,
      mainCatPerTarget,mainCatRequired,
      shortClub,shortCat,enough,maxFakeWaves,maxFollowWaves,
      avgMainClub,avgMainCat
    };
  }

  // 攻擊倒數的「作戰兵力分配」會直接使用這個共用計算器，不另寫第二套公式。
  window.__travianCalculateWaveAllocation=calculateAllocation;

  function calculate(){
    const a=calculateAllocation();
    const {
      fakeTargets,fakeWavesPerTarget,realTargets,realWavesPerTarget,
      followWavesPerTarget,followClubPerWave,followCatPerWave,
      totalFakeWaves,fakeClub,fakeCat,totalRealFollowWaves,
      followClub,followCat,mainClub,mainCat,shortClub,shortCat,
      enough,avgMainClub,avgMainCat
    }=a;
    const fmt=n=>Math.round(n).toLocaleString("zh-TW");

    resultEl.innerHTML = `
      <div class="main-wave-highlight">
        <div class="main-wave-highlight-title">🔥 主力真波第一波</div>
        <div class="main-wave-highlight-sub">${fmt(realTargets)} 個目標 × 每目標 ${fmt(realWavesPerTarget)} 波</div>
        <div class="main-wave-big-grid">
          <div class="main-wave-big">
            <div class="k">🪵 棍棒兵</div>
            <div class="v ${mainClub >= 0 ? 'good' : 'bad'}">${mainClub >= 0 ? fmt(mainClub) : '不足 ' + fmt(-mainClub)}</div>
          </div>
          <div class="main-wave-big">
            <div class="k">🏰 投石車</div>
            <div class="v ${mainCat >= 0 ? 'good' : 'bad'}">${mainCat >= 0 ? fmt(mainCat) : '不足 ' + fmt(-mainCat)}</div>
          </div>
        </div>
        <div class="main-wave-avg">平均每個主力第一波：<strong>${fmt(avgMainClub)} 棍棒</strong> ＋ <strong>${fmt(avgMainCat)} 投石</strong></div>
        <div class="main-wave-status ${enough ? 'good' : 'bad'}">${enough ? '✅ 兵力足夠' : '❌ 兵力不足'}</div>
      </div>

      <div class="main-wave-follow-highlight">
        <div class="main-wave-follow-title">⚔️ 真波後續波派兵</div>
        <div class="main-wave-follow-sub">每個目標第 2～${fmt(realWavesPerTarget)} 波</div>
        <div class="main-wave-follow-grid">
          <div><span>🪵 每波棍棒</span><strong>${fmt(followClubPerWave)}</strong></div>
          <div><span>🏰 每波投石</span><strong>${fmt(followCatPerWave)}</strong></div>
        </div>
        <div class="main-wave-follow-total">共 ${fmt(followWavesPerTarget)} 波／每目標：${fmt(followClubPerWave * followWavesPerTarget)} 棍棒 ＋ ${fmt(followCatPerWave * followWavesPerTarget)} 投石</div>
      </div>

      <div class="fake-wave-section compact-result">
        <div class="fake-wave-section-title">🪄 假波扣除</div>
        <div class="fake-wave-row"><span>假波</span><span>${fmt(totalFakeWaves)} 波</span></div>
        <div class="fake-wave-row"><span>🪵 棍棒</span><span>${fmt(fakeClub)}</span></div>
        <div class="fake-wave-row"><span>🏰 投石</span><span>${fmt(fakeCat)}</span></div>
      </div>

      <div class="fake-wave-section compact-result">
        <div class="fake-wave-section-title">⚔️ 真波後續波扣除</div>
        <div class="fake-wave-row"><span>後續波</span><span>${fmt(totalRealFollowWaves)} 波</span></div>
        <div class="fake-wave-row"><span>🪵 棍棒</span><span>${fmt(followClub)}</span></div>
        <div class="fake-wave-row"><span>🏰 投石</span><span>${fmt(followCat)}</span></div>
      </div>

      ${shortClub || shortCat ? `<div class="fake-wave-note bad">⚠️ 兵力不足：棍棒短 ${fmt(shortClub)}、投石車短 ${fmt(shortCat)}</div>` : ''}
    `;
  }

  function reset(){
    targetsEl.value = "1";
    wavesEl.value = "8";
    realTargetsEl.value = "1";
    realWavesEl.value = "8";
    realFollowClubEl.value = "20";
    realFollowCatEl.value = "0";
    clubEl.value = "0";
    catEl.value = "0";
    resultEl.innerHTML = "";
  }

  calcBtn.addEventListener("click", calculate);
  resetBtn.addEventListener("click", reset);

  [targetsEl,wavesEl,realTargetsEl,realWavesEl,realFollowClubEl,realFollowCatEl,clubEl,catEl].forEach(el=>{
    el.addEventListener("input", ()=>{
      if(resultEl.innerHTML.trim()) calculate();
    });
  });
})();
