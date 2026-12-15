/**
 * Service worker for the web build.
 *
 * Its only job is letting the installed app open without a connection. Data
 * never touches it: everything lives in localStorage.
 *
 * - Navigations: network first, so a new deploy is picked up on the next
 *   launch; the cached shell is the fallback when offline.
 * - Same-origin assets: cache first. Expo hashes bundle file names, so a
 *   cached file never goes stale; a deploy simply references new names.
 */

const CACHE = 'gym-tracker-v1';
const SHELL = '/';

self.addEventListener('install', (event) => {
    event.waitUntil(caches.open(CACHE).then((cache) => cache.add(SHELL)));
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches
            .keys()
            .then((keys) => Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))))
            .then(() => self.clients.claim())
    );
});

self.addEventListener('fetch', (event) => {
    const request = event.request;
    if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

    if (request.mode === 'navigate') {
        event.respondWith(
            fetch(request)
                .then((response) => {
                    if (response.ok) {
                        const copy = response.clone();
                        caches.open(CACHE).then((cache) => cache.put(SHELL, copy));
                    }
                    return response;
                })
                .catch(() => caches.match(SHELL))
        );
        return;
    }

    event.respondWith(
        caches.match(request).then(
            (cached) =>
                cached ||
                fetch(request).then((response) => {
                    if (response.ok) {
                        const copy = response.clone();
                        caches.open(CACHE).then((cache) => cache.put(request, copy));
                    }
                    return response;
                })
        )
    );
});
