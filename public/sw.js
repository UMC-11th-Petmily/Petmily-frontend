self.addEventListener("push", (event) => {
  let data = {};

  if (event.data) {
    try {
      data = event.data.json();
    } catch {
      data = {
        body: event.data.text(),
      };
    }
  }

  const title = data?.title ?? "Petmily";

  const options = {
    body: data?.body ?? "새로운 알림이 도착했습니다.",
    icon: "/icons/pwa-192.png",
    data: {
      url: data?.url ?? "/",
    },
  };

  event.waitUntil(self.registration.showNotification(title, options));
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  const targetUrl = new URL(
    event.notification.data?.url ?? "/",
    self.location.origin,
  );

  if (targetUrl.origin !== self.location.origin) {
    return;
  }

  event.waitUntil(
    (async () => {
      const windowClients = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });

      for (const client of windowClients) {
        if ("focus" in client) {
          const navigatedClient = await client.navigate(targetUrl.href);

          if (navigatedClient) {
            return navigatedClient.focus();
          }
        }
      }

      return self.clients.openWindow(targetUrl.href);
    })(),
  );
});
