import { useState, useEffect } from "react";

export const useNetworkStatus = () => {
  const [status, setStatus] = useState<string>(() => {
    return navigator.onLine ? "Online" : "Offline";
  });

  useEffect(() => {
    const update = () => {
      setStatus(navigator.onLine ? "Online" : "Offline");
    };

    window.addEventListener("online", update);
    window.addEventListener("offline", update);

    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  return status;
};
