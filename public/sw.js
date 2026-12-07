const CACHE_VERSION = 'v2';
const CACHE_NAME = `guardianai-cache-${CACHE_VERSION}`;
const ASSETS = [
  '/',
  '/index.html',
];

const DB_NAME = 'GuardianAIOfflineDB';
const STORE_NAME = 'incidents';

function openDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function performSosDispatchFromQueue() {
  try {
    const db = await openDB();
    const transaction = db.transaction(STORE_NAME, 'readonly');
    const store = transaction.objectStore(STORE_NAME);
    const incidents = await new Promise((resolve) => {
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve([]); // Fallback on error
    });

    for (const incident of incidents) {
      try {
        // 1. Post incident
        const res1 = await fetch("/api/incidents", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ incident }),
        });
        if (!res1.ok) throw new Error(`Failed to post incident: ${res1.status}`);

        // 2. Post FCM alert
        const res2 = await fetch("/api/fcm/send-emergency-alert", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(incident),
        });
        if (!res2.ok) throw new Error(`Failed to post FCM alert: ${res2.status}`);
        
        // Remove after success
        const deleteTransaction = db.transaction(STORE_NAME, 'readwrite');
        deleteTransaction.objectStore(STORE_NAME).delete(incident.id);
      } catch (e) {
        console.error("Background sync failed for incident:", incident.id, e);
      }
    }
  } catch (e) {
    console.error("Critical error in performSosDispatchFromQueue:", e);
  }
}

self.addEventListener('sync', (event) => {
  if (event.tag === 'sos-dispatch') {
    event.waitUntil(performSosDispatchFromQueue());
  }
});

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) {
    return;
  }

  // Network-first for navigation requests and index.html
  if (event.request.mode === 'navigate' || url.pathname === '/' || url.pathname === '/index.html') {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          const responseClone = response.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseClone);
          });
          return response;
        })
        .catch(() => caches.match(event.request).then((res) => res || caches.match('/index.html')))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request).then((response) => {
      return response || fetch(event.request).catch((err) => {
        console.error("Fetch failed in SW:", err);
        return new Response("Offline", { status: 503 });
      });
    })
  );
});
