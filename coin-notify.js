// Official Notification: jab bhi coins aayein, Messages mein message
(function(){
  var last=null,who='',readyAt=0;
  function uid(){return String((userData&&userData.uid)||'');}
  function ready(){return !!currentUser&&(currentUser.isGuest||(!!window._skyUserReady&&/^\d{6,7}$/.test(uid())));}
  function load(k,d){try{var v=JSON.parse(localStorage.getItem(k));return v===null?d:v;}catch(e){return d;}}
  function save(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}
  function listKey(){return 'sky_official_msgs_'+uid();}
  function row(){return document.getElementById('skyOfficialRow');}
  // ---- account mein hamesha ke liye save (Google/Facebook login) ----
  var cloudRef=null,cloudFor='';
  function merge(a,b){
    var by={};
    a.concat(b).forEach(function(m){
      if(!m||!m.time)return;
      var id=m.id||m.time,o=by[id];
      if(!o)by[id]={id:id,amount:Number(m.amount)||0,text:String(m.text||'Coins'),time:Number(m.time),read:!!m.read};
      else{o.amount=Math.max(o.amount,Number(m.amount)||0);o.time=Math.max(o.time,Number(m.time));o.read=o.read||!!m.read;}
    });
    return Object.keys(by).map(function(k){return by[k];}).sort(function(x,y){return y.time-x.time;}).slice(0,100);
  }
  function store(list){
    save(listKey(),list);badge();
    if(cloudRef&&cloudFor===uid())cloudRef.set(list).catch(function(e){console.warn(e);});
  }
  function connect(){
    if(cloudFor===uid())return;
    if(cloudRef)cloudRef.off();
    cloudRef=null;cloudFor='';
    if(!db||currentUser.isGuest||!currentUser.uid)return;
    cloudFor=uid();cloudRef=db.ref('userSocial/'+uid()+'/official');
    var first=true,key=listKey();
    cloudRef.on('value',function(s){
      var v=s.val(),remote=v?Object.keys(v).map(function(k){return v[k];}):[];
      var list=merge(load(key,[]),remote);
      save(key,list);badge();
      // is phone ke purane messages bhi account mein daal do
      if(first){first=false;if(list.length>remote.length)cloudRef.set(list).catch(function(e){console.warn(e);});}
    },function(e){console.warn(e);});
  }
  function badge(){
    var r=row();if(!r)return;
    var n=load(listKey(),[]).filter(function(m){return !m.read;}).length;
    r.querySelector('[data-unread]').textContent=n+' unread';
  }
  function reason(){
    var h=(userData.coinHistory||[])[0];
    return h&&Number(h.amount)>0?String(h.label||h.category||'Coins'):'Coins';
  }
  function add(amount,label){
    var list=load(listKey(),[]),now=Date.now(),text=label||reason(),top=list[0];
    // lagatar game jeetne par ek hi message mein jodo
    if(top&&!top.read&&top.text===text&&now-top.time<60000){top.amount+=amount;top.time=now;}
    else list.unshift({id:now,amount:amount,text:text,time:now,read:false});
    store(list.slice(0,100));
  }
  // Room Support reward: SKY CHAT Official ki taraf se har baar alag message
  window.skyNotifyReward=function(amount,label){
    if(!ready()||!(amount>0))return;
    add(amount,label);
    var key='sky_coins_seen_'+uid(),old=load(key,null);
    if(old!==null)save(key,Number(old)+amount);
    if(last!==null&&who===uid())last+=amount; // wahi coins dobara message na banayein
  };
  // notification shuru hone se pehle mila reward: ek hi baar message
  window.skyNotifyOldReward=function(amount,label){
    if(!ready()||!(amount>0))return;
    var list=load(listKey(),[]);
    if(list.some(function(m){return m.id==='past'||(m.amount===amount&&/^Room Support/.test(m.text));}))return;
    list.unshift({id:'past',amount:amount,text:label,time:Date.now(),read:false});
    store(list.slice(0,100));
  };
  function check(){
    if(!ready()){last=null;who='';if(cloudRef){cloudRef.off();cloudRef=null;cloudFor='';}return;}
    if(who!==uid()){who=uid();last=null;readyAt=Date.now()+5000;}
    if(Date.now()<readyAt)return; // account ka data load hone do
    connect();
    var coins=Number(userData.coins||0),key='sky_coins_seen_'+who;
    if(last===null){var old=load(key,null);last=old===null?coins:Number(old);badge();}
    if(coins>last)add(coins-last);
    if(coins!==last){last=coins;}
    save(key,coins);
  }
  window.skyCloseOfficial=function(){var b=document.getElementById('skyOfficialBox');if(b)b.remove();};
  window.skyOpenOfficial=function(){
    window.skyCloseOfficial();
    var list=load(listKey(),[]);
    var box=document.createElement('div');
    box.id='skyOfficialBox';
    box.style.cssText='position:fixed;inset:0;z-index:100004;background:#0b0716;color:#fff;display:flex;flex-direction:column;font-family:Inter,system-ui,sans-serif';
    box.innerHTML='<div style="display:flex;align-items:center;gap:12px;padding:16px;border-bottom:1px solid rgba(168,85,247,.3)">'
      +'<button type="button" aria-label="Back" style="background:none;border:0;color:#fff;font-size:28px;line-height:1">‹</button>'
      +'<b style="font-size:17px">Official Notification</b></div><div style="flex:1;overflow-y:auto;padding:14px"></div>';
    box.querySelector('button').onclick=window.skyCloseOfficial;
    var body=box.lastChild;
    if(!list.length)body.textContent='Abhi koi notification nahi hai.';
    list.forEach(function(m){
      var card=document.createElement('div');
      card.style.cssText='background:rgba(123,44,191,.18);border:1px solid rgba(168,85,247,.35);border-radius:16px;padding:12px 14px;margin-bottom:10px';
      var a=document.createElement('p'),b=document.createElement('p'),c=document.createElement('p');
      a.style.cssText='margin:0;font-weight:800;color:#fde047';
      var n=Number(m.amount).toLocaleString('en-IN'),event=/^Room Support/.test(m.text);
      a.textContent=event?'📢 SKY CHAT Official':'🪙 +'+n+' coins aapke wallet mein aaye';
      b.style.cssText='margin:4px 0 0;font-size:13px';
      b.textContent=event?'🎉 Badhai ho! Room Support Event ka reward +'+n+' coins aapke wallet mein bhej diya gaya hai. ('+m.text+') SKY CHAT ko support karne ke liye dhanyavaad.':m.text;
      c.style.cssText='margin:4px 0 0;font-size:11px;color:#94a3b8';
      c.textContent=new Date(m.time).toLocaleString('en-IN',{dateStyle:'medium',timeStyle:'short'});
      card.append(a,b,c);body.appendChild(card);
    });
    document.body.appendChild(box);
    list.forEach(function(m){m.read=true;});store(list);
  };
  setInterval(check,1000);
})();
