var tg=window.Telegram&&window.Telegram.WebApp;
    if(tg){tg.ready();tg.expand();try{tg.setHeaderColor('#1a1d27')}catch(e){}try{tg.setBackgroundColor('#0f1117')}catch(e){}}
    var tgUser=tg&&tg.initDataUnsafe&&tg.initDataUnsafe.user;
    var tgId=tgUser?tgUser.id:'';
    var tgName=tgUser?(tgUser.first_name||''):'';
    var tgPhoto=tgUser&&tgUser.photo_url?tgUser.photo_url:'';
    var API='/api/v1/bot';
    var GL_API='/api/v1/germany-live';
    var DOMAIN=location.origin;

    // SEC-14: Safe HTML escaping to prevent DOM XSS
    function esc(s) {
      if (s == null) return '';
      return String(s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#x27;')
        .replace(/\//g, '&#x2F;');
    }
    function escAttr(s) {
      if (s == null) return '';
      return String(s)
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#x27;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    }

    /* Country flag images map */
    var FLAGS={
      SK:'https://flagcdn.com/w40/sk.png',
      BG:'https://flagcdn.com/w40/bg.png',
      RO:'https://flagcdn.com/w40/ro.png',
      DE:'https://flagcdn.com/w40/de.png',
      PL:'https://flagcdn.com/w40/pl.png',
      CZ:'https://flagcdn.com/w40/cz.png',
      HU:'https://flagcdn.com/w40/hu.png',
      LT:'https://flagcdn.com/w40/lt.png',
      LV:'https://flagcdn.com/w40/lv.png',
      EE:'https://flagcdn.com/w40/ee.png',
      HR:'https://flagcdn.com/w40/hr.png',
      SI:'https://flagcdn.com/w40/si.png',
      FI:'https://flagcdn.com/w40/fi.png',
      SE:'https://flagcdn.com/w40/se.png',
      NO:'https://flagcdn.com/w40/no.png',
      DK:'https://flagcdn.com/w40/dk.png',
      AT:'https://flagcdn.com/w40/at.png',
      CH:'https://flagcdn.com/w40/ch.png',
      IT:'https://flagcdn.com/w40/it.png',
      ES:'https://flagcdn.com/w40/es.png',
      FR:'https://flagcdn.com/w40/fr.png',
      GB:'https://flagcdn.com/w40/gb.png',
      US:'https://flagcdn.com/w40/us.png',
      KR:'https://flagcdn.com/w40/kr.png',
      JP:'https://flagcdn.com/w40/jp.png',
      UZ:'https://flagcdn.com/w40/uz.png',
      RU:'https://flagcdn.com/w40/ru.png',
      TR:'https://flagcdn.com/w40/tr.png',
      AE:'https://flagcdn.com/w40/ae.png',
      SA:'https://flagcdn.com/w40/sa.png'
    };

    function flImg(code){
      if(!code||code.length<2)return '<img class="flag-icon" src="https://flagcdn.com/w40/xx.png" alt="">';
      var c=code.toUpperCase().slice(0,2);
      var url=FLAGS[c]||('https://flagcdn.com/w40/'+c.toLowerCase()+'.png');
      return '<img class="flag-icon" src="'+url+'" alt="'+c+'">';
    }

    var navBtns=document.querySelectorAll('.nav-item');
    var pgs=document.querySelectorAll('.page');
    var cur='dash',ld={};

    navBtns.forEach(function(b){b.addEventListener('click',function(){
      var p=b.dataset.page;if(p===cur)return;
      navBtns.forEach(function(n){n.classList.remove('active')});
      pgs.forEach(function(pg){pg.classList.remove('active')});
      b.classList.add('active');
      document.getElementById('pg-'+p).classList.add('active');
      cur=p;
      if(!ld[p]){lp(p);ld[p]=true}
      try{tg.HapticFeedback.impactOccurred('light')}catch(e){}
    })});

    document.addEventListener('click',function(event){
      var target=event.target.closest?event.target.closest('[data-retry]'):null;
      if(!target)return;
      var retry=target.getAttribute('data-retry');
      if(retry==='dash')loadDash();
      else if(retry==='vac')loadVac();
      else if(retry==='apps'){ld.app=false;loadApps()}
    });
    document.addEventListener('error',function(event){
      var target=event.target;
      if(target&&(target.tagName==='IMG'||target.tagName==='VIDEO'))target.style.display='none';
    },true);

    function xhrGet(url){
      return new Promise(function(resolve,reject){
        var xhr=new XMLHttpRequest();
        xhr.open('GET',url,true);
        if(tg&&tg.initData)xhr.setRequestHeader('X-Telegram-Init-Data',tg.initData);
        xhr.timeout=15000;
        xhr.onload=function(){
          if(xhr.status>=200&&xhr.status<300){
            try{resolve(JSON.parse(xhr.responseText))}catch(e){resolve(null)}
          } else {resolve(null)}
        };
        xhr.onerror=function(){resolve(null)};
        xhr.ontimeout=function(){resolve(null)};
        xhr.send();
      });
    }
    function api(path){return xhrGet(API+path)}
    function glApi(path){return xhrGet(GL_API+path)}
    function apiBlob(url){
      return fetch(url,{headers:{'X-Telegram-Init-Data':tg&&tg.initData?tg.initData:''}}).then(function(response){
        if(!response.ok)throw new Error('HTTP '+response.status);
        return response.blob();
      }).then(function(blob){return URL.createObjectURL(blob)});
    }

    function lp(p){
      if(p==='dash')loadDash();else if(p==='vac')loadVac();
      else if(p==='app')loadApps();else if(p==='prof')loadProf();
      else if(p==='ger')loadGlVac();
    }

    function loadDash(){
      var el=document.getElementById('dash-c');
      var prom;
      if(tg&&tg.initData){prom=api('/dashboard')}
      else{prom=api('/vacancies').then(function(v){return{totalVacancies:v?v.length:0,myApplications:0,activeApplications:0,successApplications:0,userName:tgName}})}
      prom.then(function(d){
        if(!d){el.innerHTML='<div class="err"><div class="err-ic">\u26A0\uFE0F</div><div class="err-tx">Yuklanmadi</div><button class="btn-re" data-retry="dash">Qayta yuklash</button></div>';return}
        el.innerHTML='<div class="stats">'
          +'<div class="st"><div class="si" style="background:var(--pri-g)"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--pri-l)" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/></svg></div><div class="sv">'+(d.totalVacancies||0)+'</div><div class="sl">Faol vakansiyalar</div></div>'
          +'<div class="st"><div class="si" style="background:var(--acc-g)"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--acc)" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg></div><div class="sv">'+(d.myApplications||0)+'</div><div class="sl">Arizalarim</div></div>'
          +'<div class="st"><div class="si" style="background:var(--warn-bg)"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--warn)" stroke-width="2"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg></div><div class="sv">'+(d.activeApplications||0)+'</div><div class="sl">Jarayondagi</div></div>'
          +'<div class="st"><div class="si" style="background:var(--suc-bg)"><svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="var(--suc)" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg></div><div class="sv">'+(d.successApplications||0)+'</div><div class="sl">Muvaffaqiyatli</div></div>'
          +'</div>'
          +'<div class="wc"><div class="wc-g">'+(d.userName?'Salom, '+d.userName+'! \u{1F44B}':'Xush kelibsiz! \u{1F44B}')+'</div><div class="wc-t">Vakansiyalarni ko\'ring, ariza topshiring va arizangiz holatini kuzating.</div></div>';
      });
    }

    function loadVac(){
      var el=document.getElementById('vac-c');
      api('/vacancies').then(function(data){
        if(!data){el.innerHTML='<div class="err"><div class="err-ic">\u26A0\uFE0F</div><div class="err-tx">Yuklanmadi</div><button class="btn-re" data-retry="vac">Qayta yuklash</button></div>';return}
        if(!data.length){el.innerHTML='<div class="empty"><div class="empty-ti">Vakansiyalar topilmadi</div><div class="empty-de">Tez orada yangi vakansiyalar qo\'shiladi!</div></div>';return}
        var html='';
        data.forEach(function(v,i){
          var colors=['var(--pri-g)','var(--acc-g)','var(--warn-bg)','var(--suc-bg)'];
          var bg=colors[i%colors.length];
          var sal='';
          if(v.salaryFrom&&v.salaryTo)sal='<div class="vc-sal"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>'+esc(v.salaryFrom)+' - '+esc(v.salaryTo)+' '+esc(v.currency||'\u20AC')+'</div>';
          else if(v.salaryFrom)sal='<div class="vc-sal"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>'+esc(v.salaryFrom)+'+ '+esc(v.currency||'\u20AC')+'</div>';
          var btn=v.applyLink?'<a href="'+escAttr(DOMAIN)+'/apply/'+escAttr(v.applyLink)+'" class="btn-apply" target="_blank"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><polyline points="9 15 12 12 15 15"/></svg>Ariza topshirish</a>':'';
          var desc=v.description?'<div class="vc-desc">'+esc(v.description.substring(0,200))+(v.description.length>200?'...':'')+'</div>':'';
          var reqs=v.requirements?'<div class="vc-reqs"><strong>Talablar:</strong> '+esc(v.requirements)+'</div>':'';
          html+='<div class="vc" style="animation-delay:'+i*0.07+'s"><div class="vc-top"><div class="vc-ic" style="background:'+bg+'">'+flImg(v.countryCode)+'</div><div><div class="vc-ti">'+esc(v.title||'')+'</div><div class="vc-tags">'+(v.country?'<span class="vc-tag"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>'+esc(v.country)+'</span>':'')+(v.job?'<span class="vc-tag"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/></svg>'+esc(v.job)+'</span>':'')+'</div></div></div>'+sal+desc+reqs+btn+'</div>';
        });
        el.innerHTML=html;
      });
    }

    function loadApps(){
      var el=document.getElementById('app-c');
      if(!tgId){el.innerHTML='<div class="empty"><div class="empty-ti">Tizimga kiring</div><div class="empty-de">Arizalaringizni ko\'rish uchun botga telefon raqamingizni yuboring.</div></div>';return}
      api('/applications').then(function(data){
        if(!data){el.innerHTML='<div class="err"><div class="err-ic">\u26A0\uFE0F</div><div class="err-tx">Yuklanmadi</div><button class="btn-re" data-retry="apps">Qayta yuklash</button></div>';return}
        if(!data.length){el.innerHTML='<div class="empty"><div class="empty-ti">Arizalar topilmadi</div><div class="empty-de">Vakansiyalar bo\'limidan ariza topshiring!</div></div>';return}
        var html='';
        data.forEach(function(a,i){
          var dt=new Date(a.createdAt).toLocaleDateString('uz-UZ');
          html+='<div class="ac" style="animation-delay:'+i*0.05+'s"><div class="ac-dot" style="background:'+(a.statusColor||'#5d6178')+'"></div><div class="ac-info"><div class="ac-ti">'+esc(a.targetCountry||'')+' \u2014 '+esc(a.targetJob||'')+'</div><div class="ac-sub">'+dt+(a.vacancyTitle?' \u00B7 '+esc(a.vacancyTitle):'')+'</div></div><span class="ac-badge" style="background:'+(a.statusColor||'#5d6178')+'20;color:'+(a.statusColor||'#8b8fa3')+'">'+esc(a.statusLabel||'Yangi')+'</span></div>';
        });
        el.innerHTML=html;
      });
    }

    function loadProf(){
      var el=document.getElementById('prof-c');
      if(!tgId){el.innerHTML='<div class="empty"><div class="empty-ti">Tizimga kiring</div><div class="empty-de">Profilingizni ko\'rish uchun botga telefon raqamingizni yuboring.</div></div>';return}
      api('/profile').then(function(d){
        if(!d){el.innerHTML='<div class="ph"><div class="pa"><svg viewBox="0 0 24 24" stroke="white" fill="none" stroke-width="1.5"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></div><div class="pn">'+esc(tgName||'Foydalanuvchi')+'</div><div class="pp">Profil topilmadi</div></div><div class="ic"><div class="ic-tx" style="text-align:center">Botga telefon raqamingizni yuboring.</div></div>';return}
        var regD=d.registeredAt?new Date(d.registeredAt).toLocaleDateString('uz-UZ'):'\u2014';
        var fn=esc(((d.firstName||'')+' '+(d.lastName||'')).trim()||tgName||'Foydalanuvchi');
        var lang=d.languageCode==='uz'?"O\'zbek":d.languageCode||"O\'zbek";
        var avatarHtml;
        if(d.photoUrl){avatarHtml='<div class="pa"><img id="profile-photo" alt="avatar"></div>'}
        else if(tgPhoto){avatarHtml='<div class="pa"><img src="'+escAttr(tgPhoto)+'" alt="avatar"></div>'}
        else{avatarHtml='<div class="pa"><svg viewBox="0 0 24 24" stroke="white" fill="none" stroke-width="1.5"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg></div>'}
        var phoneHtml=d.phone?'<div class="p-phone">'+esc(d.phone)+'</div>':'';
        el.innerHTML='<div class="ph">'+avatarHtml+'<div class="pn">'+fn+'</div><div class="pp">@'+esc(d.username||'\u2014')+'</div>'+phoneHtml+'</div>'
          +'<div class="ps"><div class="psc"><div class="psv">'+esc(d.applicationsCount||0)+'</div><div class="psl">Arizalar</div></div><div class="psc"><div class="psv">'+esc(regD)+'</div><div class="psl">Ro\'yxatdan o\'tgan</div></div></div>'
          +'<div class="pr"><div class="prw"><span class="prl"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 22 16.92z"/></svg>Telefon</span><span class="prv">'+esc(d.phone||'\u2014')+'</span></div><div class="prw"><span class="prl"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>Til</span><span class="prv">'+esc(lang)+'</span></div><div class="prw"><span class="prl"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="2" width="14" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/></svg>Telegram ID</span><span class="prv">'+esc(tgId)+'</span></div></div>';
        if(d.photoUrl){
          apiBlob(d.photoUrl).then(function(photoUrl){
            var img=document.getElementById('profile-photo');
            if(img)img.src=photoUrl;
          }).catch(function(){
            var img=document.getElementById('profile-photo');
            if(img){if(tgPhoto)img.src=tgPhoto;else img.style.display='none'}
          });
        }
      });
    }

    /* === Germany Live vacancies === */
    function loadGlVac(){
      var el=document.getElementById('gl-vac-c');
      glApi('/vacancies/active').then(function(data){
        if(!data||!data.length){el.innerHTML='<div class="empty"><div class="empty-ti">Hozircha vakansiya yo\'q</div><div class="empty-de">Tez orada yangi Germaniya Live vakansiyalari qo\'shiladi!</div></div>';return}
        var html='';
        data.forEach(function(v,i){
          var salText='';
          if(v.salaryFrom&&v.salaryTo)salText=esc(v.salaryFrom)+' - '+esc(v.salaryTo)+' '+esc(v.currency||'EUR');
          else if(v.salaryFrom)salText=esc(v.salaryFrom)+'+ '+esc(v.currency||'EUR');
          html+='<div class="gl-vc" style="animation-delay:'+i*0.07+'s">'
            +(v.imageUrl?'<div style="margin:-18px -18px 14px -18px;border-radius:16px 16px 0 0;overflow:hidden;max-height:200px"><img src="'+escAttr(v.imageUrl)+'" style="width:100%;object-fit:cover;display:block"></div>':'')
            +'<div class="gl-vc-ti">'+esc(v.title)+'</div>'
            +'<div class="gl-vc-comp">'+esc(v.company)+'</div>'
            +(v.location?'<div class="gl-vc-loc"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>'+esc(v.location)+'</div>':'')
            +(salText?'<div class="gl-vc-sal">'+salText+'</div>':'')
            +(v.description?'<div class="gl-vc-desc">'+esc(v.description.substring(0,150))+(v.description.length>150?'...':'')+'</div>':'')
            +'<button class="btn-cv" data-cv-open="'+esc(v.id)+'"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="pointer-events:none"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><polyline points="9 15 12 12 15 15"/></svg><span style="pointer-events:none">CV yuborish</span></button>'
            +'</div>';
        });
        el.innerHTML=html;
      });
    }

    /* === CV Modal === */
    function openCvModal(vacancyId){
      document.getElementById('cv-vacancy-id').value=vacancyId;
      document.getElementById('cv-modal').classList.add('show');
      if(tgUser){
        document.getElementById('cv-name').value=(tgUser.first_name||'')+' '+(tgUser.last_name||'');
      }
    }
    function closeCvModal(){
      document.getElementById('cv-modal').classList.remove('show');
      document.getElementById('cv-form').reset();
      document.getElementById('cv-file-text').textContent='\u{1F4CE} Faylni tanlash uchun bosing';
      document.getElementById('cv-file-text').style.color='var(--text-sec)';
      document.getElementById('cv-file-zone').style.borderColor='var(--border)';
    }
    document.getElementById('cv-form').addEventListener('submit',function(e){
      e.preventDefault();
      var btn=document.getElementById('cv-submit-btn');
      btn.disabled=true;btn.textContent='Yuborilmoqda...';
      var fd=new FormData();
      fd.append('vacancyId',document.getElementById('cv-vacancy-id').value);
      fd.append('fullName',document.getElementById('cv-name').value);
      fd.append('phone',document.getElementById('cv-phone').value);
      fd.append('message',document.getElementById('cv-msg').value);
      if(tgId)fd.append('telegramId',tgId);
      if(tgUser&&tgUser.username)fd.append('username',tgUser.username);
      var fileInput=document.getElementById('cv-file');
      if(fileInput.files[0])fd.append('cv',fileInput.files[0]);
      var xhr=new XMLHttpRequest();
      xhr.open('POST',GL_API+'/apply',true);
      xhr.onload=function(){
        btn.disabled=false;btn.textContent='Yuborish';
        if(xhr.status>=200&&xhr.status<300){
          closeCvModal();
          try{tg.HapticFeedback.notificationOccurred('success')}catch(ex){}
          alert('CV muvaffaqiyatli yuborildi!');
        } else {
          alert('Xatolik yuz berdi ('+xhr.status+'). Qaytadan urinib ko\'ring.');
        }
      };
      xhr.onerror=function(){
        btn.disabled=false;btn.textContent='Yuborish';
        alert('Tarmoq xatoligi. Qaytadan urinib ko\'ring.');
      };
      xhr.send(fd);
    });

    loadDash();ld['dash']=true;

    /* Event delegation for GL vacancy CV button */
    document.getElementById('gl-vac-c').addEventListener('click',function(e){
      var el=e.target;
      while(el&&el!==this){
        if(el.getAttribute&&el.getAttribute('data-cv-open')){
          openCvModal(el.getAttribute('data-cv-open'));
          return;
        }
        el=el.parentNode;
      }
    });

    /* CV cancel button */
    document.getElementById('cv-cancel-btn').addEventListener('click',function(e){
      e.preventDefault();
      closeCvModal();
    });

    /* CV file input change → show filename */
    var cvFileInput=document.getElementById('cv-file');
    cvFileInput.addEventListener('change',function(){
      var f=this.files&&this.files[0];
      var txt=document.getElementById('cv-file-text');
      var zone=document.getElementById('cv-file-zone');
      if(f){
        txt.textContent='✅ '+f.name+' ('+Math.round(f.size/1024)+' KB)';
        txt.style.color='var(--suc)';
        zone.style.borderColor='var(--suc)';
      } else {
        txt.textContent='📎 Faylni tanlash uchun bosing';
        txt.style.color='var(--text-sec)';
        zone.style.borderColor='var(--border)';
      }
    });
