// Free recharge link: ?recharge=free  ->  har account ko ek baar 1 Trillion coins
(function(){
  var AMOUNT=1e12,KEY='sky_free_recharge_pending';
  try{if(/[?&]recharge=free(&|$)/.test(location.search))localStorage.setItem(KEY,'1');}catch(e){}
  function pending(){try{return localStorage.getItem(KEY)==='1';}catch(e){return false;}}
  function done(){
    try{localStorage.removeItem(KEY);}catch(e){}
    if(/[?&]recharge=free/.test(location.search))history.replaceState(history.state,'',location.pathname);
  }
  if(!pending())return;
  var busy=false,told=false;
  var timer=setInterval(function(){
    if(!currentUser)return;
    if(currentUser.isGuest){if(!told){told=true;showToast('Free recharge ke liye Google se sign in karein');}return;}
    var id=String(userData.uid||'');
    if(busy||!db||!window._skyUserReady||!/^\d{6,7}$/.test(id))return;
    busy=true;
    setTimeout(function(){ // account ka wallet load hone do
      db.ref('userSocial/'+id+'/freeRecharge1T').transaction(function(c){return c===null?Date.now():undefined;},function(err,ok){
        if(err){busy=false;return;} // dobara koshish
        clearInterval(timer);done();
        if(!ok){alert('Aap ye free recharge pehle hi le chuke hain.');return;}
        skyRoomAction({type:'addCoins',amount:AMOUNT,category:'Recharge',label:'Free Recharge 1 Trillion'});
        alert('🎉 Badhai ho! 1 Trillion free coins aapke wallet mein aa gaye.');
      },false);
    },6000);
  },1000);
})();
