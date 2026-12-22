var tg=window.Telegram&&window.Telegram.WebApp;
    if(tg){tg.ready();tg.expand();try{tg.setHeaderColor('#0c0e16');tg.setBackgroundColor('#07080d')}catch(e){}}
    var tgUser=tg&&tg.initDataUnsafe&&tg.initDataUnsafe.user;
    var tgId=tgUser&&tgUser.id?String(tgUser.id).trim():'';
    var GL_API='/api/v1/germany-live';
    var TAB_TITLES={dashboard:'Dashboard',users:'Foydalanuvchilar',vacancies:'GL Vakansiyalar',applications:'GL Arizalar',message:'Xabar yuborish'};
    var currentMsgType='text';
    var isBroadcast=false;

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

    function updateClock(){var el=document.getElementById('header-time');if(el){var d=new Date();el.textContent=d.toLocaleString('uz-UZ',{day:'2-digit',month:'short',hour:'2-digit',minute:'2-digit'})}}
    updateClock();setInterval(updateClock,30000);

    if(!tg||!tg.initData){
      document.getElementById('access-denied').style.display='flex';
    } else {
      apiFetch(GL_API+'/admin/dashboard').then(function(){
        document.getElementById('admin-app').style.display='block';
        if(tgUser){
          var aName=(tgUser.first_name||'Admin');
          var el1=document.getElementById('admin-name-sidebar');if(el1)el1.textContent=aName;
          var el2=document.getElementById('admin-avatar');if(el2)el2.textContent=(aName[0]||'A').toUpperCase();
          var el3=document.getElementById('welcome-text');if(el3)el3.textContent='Xush kelibsiz, '+aName+'! \ud83d\udc4b';
        }
        initAdmin();
      }).catch(function(){
        document.getElementById('access-denied').style.display='flex';
      });
    }

    function initAdmin(){
      loadAdminDash();
      var allBtns=document.querySelectorAll('[data-tab]');
      var pages=document.querySelectorAll('.tab-page');
      var loaded={dashboard:true};
      allBtns.forEach(function(b){b.addEventListener('click',function(){
        var tab=b.dataset.tab;
        allBtns.forEach(function(x){x.classList.remove('active')});
        pages.forEach(function(p){p.classList.remove('active')});
        document.querySelectorAll('[data-tab="'+tab+'"]').forEach(function(x){x.classList.add('active')});
        document.getElementById('tab-'+tab).classList.add('active');
        var dtEl=document.getElementById('page-title-desktop');
        if(dtEl)dtEl.textContent=TAB_TITLES[tab]||tab;
        if(!loaded[tab]){loadTab(tab);loaded[tab]=true}
        try{tg.HapticFeedback.impactOccurred('light')}catch(e){}
      })});
    }
    function switchTab(tab){
      document.querySelectorAll('[data-tab]').forEach(function(x){x.classList.remove('active')});
      document.querySelectorAll('.tab-page').forEach(function(p){p.classList.remove('active')});
      document.querySelectorAll('[data-tab="'+tab+'"]').forEach(function(x){x.classList.add('active')});
      document.getElementById('tab-'+tab).classList.add('active');
      var dtEl=document.getElementById('page-title-desktop');if(dtEl)dtEl.textContent=TAB_TITLES[tab]||tab;
      loadTab(tab);
    }
    function loadTab(t){
      if(t==='users')loadUsers();
      else if(t==='vacancies')loadVacancies();
      else if(t==='applications')loadApps();
      else if(t==='message')loadMsgTargets();
    }
    document.addEventListener('click',function(event){
      var target=event.target.closest?event.target.closest('[data-retry="dashboard"]'):null;
      if(target)loadAdminDash();
    });
    document.addEventListener('error',function(event){
      var target=event.target;
      if(target&&(target.tagName==='IMG'||target.tagName==='VIDEO'))target.style.display='none';
    },true);
    function setTelegramHeader(xhr){
      if(tg&&tg.initData)xhr.setRequestHeader('X-Telegram-Init-Data',tg.initData);
    }
    function apiBlob(url){
      return fetch(url,{headers:{'X-Telegram-Init-Data':tg&&tg.initData?tg.initData:''}}).then(function(response){
        if(!response.ok)throw new Error('HTTP '+response.status);
        return response.blob();
      }).then(function(blob){return URL.createObjectURL(blob)});
    }
    function xhrPost(url,data,onOk,onErr){
      var xhr=new XMLHttpRequest();
      xhr.open('POST',url,true);
      setTelegramHeader(xhr);
      xhr.setRequestHeader('Content-Type','application/json');
      xhr.timeout=30000;
      xhr.onload=function(){
        if(xhr.status>=200&&xhr.status<300){
          try{var j=JSON.parse(xhr.responseText);onOk(j)}catch(e){onOk({})}
        } else {
          onErr('HTTP '+xhr.status+': '+xhr.responseText.substring(0,200));
        }
      };
      xhr.onerror=function(){onErr('Network error')};
      xhr.ontimeout=function(){onErr('Timeout')};
      xhr.send(JSON.stringify(data));
    }
    function xhrPut(url,data,onOk,onErr){
      var xhr=new XMLHttpRequest();
      xhr.open('PUT',url,true);
      setTelegramHeader(xhr);
      xhr.setRequestHeader('Content-Type','application/json');
      xhr.timeout=30000;
      xhr.onload=function(){
        if(xhr.status>=200&&xhr.status<300){
          try{var j=JSON.parse(xhr.responseText);onOk(j)}catch(e){onOk({})}
        } else {onErr('HTTP '+xhr.status+': '+xhr.responseText.substring(0,200))}
      };
      xhr.onerror=function(){onErr('Network error')};
      xhr.ontimeout=function(){onErr('Timeout')};
      xhr.send(JSON.stringify(data));
    }
    function apiFetch(url){
      return new Promise(function(resolve,reject){
        var xhr=new XMLHttpRequest();
        xhr.open('GET',url,true);
        setTelegramHeader(xhr);
        xhr.timeout=15000;
        xhr.onload=function(){
          if(xhr.status>=200&&xhr.status<300){
            try{resolve(JSON.parse(xhr.responseText))}catch(e){reject(new Error('JSON parse error'))}
          }else{reject(new Error('HTTP '+xhr.status))}
        };
        xhr.onerror=function(){reject(new Error('Network error'))};
        xhr.ontimeout=function(){reject(new Error('Timeout'))};
        xhr.send();
      });
    }
    function showToast(msg,isErr){var t=document.createElement('div');t.className='toast';if(isErr)t.style.background='linear-gradient(135deg,var(--danger),#dc2626)';t.textContent=msg;document.body.appendChild(t);setTimeout(function(){t.remove()},3000)}

    /* === DASHBOARD === */
    function loadAdminDash(){
      var el=document.getElementById('admin-dash-c');
      apiFetch(GL_API+'/admin/dashboard').then(function(d){
        var uc=document.getElementById('user-count');if(uc)uc.textContent=d.totalUsers||0;
        var ac=document.getElementById('app-count');if(ac)ac.textContent=d.totalApplications||0;
        el.innerHTML='<div class="stat-grid">'
          +'<div class="stat-card" style="animation-delay:.05s"><div class="stat-icon" style="background:var(--pri-bg)"><svg viewBox="0 0 24 24" fill="none" stroke="var(--pri-l)"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg></div><div class="stat-val" style="color:var(--pri-l)">'+(d.totalUsers||0)+'</div><div class="stat-lbl">Foydalanuvchilar</div></div>'
          +'<div class="stat-card" style="animation-delay:.1s"><div class="stat-icon" style="background:var(--acc-bg)"><svg viewBox="0 0 24 24" fill="none" stroke="var(--acc)"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/></svg></div><div class="stat-val" style="color:var(--acc)">'+(d.activeVacancies||0)+'</div><div class="stat-lbl">Faol vakansiyalar</div></div>'
          +'<div class="stat-card" style="animation-delay:.15s"><div class="stat-icon" style="background:var(--warn-bg)"><svg viewBox="0 0 24 24" fill="none" stroke="var(--warn)"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg></div><div class="stat-val" style="color:var(--warn)">'+(d.totalApplications||0)+'</div><div class="stat-lbl">Jami arizalar</div></div>'
          +'<div class="stat-card" style="animation-delay:.2s"><div class="stat-icon" style="background:var(--suc-bg)"><svg viewBox="0 0 24 24" fill="none" stroke="var(--suc)"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg></div><div class="stat-val" style="color:var(--suc)">'+(d.newApplications||0)+'</div><div class="stat-lbl">Yangi arizalar</div></div>'
          +'</div>';
      }).catch(function(){el.innerHTML='<div class="empty"><div class="empty-icon"><svg viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg></div><div class="empty-ti">Yuklanmadi</div><div class="empty-de">Internet aloqasini tekshiring</div><button class="btn btn-ghost" style="margin-top:14px" data-retry="dashboard">Qayta yuklash</button></div>'});
    }

    /* === USERS === */
    var allUsers=[];
    var userPhotos={};
    function loadUsers(){
      var el=document.getElementById('users-list');
      apiFetch(GL_API+'/admin/users?page=1&limit=200').then(function(res){
        allUsers=res.data||res;
        renderUsers(allUsers);
        loadMsgTargets();
        loadUserPhotos();
      }).catch(function(){el.innerHTML='<div class="empty"><div class="empty-icon"><svg viewBox="0 0 24 24" fill="none"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg></div><div class="empty-ti">Yuklanmadi</div></div>'});
    }
    function loadUserPhotos(){
      allUsers.forEach(function(u){
        if(u.telegramId&&!userPhotos[u.telegramId]){
          apiFetch(GL_API+'/admin/users/'+u.telegramId+'/photo').then(function(r){
            if(!r.photoUrl)return;
            return apiBlob(r.photoUrl).then(function(photoUrl){
              userPhotos[u.telegramId]=photoUrl;
              var imgEl=document.getElementById('uphoto-'+u.telegramId);
              if(imgEl){
                var img=document.createElement('img');
                img.src=photoUrl;
                img.onerror=function(){this.remove()};
                imgEl.appendChild(img);
              }
            });
          }).catch(function(){});
        }
      });
    }
    var gradients=['linear-gradient(135deg,#7c6cf0,#5b4bc9)','linear-gradient(135deg,#22d3c5,#0d9488)','linear-gradient(135deg,#f59e0b,#d97706)','linear-gradient(135deg,#ef4444,#dc2626)','linear-gradient(135deg,#3b82f6,#2563eb)','linear-gradient(135deg,#ec4899,#db2777)'];
    function renderUsers(list){
      var el=document.getElementById('users-list');
      if(!list||!list.length){el.innerHTML='<div class="empty"><div class="empty-icon"><svg viewBox="0 0 24 24" fill="none"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg></div><div class="empty-ti">Foydalanuvchilar topilmadi</div></div>';return}
      var h='';
      list.forEach(function(u,i){
        var initial=esc(((u.firstName||'')[0]||'?')).toUpperCase();
        var name=esc(((u.firstName||'')+' '+(u.lastName||'')).trim()||'Nomsiz');
        var sub='@'+esc(u.username||'\u2014');
        var phone=esc(u.phone||'');
        var grad=gradients[i%gradients.length];
        var photoHtml=userPhotos[u.telegramId]?'<img src="'+escAttr(userPhotos[u.telegramId])+'">':'';
        var badgeHtml=u.isAdmin?'<span class="u-badge" style="background:var(--danger-bg);color:var(--danger)">Admin</span>':'';
        h+='<div class="u-row" style="animation-delay:'+i*0.025+'s" data-show-user="'+esc(i)+'">'
          +'<div class="u-avatar" id="uphoto-'+esc(u.telegramId)+'" style="background:'+grad+';color:white">'+initial+photoHtml+'</div>'
          +'<div class="u-info"><div class="u-name">'+name+'</div><div class="u-sub">'+sub+(phone?' \u00B7 '+phone:'')+'</div></div>'
          +badgeHtml+'</div>';
      });
      el.innerHTML=h;
    }
    document.getElementById('user-search').addEventListener('input',function(){
      var q=this.value.toLowerCase();
      if(!q){renderUsers(allUsers);return}
      renderUsers(allUsers.filter(function(u){return((u.firstName||'')+' '+(u.lastName||'')+' '+(u.username||'')+' '+(u.phone||'')).toLowerCase().indexOf(q)!==-1}));
    });
    function showUser(jsonStr){
      var u=JSON.parse(jsonStr);var el=document.getElementById('user-detail-c');
      var name=esc(((u.firstName||'')+' '+(u.lastName||'')).trim()||'Nomsiz');
      var regDate=u.createdAt?new Date(u.createdAt).toLocaleDateString('uz-UZ',{year:'numeric',month:'long',day:'numeric'}):'\u2014';
      var initial=esc(((u.firstName||'')[0]||'?')).toUpperCase();
      var photoSrc=userPhotos[u.telegramId];
      var fallbackDiv='<div style="width:64px;height:64px;border-radius:20px;background:linear-gradient(135deg,var(--pri),var(--pri-d));display:flex;align-items:center;justify-content:center;margin:0 auto 12px;font-size:26px;font-weight:900;color:white">'+initial+'</div>';
      var avatarContent=photoSrc
        ?'<img id="umodal-photo" src="'+escAttr(photoSrc)+'" style="width:64px;height:64px;border-radius:20px;object-fit:cover;margin:0 auto 12px;display:block">'
        :fallbackDiv;
      var adminChecked=u.isAdmin?'checked':'';
      el.innerHTML='<div style="text-align:center;padding:16px 0">'+avatarContent+'<div style="font-size:20px;font-weight:800;margin-bottom:4px">'+name+'</div><div style="font-size:13px;color:var(--text3)">@'+esc(u.username||'\u2014')+'</div></div>'
        +'<div style="background:var(--el);border-radius:var(--r-md);padding:4px;margin-top:16px">'
        +'<div style="display:flex;justify-content:space-between;padding:12px 14px;border-bottom:1px solid var(--border)"><span style="color:var(--text3);font-size:13px">Telegram ID</span><span style="font-size:14px;font-weight:700;font-variant-numeric:tabular-nums">'+esc(u.telegramId||'\u2014')+'</span></div>'
        +'<div style="display:flex;justify-content:space-between;padding:12px 14px;border-bottom:1px solid var(--border)"><span style="color:var(--text3);font-size:13px">Telefon</span><span style="font-size:14px;font-weight:700;color:var(--acc)">'+esc(u.phone||'\u2014')+'</span></div>'
        +'<div style="display:flex;justify-content:space-between;padding:12px 14px;border-bottom:1px solid var(--border)"><span style="color:var(--text3);font-size:13px">Til</span><span style="font-size:14px;font-weight:700">'+esc(u.languageCode||'\u2014')+'</span></div>'
        +'<div style="display:flex;justify-content:space-between;padding:12px 14px"><span style="color:var(--text3);font-size:13px">Ro\u2019yxatdan o\u2019tgan</span><span style="font-size:14px;font-weight:700">'+esc(regDate)+'</span></div>'
        +'</div>'
        +'<div style="display:flex;align-items:center;gap:14px;padding:16px 18px;background:var(--el);border-radius:var(--r-sm);margin-top:16px;border:1px solid var(--border)">'
        +'<div style="flex:1"><div style="font-size:13px;font-weight:700">Admin huquqi</div><div style="font-size:11px;color:var(--text3);margin-top:2px">Foydalanuvchini admin qilish/olish</div></div>'
        +'<label class="toggle-sw"><input type="checkbox" '+adminChecked+' data-toggle-admin="'+esc(u.id)+'"><span class="slider"></span></label>'
        +'</div>'
        +'<button class="btn btn-pri btn-lg btn-block" style="margin-top:16px" data-quick-msg="'+esc(u.telegramId)+'"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="pointer-events:none"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg><span style="pointer-events:none">Xabar yuborish</span></button>';
      document.getElementById('user-modal').classList.add('show');
      /* photo onerror fallback */
      var photoEl=document.getElementById('umodal-photo');
      if(photoEl){photoEl.onerror=function(){this.outerHTML=fallbackDiv}}
    }
    function closeUserModal(){document.getElementById('user-modal').classList.remove('show')}
    function quickMsg(tid){
      closeUserModal();switchTab('message');
      setTimeout(function(){
        document.getElementById('msg-broadcast').checked=false;
        toggleBroadcast();
        document.getElementById('msg-target').value=tid;
        document.getElementById('msg-text').focus();
      },200);
    }

    /* === TOGGLE ADMIN === */
    function toggleAdmin(userId,isAdmin){
      xhrPut(GL_API+'/admin/users/'+userId+'/admin',{isAdmin:isAdmin},function(){
        showToast(isAdmin?'Admin huquqi berildi!':'Admin huquqi olib tashlandi!');
        loadUsers();
      },function(){showToast('Xatolik yuz berdi',true)});
    }

    /* === GL VACANCIES === */
    function loadVacancies(){
      var el=document.getElementById('vac-list');
      apiFetch(GL_API+'/admin/vacancies?limit=100').then(function(res){
        var data=res.data||res;
        if(!data||!data.length){el.innerHTML='<div class="empty"><div class="empty-icon"><svg viewBox="0 0 24 24" fill="none"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/></svg></div><div class="empty-ti">Vakansiyalar yo\u2019q</div><div class="empty-de">Yangi vakansiya qo\u2019shish uchun yuqoridagi tugmani bosing</div></div>';return}
        var h='';
        data.forEach(function(v,i){
          var sal='';
          if(v.salaryFrom&&v.salaryTo)sal=esc(v.salaryFrom)+' - '+esc(v.salaryTo)+' '+esc(v.currency||'EUR');
          else if(v.salaryFrom)sal=esc(v.salaryFrom)+'+ '+esc(v.currency||'EUR');
          var statusBadge=v.isActive
            ?'<span class="u-badge" style="background:var(--suc-bg);color:var(--suc)">\u2022 Faol</span>'
            :'<span class="u-badge" style="background:var(--danger-bg);color:var(--danger)">\u2022 Nofaol</span>';
          h+='<div class="v-card" style="animation-delay:'+i*0.04+'s">'
            +(v.imageUrl?'<div style="margin:-16px -16px 12px -16px;border-radius:var(--r-md) var(--r-md) 0 0;overflow:hidden;max-height:180px"><img src="'+escAttr(v.imageUrl)+'" style="width:100%;object-fit:cover;display:block"></div>':'')
            +'<div class="v-head"><div class="v-title">'+esc(v.title)+'</div>'+statusBadge+'</div>'
            +'<div class="v-company"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 21h18"/><path d="M5 21V7l8-4v18"/><path d="M19 21V11l-6-4"/></svg>'+esc(v.company)+'</div>'
            +'<div class="v-meta">'
            +(v.location?'<span class="v-tag" style="background:var(--info-bg);color:var(--info)"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>'+esc(v.location)+'</span>':'')
            +(sal?'<span class="v-tag" style="background:var(--suc-bg);color:var(--suc)"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="1" x2="12" y2="23"/><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"/></svg>'+sal+'</span>':'')
            +'</div>'
            +'<div class="v-actions">'
            +(v.isActive
              ?'<button class="btn btn-warn btn-sm" data-vac-toggle="'+esc(v.id)+'" data-vac-active="false"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="pointer-events:none"><circle cx="12" cy="12" r="10"/><line x1="4.93" y1="4.93" x2="19.07" y2="19.07"/></svg><span style="pointer-events:none">Nofaol qilish</span></button>'
              :'<button class="btn btn-suc btn-sm" data-vac-toggle="'+esc(v.id)+'" data-vac-active="true"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="pointer-events:none"><polyline points="20 6 9 17 4 12"/></svg><span style="pointer-events:none">Faollashtirish</span></button>')
            +'<button class="btn btn-warn btn-sm" data-vac-edit="'+esc(v.id)+'"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="pointer-events:none"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg><span style="pointer-events:none">Tahrirlash</span></button>'
            +'<button class="btn btn-danger btn-sm" data-vac-delete="'+esc(v.id)+'"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="pointer-events:none"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg><span style="pointer-events:none">O\u2019chirish</span></button>'
            +'</div></div>';
        });
        el.innerHTML=h;
      }).catch(function(){el.innerHTML='<div class="empty"><div class="empty-ti">Yuklanmadi</div></div>'});
    }
    var editingVac=null;
    function openVacModal(vacData){
      editingVac=vacData||null;
      document.getElementById('vac-modal-title').textContent=vacData?'Vakansiyani tahrirlash':'Yangi vakansiya';
      document.getElementById('vf-id').value=vacData?vacData.id:'';
      document.getElementById('vf-title').value=vacData?vacData.title:'';
      document.getElementById('vf-company').value=vacData?vacData.company:'';
      document.getElementById('vf-location').value=vacData?(vacData.location||''):'';
      document.getElementById('vf-desc').value=vacData?(vacData.description||''):'';
      document.getElementById('vf-sal-from').value=vacData?(vacData.salaryFrom||''):'';
      document.getElementById('vf-sal-to').value=vacData?(vacData.salaryTo||''):'';
      document.getElementById('vf-currency').value=vacData?(vacData.currency||'EUR'):'EUR';
      document.getElementById('vf-reqs').value=vacData?(vacData.requirements||''):'';
      document.getElementById('vf-contact').value=vacData?(vacData.contactInfo||''):'';
      /* image */
      var imgUrl=vacData?(vacData.imageUrl||''):'';
      document.getElementById('vf-image-url').value=imgUrl;
      document.getElementById('vf-image-file').value='';
      document.getElementById('vf-img-text').textContent='Rasm tanlang';
      document.getElementById('vf-img-progress').style.display='none';
      if(imgUrl){
        document.getElementById('vf-img-preview').style.display='block';
        document.getElementById('vf-img-preview-img').src=imgUrl;
      } else {
        document.getElementById('vf-img-preview').style.display='none';
      }
      document.getElementById('vac-modal').classList.add('show');
    }
    function closeVacModal(){document.getElementById('vac-modal').classList.remove('show');editingVac=null}
    document.getElementById('vac-form').addEventListener('submit',function(e){
      e.preventDefault();e.stopPropagation();
      var btn=document.getElementById('vf-submit');btn.disabled=true;btn.textContent='Saqlanmoqda...';
      var title=document.getElementById('vf-title').value.trim();
      var company=document.getElementById('vf-company').value.trim();
      if(!title){btn.disabled=false;btn.textContent='Saqlash';showToast('Sarlavha kiriting!',true);return}
      if(!company){btn.disabled=false;btn.textContent='Saqlash';showToast('Kompaniya kiriting!',true);return}
      var body={title:title,company:company};
      var loc=document.getElementById('vf-location').value.trim();if(loc)body.location=loc;
      var desc=document.getElementById('vf-desc').value.trim();if(desc)body.description=desc;
      var sf=document.getElementById('vf-sal-from').value;if(sf)body.salaryFrom=Number(sf);
      var st=document.getElementById('vf-sal-to').value;if(st)body.salaryTo=Number(st);
      var cur=document.getElementById('vf-currency').value.trim();if(cur)body.currency=cur;
      var reqs=document.getElementById('vf-reqs').value.trim();if(reqs)body.requirements=reqs;
      var ci=document.getElementById('vf-contact').value.trim();if(ci)body.contactInfo=ci;
      var imgUrl=document.getElementById('vf-image-url').value.trim();if(imgUrl)body.imageUrl=imgUrl;
      var id=document.getElementById('vf-id').value;
      var createUrl=id?(GL_API+'/admin/vacancies/'+id):(GL_API+'/admin/vacancies');
      var done=function(){btn.disabled=false;btn.textContent='Saqlash';closeVacModal();showToast(id?'Vakansiya yangilandi!':'Vakansiya qo\u2019shildi!');loadVacancies()};
      var fail=function(msg){btn.disabled=false;btn.textContent='Saqlash';showToast('Xatolik: '+msg,true)};
      if(id){xhrPut(createUrl,body,done,fail)}else{xhrPost(createUrl,body,done,fail)}
    });
    function editVac(vacId){apiFetch(GL_API+'/admin/vacancies?limit=100').then(function(res){var data=res.data||res;var v=data.find(function(x){return x.id===vacId});if(v)openVacModal(v)})}
    function deleteVac(vacId){if(!confirm('Vakansiyani o\u2019chirishni tasdiqlaysizmi?'))return;var xhr=new XMLHttpRequest();xhr.open('DELETE',GL_API+'/admin/vacancies/'+vacId,true);setTelegramHeader(xhr);xhr.onload=function(){if(xhr.status>=200&&xhr.status<300){showToast('Vakansiya o\u2019chirildi');loadVacancies()}else{showToast('Xatolik: HTTP '+xhr.status,true)}};xhr.onerror=function(){showToast('Xatolik',true)};xhr.send()}
    function toggleVac(vacId,active){xhrPut(GL_API+'/admin/vacancies/'+vacId,{isActive:active},function(){showToast(active?'Faollashtirildi':'Nofaol qilindi');loadVacancies()},function(e){showToast('Xatolik: '+e,true)})}

    /* === GL APPLICATIONS === */
    function loadApps(){
      var el=document.getElementById('apps-list');
      apiFetch(GL_API+'/admin/applications?limit=100').then(function(res){
        var data=res.data||res;
        if(!data||!data.length){el.innerHTML='<div class="empty"><div class="empty-icon"><svg viewBox="0 0 24 24" fill="none"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg></div><div class="empty-ti">Arizalar yo\u2019q</div></div>';return}
        var h='';
        data.forEach(function(a,i){
          var dt=new Date(a.createdAt).toLocaleDateString('uz-UZ',{year:'numeric',month:'short',day:'numeric'});
          var sc=a.status==='new'?'var(--warn)':a.status==='approved'?'var(--suc)':'var(--text3)';
          var sl=a.status==='new'?'Yangi':a.status==='approved'?'Qabul qilindi':a.status;
          h+='<div class="a-card" style="animation-delay:'+i*0.04+'s">'
            +'<div class="a-head"><div class="a-name">'+esc(a.fullName)+'</div><span class="u-badge" style="background:'+sc+'18;color:'+sc+'">\u2022 '+esc(sl)+'</span></div>'
            +'<div class="a-phone"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72"/></svg>'+esc(a.phone)+'</div>'
            +'<div class="a-details">'
            +'<span class="v-tag" style="background:var(--el);color:var(--text2)"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>'+esc(dt)+'</span>'
            +(a.username?'<span class="v-tag" style="background:var(--el);color:var(--text2)">@'+esc(a.username)+'</span>':'')
            +(a.vacancy?'<span class="v-tag" style="background:var(--pri-bg);color:var(--pri-l)">'+esc(a.vacancy.title)+'</span>':'')
            +'</div>'
            +(a.message?'<div class="a-msg">'+esc(a.message)+'</div>':'')
            +(a.cvFile?'<a href="'+escAttr(a.cvFile)+'" target="_blank" class="btn btn-ghost" style="margin-top:4px"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>CV ko\u2019rish</a>':'')
            +'</div>';
        });
        el.innerHTML=h;
      }).catch(function(){el.innerHTML='<div class="empty"><div class="empty-ti">Yuklanmadi</div></div>'});
    }

    /* === MESSAGING === */
    function loadMsgTargets(){
      var sel=document.getElementById('msg-target');
      if(allUsers.length){
        var opts='<option value="">Foydalanuvchini tanlang...</option>';
        allUsers.forEach(function(u){
          var name=esc(((u.firstName||'')+' '+(u.lastName||'')).trim()||'Nomsiz');
          opts+='<option value="'+esc(u.telegramId)+'">'+name+' (@'+esc(u.username||'\u2014')+')</option>';
        });
        sel.innerHTML=opts;
      } else {apiFetch(GL_API+'/admin/users?page=1&limit=200').then(function(res){allUsers=res.data||res;loadMsgTargets()})}
    }

    function toggleBroadcast(){
      isBroadcast=document.getElementById('msg-broadcast').checked;
      document.getElementById('msg-target-wrap').style.display=isBroadcast?'none':'block';
    }

    function setMsgType(type){
      currentMsgType=type;
      var tabs=document.querySelectorAll('.msg-tab');
      for(var i=0;i<tabs.length;i++){
        if(tabs[i].getAttribute('data-mtype')===type){tabs[i].classList.add('active')}
        else{tabs[i].classList.remove('active')}
      }
      var mediaWrap=document.getElementById('media-url-wrap');
      var preview=document.getElementById('media-preview');
      var label=document.getElementById('msg-text-label');
      if(type==='text'){
        mediaWrap.style.display='none';
        preview.style.display='none';
        label.textContent='Xabar matni';
      } else {
        mediaWrap.style.display='block';
        label.textContent='Caption (ixtiyoriy)';
      }
    }
    /* Event delegation for msg type tabs */
    document.getElementById('msg-tabs-bar').addEventListener('click',function(e){
      var el=e.target;
      while(el&&el!==this){
        if(el.classList&&el.classList.contains('msg-tab')){
          var type=el.getAttribute('data-mtype');
          if(type)setMsgType(type);
          return;
        }
        el=el.parentNode;
      }
    });

    document.getElementById('msg-media-url').addEventListener('input',function(){
      var url=this.value.trim();
      var preview=document.getElementById('media-preview');
      if(!url){preview.style.display='none';return}
      preview.style.display='block';
      if(currentMsgType==='photo'){
        preview.innerHTML='<img src="'+url+'">';
      } else {
        preview.innerHTML='<video src="'+url+'" controls style="max-height:200px;width:100%"><\/video>';
      }
    });

    document.getElementById('msg-media-file').addEventListener('change',function(){
      var file=this.files[0];
      if(!file)return;
      var maxSize=20*1024*1024;
      if(file.size>maxSize){showToast('Fayl hajmi 20MB dan oshmasligi kerak!',true);this.value='';return}
      var progressWrap=document.getElementById('upload-progress');
      var bar=document.getElementById('upload-bar');
      var status=document.getElementById('upload-status');
      var pickText=document.getElementById('file-pick-text');
      var urlInput=document.getElementById('msg-media-url');
      progressWrap.style.display='block';
      bar.style.width='0%';
      status.textContent='Yuklanmoqda... 0%';
      pickText.textContent=file.name;
      var fd=new FormData();
      fd.append('file',file);
      var xhr=new XMLHttpRequest();
      xhr.open('POST',GL_API+'/admin/upload-media',true);
      setTelegramHeader(xhr);
      xhr.upload.onprogress=function(e){
        if(e.lengthComputable){
          var pct=Math.round(e.loaded/e.total*100);
          bar.style.width=pct+'%';
          status.textContent='Yuklanmoqda... '+pct+'%';
        }
      };
      xhr.onload=function(){
        if(xhr.status>=200&&xhr.status<300){
          try{
            var res=JSON.parse(xhr.responseText);
            var fullUrl=window.location.origin+res.url;
            urlInput.value=res.url;
            bar.style.width='100%';
            status.textContent='✅ Yuklandi!';
            setTimeout(function(){progressWrap.style.display='none'},2000);
            var preview=document.getElementById('media-preview');
            preview.style.display='block';
            if(currentMsgType==='photo'){
              preview.innerHTML='<img src="'+fullUrl+'">';
            } else {
              preview.innerHTML='<video src="'+fullUrl+'" controls style="max-height:200px;width:100%"><\/video>';
            }
            showToast('Fayl muvaffaqiyatli yuklandi!');
          }catch(e){
            status.textContent='❌ Xatolik';
            showToast('Javobni o\'qishda xatolik',true);
          }
        } else {
          status.textContent='❌ Xatolik: '+xhr.status;
          showToast('Yuklashda xatolik: '+xhr.status,true);
        }
      };
      xhr.onerror=function(){
        status.textContent='❌ Tarmoq xatoligi';
        showToast('Tarmoq xatoligi',true);
      };
      xhr.send(fd);
    });

    function sendMsg(){
      var text=document.getElementById('msg-text').value.trim();
      var mediaUrlEl=document.getElementById('msg-media-url');
      var mediaUrl=mediaUrlEl?mediaUrlEl.value.trim():'';
      var btn=document.getElementById('msg-send-btn');
      var bsEl=document.getElementById('broadcast-status');

      if(currentMsgType==='text'&&!text){showToast('Xabar matnini kiriting',true);return}
      if((currentMsgType==='photo'||currentMsgType==='video')&&!mediaUrl){showToast('Fayl yuklang',true);return}

      btn.disabled=true;btn.style.opacity='.6';

      var clearForm=function(){
        document.getElementById('msg-text').value='';
        if(mediaUrlEl)mediaUrlEl.value='';
        document.getElementById('media-preview').style.display='none';
        document.getElementById('upload-progress').style.display='none';
        document.getElementById('msg-media-file').value='';
        document.getElementById('file-pick-text').textContent='📎 Fayl tanlash';
        btn.disabled=false;btn.style.opacity='1';
        try{tg.HapticFeedback.notificationOccurred('success')}catch(e){}
      };

      if(isBroadcast){
        var body={};
        if(currentMsgType==='text'){body={text:text}}
        else{body={mediaType:currentMsgType,mediaUrl:mediaUrl};if(text)body.caption=text}
        bsEl.style.display='block';
        document.getElementById('bs-info').textContent='Yuborilmoqda...';
        document.getElementById('bs-bar-fill').style.width='30%';
        xhrPost(GL_API+'/admin/users/broadcast',body,function(res){
          clearForm();
          document.getElementById('bs-bar-fill').style.width='100%';
          var pct=res.total>0?Math.round(res.sent/res.total*100):0;
          document.getElementById('bs-info').textContent='Yuborildi: '+res.sent+' / '+res.total+' ('+pct+'%) | Xato: '+res.failed;
          showToast('Broadcast tugadi! '+res.sent+'/'+res.total+' yuborildi');
        },function(err){
          btn.disabled=false;btn.style.opacity='1';bsEl.style.display='none';
          showToast('Broadcast xatoligi: '+err,true);
        });
      } else {
        var target=document.getElementById('msg-target').value;
        if(!target){btn.disabled=false;btn.style.opacity='1';showToast('Foydalanuvchini tanlang',true);return}
        var url,body;
        if(currentMsgType==='text'){
          url=GL_API+'/admin/users/send-message';
          body={telegramId:Number(target),text:text};
        } else {
          url=GL_API+'/admin/users/send-media';
          body={telegramId:Number(target),type:currentMsgType,mediaUrl:mediaUrl};
          if(text)body.caption=text;
        }
        xhrPost(url,body,function(res){
          if(res.success===false){btn.disabled=false;btn.style.opacity='1';showToast('Yuborilmadi: '+(res.message||''),true);return}
          clearForm();
          showToast('Xabar muvaffaqiyatli yuborildi!');
        },function(err){
          btn.disabled=false;btn.style.opacity='1';
          showToast('Xatolik: '+err,true);
        });
      }
    }

    document.getElementById('msg-send-btn').addEventListener('click',function(e){
      e.preventDefault();
      sendMsg();
    });

    document.getElementById('msg-broadcast').addEventListener('change',function(){
      toggleBroadcast();
    });

    /* Vacancy button */
    document.getElementById('add-vac-btn').addEventListener('click',function(e){
      e.preventDefault();
      openVacModal();
    });

    /* Vacancy cancel button */
    document.getElementById('vac-cancel-btn').addEventListener('click',function(e){
      e.preventDefault();
      closeVacModal();
    });

    /* User modal close */
    document.getElementById('user-modal-close-btn').addEventListener('click',function(e){
      e.preventDefault();
      closeUserModal();
    });

    /* User list - event delegation for clicking user rows */
    document.getElementById('users-list').addEventListener('click',function(e){
      var el=e.target;
      while(el&&el!==this){
        if(el.getAttribute&&el.getAttribute('data-show-user')!==null){
          var idx=parseInt(el.getAttribute('data-show-user'));
          if(allUsers[idx])showUser(JSON.stringify(allUsers[idx]));
          return;
        }
        el=el.parentNode;
      }
    });

    /* User modal - event delegation for admin toggle & quick msg */
    document.getElementById('user-modal').addEventListener('click',function(e){
      var el=e.target;
      while(el&&el!==this){
        if(el.getAttribute&&el.getAttribute('data-quick-msg')){
          quickMsg(el.getAttribute('data-quick-msg'));
          return;
        }
        el=el.parentNode;
      }
    });
    document.getElementById('user-modal').addEventListener('change',function(e){
      var el=e.target;
      if(el.getAttribute&&el.getAttribute('data-toggle-admin')){
        var userId=el.getAttribute('data-toggle-admin');
        toggleAdmin(userId,el.checked);
      }
    });

    /* Quick actions on dashboard */
    document.getElementById('quick-actions').addEventListener('click',function(e){
      var el=e.target;
      while(el&&el!==this){
        if(el.getAttribute&&el.getAttribute('data-qaction')){
          var action=el.getAttribute('data-qaction');
          if(action==='add-vac'){switchTab('vacancies');setTimeout(openVacModal,300)}
          else if(action==='users'){switchTab('users')}
          else if(action==='message'){switchTab('message')}
          return;
        }
        el=el.parentNode;
      }
    });

    /* Vacancy list - event delegation for toggle/edit/delete */
    document.getElementById('vac-list').addEventListener('click',function(e){
      var el=e.target;
      while(el&&el!==this){
        if(el.getAttribute&&el.getAttribute('data-vac-toggle')){
          e.stopPropagation();
          var vid=el.getAttribute('data-vac-toggle');
          var active=el.getAttribute('data-vac-active')==='true';
          toggleVac(vid,active);
          return;
        }
        if(el.getAttribute&&el.getAttribute('data-vac-edit')){
          e.stopPropagation();
          editVac(el.getAttribute('data-vac-edit'));
          return;
        }
        if(el.getAttribute&&el.getAttribute('data-vac-delete')){
          e.stopPropagation();
          deleteVac(el.getAttribute('data-vac-delete'));
          return;
        }
        el=el.parentNode;
      }
    });

    /* Vacancy image upload */
    document.getElementById('vf-image-file').addEventListener('change',function(){
      var file=this.files[0];
      if(!file)return;
      if(file.size>10*1024*1024){showToast('Rasm hajmi 10MB dan oshmasligi kerak!',true);this.value='';return}
      var progressWrap=document.getElementById('vf-img-progress');
      var bar=document.getElementById('vf-img-bar');
      var status=document.getElementById('vf-img-status');
      var pickText=document.getElementById('vf-img-text');
      progressWrap.style.display='block';
      bar.style.width='0%';
      status.textContent='Yuklanmoqda...';
      pickText.textContent=file.name;
      var fd=new FormData();
      fd.append('file',file);
      var xhr=new XMLHttpRequest();
      xhr.open('POST',GL_API+'/admin/upload-media',true);
      setTelegramHeader(xhr);
      xhr.upload.onprogress=function(e){
        if(e.lengthComputable){
          var pct=Math.round(e.loaded/e.total*100);
          bar.style.width=pct+'%';
          status.textContent='Yuklanmoqda... '+pct+'%';
        }
      };
      xhr.onload=function(){
        if(xhr.status>=200&&xhr.status<300){
          try{
            var res=JSON.parse(xhr.responseText);
            var fullUrl=window.location.origin+res.url;
            document.getElementById('vf-image-url').value=fullUrl;
            bar.style.width='100%';
            status.textContent='\u2705 Yuklandi!';
            setTimeout(function(){progressWrap.style.display='none'},1500);
            document.getElementById('vf-img-preview').style.display='block';
            document.getElementById('vf-img-preview-img').src=fullUrl;
            showToast('Rasm yuklandi!');
          }catch(ex){status.textContent='\u274C Xatolik';showToast('Xatolik',true)}
        } else {status.textContent='\u274C Xatolik: '+xhr.status;showToast('Yuklashda xatolik',true)}
      };
      xhr.onerror=function(){status.textContent='\u274C Tarmoq xatoligi';showToast('Tarmoq xatoligi',true)};
      xhr.send(fd);
    });
