/* WAMEED service worker — online cache for mushaf pages + images.
   S79: only true offline-pack media (quran-pages, img, icons, manifest)
   is migrated across cache versions and served cache-first. Code/data
   assets (python-worker.js, phrases.json, any .js/.json) are
   network-first so a fix is never masked by a stale cached copy;
   the cached copy is only an offline fallback. Page: network-first. */
var CACHE = 'wameed-assets-v115-s85';
var SHELL = ['index.html','manifest.webmanifest','assets/icon-192.png','assets/icon-512.png'];
function isPackMedia(pathname){
  return pathname.indexOf('/assets/quran-pages/') !== -1
      || pathname.indexOf('/assets/img/') !== -1
      || /\/assets\/icon-\d+\.png$/.test(pathname)
      || /\/manifest\.webmanifest$/.test(pathname);
}
function isCodeAsset(pathname){
  return /\.(js|json|webmanifest)$/.test(pathname);
}
self.addEventListener('install', function(e){
  e.waitUntil(caches.open(CACHE).then(function(cache){
    return Promise.all(SHELL.map(function(u){ return cache.add(u).catch(function(){}); }));
  }).then(function(){ return self.skipWaiting(); }));
});
self.addEventListener('activate', function(e){
  e.waitUntil(caches.keys().then(function(keys){
    var old = keys.filter(function(k){ return k !== CACHE && k.indexOf('wameed-assets-') === 0; });
    var junk = keys.filter(function(k){ return k !== CACHE && k.indexOf('wameed-assets-') !== 0 && k.indexOf('wameed-hq-audio') !== 0; });
    // migrate ONLY downloaded offline-pack media so updates never wipe
    // the mushaf/images, but stale code/data/shell never carries over
    return caches.open(CACHE).then(function(target){
      return Promise.all(old.map(function(k){
        return caches.open(k).then(function(src){
          return src.keys().then(function(reqs){
            return Promise.all(reqs.map(function(req){
              var pathname;
              try{ pathname = new URL(req.url).pathname; }catch(err){ return null; }
              if(!isPackMedia(pathname)) return null;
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
  if(isAsset && isCodeAsset(url.pathname)){
    // network-first: fresh code/data wins, cache is offline fallback only
    e.respondWith(caches.open(CACHE).then(function(cache){
      return fetch(e.request).then(function(res){
        if(res && res.ok) cache.put(e.request, res.clone());
        return res;
      }).catch(function(){ return cache.match(e.request); });
    }));
  } else if(isAsset){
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
    /* S82: startup was network-first for a 7MB page on every open.
       Race network vs 900ms: fast network wins (fresh), slow network
       serves cached shell instantly and updates cache in background. */
    var net=fetch(e.request);
    /* Keep the worker alive until the background cache update lands,
       even when the cached shell wins the race below. */
    e.waitUntil(net.then(function(res){
      if(res&&res.ok)return caches.open(CACHE).then(function(cache){return cache.put('index.html',res.clone());});
    }).catch(function(){}));
    e.respondWith(Promise.race([
      net,
      new Promise(function(resolve){setTimeout(function(){
        caches.match('index.html').then(function(hit){if(hit)resolve(hit);});
      },900);})
    ]).catch(function(){
      return caches.match('index.html').then(function(hit){
        return hit||new Response('<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>وميض</title><style>body{font-family:system-ui,sans-serif;background:#0b1e3a;color:#fff;display:grid;place-items:center;min-height:100vh;margin:0;padding:24px;text-align:center;line-height:1.8}</style><p>لا يوجد اتصال بالإنترنت الآن. افتح التطبيق مرة واحدة وأنت متصل ليُحفظ للعمل دون اتصال.</p>',{status:503,headers:{'Content-Type':'text/html; charset=utf-8'}});
      });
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

/* WAMEED S85: Real Web Push Notifications Handler */
self.addEventListener('push', function(e) {
  var data = {};
  try { data = e.data ? e.data.json() : {}; } catch (err) { data = { body: e.data ? e.data.text() : '' }; }
  var title = data.title || 'وميض ✨';
  var options = {
    body: data.body || 'حان وقت درسك اليومي للحفاظ على سلسلتك!',
    icon: data.icon || 'assets/icon-192.png',
    badge: data.badge || 'assets/icon-192.png',
    dir: 'rtl',
    lang: 'ar',
    vibrate: [120, 60, 120],
    tag: data.tag || 'wameed-push',
    data: { url: data.url || './#/home' }
  };
  e.waitUntil(self.registration.showNotification(title, options));
});