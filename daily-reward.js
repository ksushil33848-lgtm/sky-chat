// Daily Reward: app kholne par ID wale user ko 7 din ka reward popup
(function(){
  var DAY=86400000,ITEM_DAYS=7;
  var REWARDS=[
    {coins:60000},
    {coins:80000},
    {coins:0,items:['frame']},
    {coins:90000},
    {coins:100000,items:['car']},
    {coins:120000,items:['background']},
    {coins:140000,items:['frame','plane']}
  ];
  var ITEM={frame:['🖼️','Frame'],car:['🏎️','Car'],background:['🌌','Background'],plane:['✈️','Plane']};
  var busy=false,shown=false;
  function byId(id){return document.getElementById(id);}
  function today(){return skyRoomDateParts().date;}
  function claimedToday(){return userData.dailyRewardDate===today();}
  // pichhle claim tak kitne din ho chuke (0-7)
  function doneDays(u){
    var n=Number(u.dailyRewardDay!==undefined?u.dailyRewardDay:u.checkinDay)||0;
    if(u.dailyRewardDate===today())return n?((n-1)%7)+1:0;
    return n%7;
  }
  function hasId(){return !!currentUser&&(currentUser.isGuest||!!window._skyUserReady)&&isPermanentNumericId(userData.uid);}
  function screenFree(){
    if(byId('skySplash')||activeRoomId)return false;
    var login=byId('loginScreen');
    if(login&&getComputedStyle(login).display!=='none')return false;
    var frames=document.querySelectorAll('iframe[id^="sky"]');
    for(var i=0;i<frames.length;i++)if(frames[i].getClientRects().length)return false;
    return true;
  }
  var css='#skyDaily{position:fixed;inset:0;z-index:100003;background:rgba(5,3,15,.82);display:flex;align-items:center;justify-content:center;padding:16px;font-family:Inter,system-ui,sans-serif}'
    +'#skyDaily .box{position:relative;width:100%;max-width:360px;max-height:94dvh;overflow-y:auto;border-radius:26px;border:1.5px solid rgba(168,85,247,.6);background:#120c2b;color:#fff;box-shadow:0 0 40px rgba(123,44,191,.55)}'
    +'#skyDaily .head{padding:20px 16px 16px;text-align:center;background:radial-gradient(circle at 15% 30%,#fff 1px,transparent 2px),radial-gradient(circle at 82% 22%,#fff 1px,transparent 2px),radial-gradient(circle at 92% 85%,#fff 1px,transparent 2px),linear-gradient(135deg,#7b2cbf,#3a86ff)}'
    +'#skyDaily .head b{display:block;font-size:22px;font-weight:900}#skyDaily .head span{font-size:12px;opacity:.9}'
    +'#skyDaily .x{position:absolute;top:10px;right:10px;width:30px;height:30px;border-radius:50%;border:0;background:rgba(0,0,0,.35);color:#fff;font-size:16px}'
    +'#skyDaily .grid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:14px}'
    +'#skyDaily .d{position:relative;border-radius:16px;padding:9px 4px;text-align:center;background:#1b1544;border:1.5px solid rgba(168,85,247,.25)}'
    +'#skyDaily .d.wide{grid-column:span 3}'
    +'#skyDaily .d small{display:block;font-size:11px;color:#a5b4fc;font-weight:700}'
    +'#skyDaily .d i{display:block;font-style:normal;font-size:25px;margin:4px 0}'
    +'#skyDaily .d strong{display:block;font-size:12px;color:#fde047}'
    +'#skyDaily .d em{display:block;font-style:normal;font-size:10px;color:#c4b5fd}'
    +'#skyDaily .d.done{opacity:.55}#skyDaily .d.done:after{content:"✓";position:absolute;top:4px;right:6px;width:18px;height:18px;line-height:18px;border-radius:50%;background:#22c55e;font-size:12px;font-weight:900}'
    +'#skyDaily .d.now{border-color:#fde047;background:linear-gradient(160deg,#4c1d95,#1d4ed8);box-shadow:0 0 16px rgba(253,224,71,.5)}'
    +'#skyDaily .claim{display:block;width:calc(100% - 28px);margin:0 14px 16px;padding:14px;border:0;border-radius:999px;font-size:16px;font-weight:900;color:#1b1030;background:linear-gradient(180deg,#fff59d,#facc15)}'
    +'#skyDaily .claim:disabled{background:#3b3460;color:#a5a0c8}';
  var style=document.createElement('style');style.textContent=css;document.head.appendChild(style);

  function close(){var b=byId('skyDaily');if(b)b.remove();}
  function render(){
    var box=byId('skyDaily');if(!box)return;
    var done=doneDays(userData),claimed=claimedToday();
    box.querySelector('.grid').innerHTML=REWARDS.map(function(r,i){
      var items=r.items||[];
      var cls='d'+(i===6?' wide':'')+(i<done?' done':'')+(!claimed&&i===done?' now':'');
      var icons=(r.coins?'🪙':'')+items.map(function(k){return ITEM[k][0];}).join('');
      return '<div class="'+cls+'"><small>Day '+(i+1)+'</small><i>'+icons+'</i>'
        +(r.coins?'<strong>'+r.coins.toLocaleString('en-IN')+'</strong>':'')
        +(items.length?'<em>'+items.map(function(k){return ITEM[k][1];}).join(' + ')+'</em>':'')+'</div>';
    }).join('');
    var btn=box.querySelector('.claim');
    btn.disabled=claimed||busy;
    btn.textContent=claimed?'Aaj ka reward mil gaya ✓':busy?'Ruko...':'Sign in';
  }
  function open(){
    close();
    var box=document.createElement('div');box.id='skyDaily';
    box.innerHTML='<div class="box"><div class="head"><b>🎁 Daily Reward</b><span>7 din Sign in karo, surprise pao</span></div>'
      +'<button type="button" class="x" aria-label="Close">✕</button><div class="grid"></div><button type="button" class="claim"></button></div>';
    box.querySelector('.x').onclick=close;
    box.querySelector('.claim').onclick=claim;
    document.body.appendChild(box);
    render();
  }
  // reward ko user data mein jodo; aaj le chuka ho to false
  function apply(u){
    var td=today();
    if(u.dailyRewardDate===td)return false;
    var i=doneDays(u),r=REWARDS[i],now=Date.now(),dt=skyRoomDateParts();
    u.dailyRewardDate=td;u.dailyRewardDay=i+1;
    if(r.coins){
      u.coins=(Number(u.coins)||0)+r.coins;
      u.coinHistory=[{amount:r.coins,category:'Reward',label:'Daily Reward Day '+(i+1),date:dt.date,time:dt.time}].concat(u.coinHistory||[]).slice(0,200);
    }
    if(r.items)u.rewardItems=(u.rewardItems||[]).concat(r.items.map(function(k){return {type:k,day:i+1,at:now,expiresAt:now+ITEM_DAYS*DAY};})).slice(-50);
    return true;
  }
  function success(){
    busy=false;updateUI();if(typeof skyMeRefresh==='function')skyMeRefresh();render();
    var r=REWARDS[doneDays(userData)-1];if(!r)return;
    var got=(r.coins?[r.coins.toLocaleString('en-IN')+' coins']:[]).concat((r.items||[]).map(function(k){return ITEM[k][1];}));
    alert('🎉 Badhai ho! Aapko mila: '+got.join(' + '));
  }
  function claim(){
    if(busy||!hasId()||claimedToday())return;
    if(currentUser.isGuest){if(apply(userData)){saveUserData();success();}return;}
    if(!db){alert('Internet check karke dobara try karein.');return;}
    busy=true;render();
    var authId=currentUser.uid;
    // transaction: do phone se bhi ek din mein ek hi baar milega
    db.ref('users/'+authId).transaction(function(u){
      if(u===null)return u;
      return apply(u)?u:undefined;
    },function(err,ok,snap){
      busy=false;
      if(!currentUser||currentUser.uid!==authId)return;
      if(err){render();alert('Reward nahi mila, dobara try karein.');return;}
      var v=snap&&snap.val();
      if(v)userData=v;
      if(ok&&v)success();else render();
    },false);
  }

  window.openCheckin=open; // purane Weekly Check-in ki jagah
  // app khulte hi: ID ready aur screen khali hone par ek baar dikhao
  setInterval(function(){
    if(!currentUser){shown=false;close();return;} // logout
    if(shown||!hasId()||!screenFree())return;
    shown=true;
    if(!claimedToday())open();
  },700);
})();
