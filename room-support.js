// Room Support Event: tracking, ranking aur reward
(function(){
  var DAY=864e5, IST=19800000, ROOT='rankings/roomSupport';
  // level: visitors, room coins, owner reward, partner reward, partners
  var L=[[20,13.5e6,1.27e6,34e4,1],[50,27e6,2.27e6,41e4,2],[75,57e6,4.66e6,58e4,3],[100,87e6,6.97e6,87e4,3],
    [150,150e6,11.89e6,1.15e6,4],[200,225e6,17.64e6,1.76e6,4],[300,315e6,23.65e6,1.99e6,5],[350,447e6,35.04e6,2.52e6,5],
    [400,597e6,45.78e6,2.73e6,6],[450,915e6,69.3e6,4.11e6,6],[500,1.26e9,92.1e6,5.41e6,7],[600,1.65e9,119.96e6,7.14e6,7],
    [750,2.1e9,152.4e6,9.09e6,7],[1000,2.85e9,193.24e6,12.46e6,8],[1500,3.75e9,231.49e6,16.44e6,9],
    [2000,5.55e9,318.89e6,22.77e6,10],[3000,7.65e9,402.2e6,30.54e6,11],[3500,10.35e9,521.14e6,38.5e6,12]];

  function safe(k){return String(k||'').replace(/[.#$\[\]\/]/g,'_');}
  function myId(){return safe(userData&&userData.uid);}
  function signedIn(){return !!(db&&currentUser&&!currentUser.isGuest&&/^\d{6,7}$/.test(String(userData.uid||'')));}
  // saare din India time (UTC+5:30) ke hisaab se
  function today(){return Math.floor((skyServerNow()+IST)/DAY);}
  function monday(d){return d-((d+3)%7);}
  function dayKey(d){return new Date(d*DAY).toISOString().slice(0,10);}
  function range(from,to){var a=[];for(var d=from;d<=to;d++)a.push(d);return a;}
  // sirf 28 Dec 2026 wale hafte mein har level ke liye 5 visitors
  var EASY_WEEK=Date.parse('2026-12-28T00:00:00Z')/DAY;
  function need(i,w){return w===EASY_WEEK?5:L[i][0];}
  function level(v,c,w){var n=0;L.forEach(function(x,i){if(v>=need(i,w)&&c>=x[1])n=i+1;});return n;}
  window.skySupportEasy=function(){return monday(today())===EASY_WEEK?5:0;};
  function val(path){return db.ref(path).once('value').then(function(s){return s.val();});}

  // kai din ka data jodkar: {roomId:{coins,visitors,name,photo}}
  function totals(days){
    return Promise.all(days.map(function(d){return val(ROOT+'/'+dayKey(d));})).then(function(list){
      var out={};
      list.forEach(function(day){
        Object.keys(day||{}).forEach(function(id){
          var x=day[id]||{},r=out[id]||(out[id]={coins:0,seen:{},name:'SKY Room',photo:''});
          r.coins+=Number(x.coins)||0;
          Object.keys(x.v||{}).forEach(function(u){r.seen[u]=1;});
          if(x.name)r.name=String(x.name);
          if(x.photo)r.photo=String(x.photo);
        });
      });
      Object.keys(out).forEach(function(id){out[id].visitors=Object.keys(out[id].seen).length;});
      return out;
    });
  }
  function weekTotals(mon){return totals(range(mon,mon+6));}

  function todayRef(roomId){return db.ref(ROOT+'/'+dayKey(today())+'/'+safe(roomId));}
  function saveRoomCard(roomId){
    val('rooms/'+roomId+'/meta').then(function(m){
      if(!m)return;
      todayRef(roomId).update({name:String(m.name||'SKY Room').slice(0,30),photo:skySafeImgUrl(m.roomPhoto||m.ownerPhoto)||''});
    }).catch(function(){});
  }
  function addVisit(roomId){
    if(!signedIn()||!roomId)return;
    if(safe(roomId)===myId()){saveRoomCard(roomId);return;} // owner khud visitor nahi gina jata
    todayRef(roomId).child('v/'+myId()).set(true).then(function(){saveRoomCard(roomId);}).catch(function(){});
  }
  window.skySupportAddCoins=function(roomId,amt){
    if(!db||!roomId||!(amt>0))return;
    todayRef(roomId).child('coins').transaction(function(c){return (Number(c)||0)+amt;});
    saveRoomCard(roomId);
  };

  window.skySupportTimers=function(){
    var now=skyServerNow()+IST,mon=monday(today());
    var wed=(mon+2)*DAY; if(wed<=now)wed+=7*DAY;
    return {week:Math.max(0,Math.floor(((mon+7)*DAY-now)/1000)),reward:Math.max(0,Math.floor((wed-now)/1000))};
  };

  // Reward: Wednesday se, pichhle 3 hafte tak, har user ko ek hafte mein sirf ek (sabse bada)
  var busy=null;
  function claim(){
    if(busy)return busy;
    if(!signedIn())return Promise.resolve(0);
    var me=myId(),mon=monday(today()),total=0;
    var weeks=[1,2,3].map(function(k){return mon-7*k;}).filter(function(w){return today()>=w+9;});
    busy=weeks.reduce(function(chain,w){
      return chain.then(function(){
        var wk=dayKey(w),flag=db.ref(ROOT+'Claims/'+wk+'/'+me);
        return flag.once('value').then(function(f){
          if(f.exists())return;
          return Promise.all([weekTotals(w),val(ROOT+'Partners/'+wk)]).then(function(a){
            var t=a[0],p=a[1]||{},best=0;
            Object.keys(p).forEach(function(roomId){
              var r=t[roomId]; if(!r)return;
              var n=level(r.visitors,r.coins,w); if(!n)return;
              var ids=Object.keys(p[roomId]||{}).slice(0,L[n-1][4]);
              if(roomId===me&&ids.length)best=Math.max(best,L[n-1][2]);
              else if(ids.indexOf(me)>=0)best=Math.max(best,L[n-1][3]);
            });
            if(!best)return;
            return flag.transaction(function(c){return c===null?best:undefined;}).then(function(res){
              if(!res.committed)return;
              skyRoomAction({type:'addCoins',amount:best,category:'Reward',label:'Room Support Reward '+wk});
              if(window.skyNotifyReward)skyNotifyReward(best,'Room Support Reward '+wk);
              total+=best;
              showToast('🎉 Room Support reward: '+best.toLocaleString('en-IN')+' coins');
            });
          });
        });
      });
    },Promise.resolve()).then(function(){busy=null;return total;},function(e){busy=null;console.warn(e);return total;});
    return busy;
  }

  // ---- Ek baar: pichhle 7 din (27 Dec - 2 Jan 2027) ka data ----
  var PAST_END=Date.parse('2027-01-02T00:00:00Z')/DAY, PAST=range(PAST_END-6,PAST_END);
  var TRACK_START=1798837863000; // is ke baad visitors ID se gine jaate hain
  var PRICE={'New Year 2027':5000000,'SKY Rocket':100000,'Royal Throne':30000,'Wolf King':25000,'Mom Grace':5000,'Dancing Girl':1600,'Cannon Salute':2000,'Heart Balloon':500,'Rose':100,'Throne':10000,'White Castle':15000,'Castle':5000};
  function giftCoins(m){
    if(!m||!(m.type==='gift'||m.g))return 0;
    var x=/ sent (.+?) x(\d+) to /.exec(String(m.text||m.t||''));
    return x&&PRICE[x[1]]?PRICE[x[1]]*Number(x[2]):0;
  }
  // room chat ke gift records se har din ke coins (dobara chalne par double nahi hote)
  var filling=null;
  function backfill(){
    if(filling)return filling;
    var flag=ROOT+'Backfill/done';
    filling=val(flag).then(function(done){
      if(done)return;
      return val('rooms').then(function(rooms){
        var jobs=[];
        Object.keys(rooms||{}).forEach(function(id){
          var room=rooms[id]||{},sum={},seen={},meta=room.meta||{};
          Object.keys(room.messages||{}).forEach(function(k){
            var m=room.messages[k]||{},c=giftCoins(m),d=Math.floor((Number(m.time)+IST)/DAY);
            // visitor: jisne us din room chat mein kuch bheja (owner aur system nahi)
            var who=String(m.n||m.name||'');
            if(PAST.indexOf(d)>=0&&Number(m.time)<TRACK_START&&who&&who!==String(meta.ownerName||'')&&m.type!=='system'&&m.type!=='rocket')
              (seen[d]=seen[d]||{})['n_'+safe(who)]=true;
            if(!c)return;
            if(PAST.indexOf(d)>=0)sum[d]=(sum[d]||0)+c;
          });
          Object.keys(seen).forEach(function(d){
            jobs.push(db.ref(ROOT+'/'+dayKey(Number(d))+'/'+safe(id)+'/v').update(seen[d]));
          });
          Object.keys(sum).forEach(function(d){
            var ref=db.ref(ROOT+'/'+dayKey(Number(d))+'/'+safe(id));
            jobs.push(ref.child('coins').transaction(function(c){return Math.max(Number(c)||0,sum[d]);}));
            jobs.push(ref.update({name:String(meta.name||'SKY Room').slice(0,30),photo:skySafeImgUrl(meta.roomPhoto||meta.ownerPhoto)||''}));
          });
        });
        return Promise.all(jobs).then(function(){return db.ref(flag).set(true);});
      });
    }).catch(function(e){filling=null;console.warn(e);});
    return filling;
  }
  // pichhle data ka owner reward: sirf coins se level (purane visitors record nahi the)
  var paying=null;
  function claimPast(){
    if(paying)return paying;
    if(!signedIn())return Promise.resolve(0);
    var me=myId(),flag=db.ref(ROOT+'Claims/past/'+me);
    paying=backfill().then(function(){return flag.once('value');}).then(function(f){
      if(f.exists()){if(window.skyNotifyOldReward)skyNotifyOldReward(Number(f.val())||0,'Room Support (pichhla hafta)');return 0;}
      return totals(PAST).then(function(t){
        var n=t[me]?level(Infinity,t[me].coins):0;
        if(!n)return 0;
        var amt=L[n-1][2];
        return flag.transaction(function(c){return c===null?amt:undefined;}).then(function(res){
          if(!res.committed)return 0;
          skyRoomAction({type:'addCoins',amount:amt,category:'Reward',label:'Room Support Lv.'+n+' (pichhla hafta)'});
          if(window.skyNotifyReward)skyNotifyReward(amt,'Room Support Lv.'+n+' (pichhla hafta)');
          // is hafte ka reward dobara na mile
          db.ref(ROOT+'Claims/'+dayKey(monday(PAST_END))+'/'+me).set(amt);
          showToast('🎉 Room Support Lv.'+n+': '+amt.toLocaleString('en-IN')+' coins');
          return amt;
        });
      });
    }).then(function(a){paying=null;return a;},function(e){paying=null;console.warn(e);return 0;});
    return paying;
  }

  window.skySupportState=function(){
    if(!signedIn())return Promise.resolve({ok:false,message:'Reward ke liye Google se sign in karein.'});
    var me=myId(),mon=monday(today()),last=mon-7;
    return claimPast().then(function(){return claim();}).then(function(){
      return val(ROOT+'Claims/past/'+me);
    }).then(function(past){
      return Promise.all([weekTotals(mon),weekTotals(last),val(ROOT+'Partners/'+dayKey(last)+'/'+me)]).then(function(a){
        var now=a[0][me]||{visitors:0,coins:0},old=a[1][me]||{visitors:0,coins:0};
        var n=level(now.visitors,now.coins,mon),o=level(old.visitors,old.coins,last);
        return {ok:true,visitors:now.visitors,coins:now.coins,level:n,next:L[n]?{v:need(n,mon),c:L[n][1]}:null,
          lastLevel:o,maxPartners:o?L[o-1][4]:0,canFill:today()-mon<2,partners:Object.keys(a[2]||{}),past:Number(past)||0};
      });
    });
  };

  window.skySupportSavePartners=function(ids){
    var no=function(m){return Promise.resolve({ok:false,message:m});};
    var me=myId(),mon=monday(today()),last=mon-7;
    if(!signedIn())return no('Pehle sign in karein');
    if(today()-mon>=2)return no('Partner sirf Monday/Tuesday ko bhar sakte hain');
    ids=ids.filter(function(x,i){return ids.indexOf(x)===i&&x!==me;});
    if(!ids.length)return no('Partner ki SKY ID likhein');
    return weekTotals(last).then(function(t){
      var r=t[me],n=r?level(r.visitors,r.coins,last):0;
      if(!n)return {ok:false,message:'Last week koi level pura nahi hua'};
      if(ids.length>L[n-1][4])return {ok:false,message:'Max '+L[n-1][4]+' partner'};
      return Promise.all(ids.map(function(id){return val('uidIndex/'+id);})).then(function(found){
        var bad=ids.filter(function(id,i){return !/^\d{6,7}$/.test(id)||!found[i];});
        if(bad.length)return {ok:false,message:'Ye ID nahi mili: '+bad.join(', ')};
        var obj={};ids.forEach(function(id){obj[id]=true;});
        return db.ref(ROOT+'Partners/'+dayKey(last)+'/'+me).set(obj).then(function(){return {ok:true,message:'Partners save ho gaye'};});
      });
    });
  };

  window.skySupportRanking=function(period){
    if(!db)return Promise.reject(new Error('offline'));
    var d=today(),from=d;
    if(period==='weekly')from=monday(d);
    if(period==='monthly')from=d-new Date(d*DAY).getUTCDate()+1;
    return backfill().then(function(){return totals(range(from,d));}).then(function(t){
      var all=Object.keys(t).map(function(id){var r=t[id];return {id:id,name:r.name,photo:skySafeImgUrl(r.photo)||'',score:r.coins+r.visitors*1000};})
        .filter(function(r){return r.score>0;}).sort(function(a,b){return b.score-a.score;});
      var i=all.findIndex(function(r){return r.id===myId();});
      return {items:all.slice(0,50),myRank:i+1,myScore:i<0?0:all[i].score,myName:String(userData.name||'SKY User')};
    });
  };

  window.skyOpenRoomSupport=function(){
    window.skyCloseRoomSupport();
    var f=document.createElement('iframe');
    f.id='skySupportFrame'; f.title='Room Support'; f.src='room-support.html?v=3';
    f.style.cssText='position:fixed;inset:0;width:100%;height:100%;border:0;z-index:100004;background:#010b08';
    document.body.appendChild(f);
  };
  window.skyCloseRoomSupport=function(){var f=document.getElementById('skySupportFrame');if(f)f.remove();};

  // room mein aate hi visitor gino
  var open0=openRoom;
  openRoom=function(name,id,ownerUid){open0(name,id,ownerUid);setTimeout(function(){addVisit(String(id));},1500);};
  // app khulte hi bacha hua reward de do
  var tries=0,timer=setInterval(function(){
    if(signedIn()){clearInterval(timer);setTimeout(function(){claimPast().then(claim);},4000);}
    else if(++tries>30)clearInterval(timer);
  },2000);
})();
