import { useEffect, useState } from "react";

export function PushTest() {
  const [message, setMessage] = useState("");
  const [registration, setRegistration] =
    useState<ServiceWorkerRegistration | null>(null);

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      void navigator.serviceWorker.ready.then(setRegistration);
    }
  }, []);
  const handleNotification = async () => {
    if (!("Notification" in window) || !("serviceWorker" in navigator)) {
      setMessage("알림을 지원하지 않는 환경입니다.");
      return;
    }

    try {
      const permission = await Notification.requestPermission();

      if (permission !== "granted") {
        setMessage(`알림 권한 상태: ${permission}`);
        return;
      }

      const registration = await navigator.serviceWorker.ready;

      await registration.showNotification("Petmily 🐾", {
        body: "돌봄 요청이 도착했습니다!",
        icon: "/icons/pwa-192.png",
        data: {
          url: "/care",
        },
      });

      setMessage("알림 표시 요청 성공");
    } catch (error) {
      console.error("알림 테스트 실패", error);
      setMessage("알림 테스트 실패");
    }
  };
  const handleSubscribe = async () => {
    if (!registration || !("PushManager" in window)) {
      setMessage("푸시를 지원하지 않는 환경입니다.");
      return;
    }

    if (Notification.permission !== "granted") {
      setMessage("먼저 알림 권한을 허용해 주세요.");
      return;
    }

    const publicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY;

    if (!publicKey) {
      setMessage("VAPID 공개키가 설정되지 않았습니다.");
      return;
    }

    try {
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: publicKey,
      });

      const data = subscription.toJSON();

      console.table({
        endpoint: Boolean(data.endpoint),
        p256dh: Boolean(data.keys?.p256dh),
        auth: Boolean(data.keys?.auth),
      });

      setMessage("푸시 구독 성공");
    } catch (error) {
      console.error("푸시 구독 실패", error);

      setMessage(
        error instanceof Error
          ? `푸시 구독 실패: ${error.message}`
          : "푸시 구독 실패",
      );
    }
  };
  return (
    <section className="mt-6">
      <div className="flex gap-3">
        <button
          type="button"
          onClick={handleNotification}
          className="rounded-lg bg-blue-500 px-4 py-2 text-white"
        >
          알림 테스트
        </button>

        <button
          type="button"
          onClick={handleSubscribe}
          disabled={!registration}
          className="rounded-lg bg-green-500 px-4 py-2 text-white disabled:opacity-50"
        >
          푸시 구독
        </button>
      </div>

      <p className="mt-2">{message}</p>
    </section>
  );
}
