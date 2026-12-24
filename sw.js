/* WAMEED service worker — online cache for mushaf pages + images.
   Cache-first for assets (immutable, versioned cache name);
   network-first for the page itself so updates arrive. */
var CACHE = 'wameed-assets-v108-s77-review';
var SHELL = ['index.html','manifest.webmanifest','assets/icon-192.png','assets/icon-512.png'];
self.addEventListener('install', function(e){
  e.waitUntil(caches.open(CACHE).then(function(cache){
    return Promise.all(SHELL.map(function(u){ return cache.add(u).catch(function(){}); }));
  }).then(function(){ return self.skipWaiting(); }));
});
self.addEventListener('activate', function(e){
  e.waitUntil(caches.keys().then(function(keys){
    var old = keys.filter(function(k){ return k !== CACHE && k.indexOf('wameed-assets-') === 0; });
    var junk = keys.filter(function(k){ return k !== CACHE && k.indexOf('wameed-assets-') !== 0 && k.indexOf('wameed-hq-audio') !== 0; });
    // migrate downloaded offline packs from old cache versions so updates never wipe them
    return caches.open(CACHE).then(function(target){
      return Promise.all(old.map(function(k){
        return caches.open(k).then(function(src){
          return src.keys().then(function(reqs){
            return Promise.all(reqs.map(function(req){
              return target.match(req).then(function(hit){
                if(hit) return null;
                return src.match(req).then(function(res){ if(res) return target.put(req, res); });
              }).catch(function(){});
            }));
          });
        }).then(function(){ return caches.delete(k); });
      }));
    }).then(function(){ return Promise.all(junk.map(function(k){ return caches.delete(k); })); });
  }).then(function(){ return self.clients.claim(); }));
});
self.addEventListener('fetch', function(e){
  var url = new URL(e.request.url);
  if(e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  var isAsset = url.pathname.indexOf('/assets/') !== -1;
  if(isAsset){
    e.respondWith(caches.open(CACHE).then(function(cache){
      return cache.match(e.request).then(function(hit){
        if(hit) return hit;
        return fetch(e.request).then(function(res){
          if(res && res.ok) cache.put(e.request, res.clone());
          return res;
        });
      });
    }));
  } else if(e.request.mode === 'navigate'){
    e.respondWith(fetch(e.request).catch(function(){
      return caches.match('index.html');
    }));
  }
});

self.addEventListener('notificationclick', function(e){
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || './#/home';
  e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(function(list){
    for(var i=0;i<list.length;i++){ if('focus' in list[i]){ list[i].navigate(url); return list[i].focus(); } }
    return clients.openWindow(url);
  }));
});
self.addEventListener('message', function(e){
  if(e.data && e.data.type === 'wameed-notify'){
    self.registration.showNotification(e.data.title || 'وميض ✨', {
      body: e.data.body || '', icon: 'assets/icon-192.png', badge: 'assets/icon-192.png',
      dir: 'rtl', lang: 'ar', data: {url: './#/home'}
    });
  }
});
