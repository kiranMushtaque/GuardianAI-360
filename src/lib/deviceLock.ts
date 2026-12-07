export type LockResultStatus = "ok" | "unsupported" | "cancelled" | "failed";

export interface LockResult {
  status: LockResultStatus;
  message?: string;
}

const getCredentialKey = (uid?: string | null): string => {
  return `guardianai_device_lock_cred_${uid || 'default'}`;
};

const base64UrlToBuffer = (base64url: string): Uint8Array => {
  const padding = '='.repeat((4 - (base64url.length % 4)) % 4);
  const base64 = (base64url + padding).replace(/-/g, '+').replace(/_/g, '/');
  const rawData = atob(base64);
  const outputArray = new Uint8Array(rawData.length);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
};

const bufferToBase64Url = (buffer: ArrayBuffer): string => {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

export const isDeviceLockSupported = async (): Promise<boolean> => {
  try {
    if (typeof window === "undefined" || !window.PublicKeyCredential) {
      return false;
    }
    const available = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
    return !!available;
  } catch {
    return false;
  }
};

export const enableDeviceLock = async (uid?: string | null): Promise<LockResult> => {
  try {
    const supported = await isDeviceLockSupported();
    if (!supported) {
      return { status: "unsupported", message: "Platform authenticator not supported on this device." };
    }

    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const userIdBytes = crypto.getRandomValues(new Uint8Array(16));
    const userName = uid || "guardianai_user";

    const publicKeyCredentialCreationOptions: PublicKeyCredentialCreationOptions = {
      challenge,
      rp: {
        name: "GuardianAI 360",
        id: window.location.hostname || "localhost",
      },
      user: {
        id: userIdBytes,
        name: userName,
        displayName: userName,
      },
      pubKeyCredParams: [
        { alg: -7, type: "public-key" },
        { alg: -257, type: "public-key" },
      ],
      authenticatorSelection: {
        authenticatorAttachment: "platform",
        userVerification: "required",
        residentKey: "preferred",
      },
      timeout: 60000,
      attestation: "none",
    };

    const credential = (await navigator.credentials.create({
      publicKey: publicKeyCredentialCreationOptions,
    })) as PublicKeyCredential;

    if (!credential) {
      return { status: "failed", message: "Failed to create device lock credential." };
    }

    const rawIdBase64Url = bufferToBase64Url(credential.rawId);
    localStorage.setItem(getCredentialKey(uid), rawIdBase64Url);

    return { status: "ok" };
  } catch (err: any) {
    if (err.name === "NotAllowedError" || err.name === "AbortError") {
      return { status: "cancelled", message: "Biometric authentication cancelled." };
    }
    return { status: "failed", message: err.message || "Device lock setup failed." };
  }
};

export const unlockDevice = async (uid?: string | null): Promise<LockResult> => {
  try {
    const storedCredId = localStorage.getItem(getCredentialKey(uid));
    if (!storedCredId) {
      return { status: "unsupported", message: "No device lock credential configured." };
    }

    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const credentialIdBuffer = base64UrlToBuffer(storedCredId);

    const publicKeyCredentialRequestOptions: PublicKeyCredentialRequestOptions = {
      challenge,
      allowCredentials: [
        {
          id: credentialIdBuffer,
          type: "public-key",
          transports: ["internal"],
        },
      ],
      userVerification: "required",
      timeout: 60000,
    };

    const assertion = (await navigator.credentials.get({
      publicKey: publicKeyCredentialRequestOptions,
    })) as PublicKeyCredential;

    if (!assertion) {
      return { status: "failed", message: "Authentication assertion failed." };
    }

    return { status: "ok" };
  } catch (err: any) {
    if (err.name === "NotAllowedError" || err.name === "AbortError") {
      return { status: "cancelled", message: "Authentication cancelled." };
    }
    return { status: "failed", message: err.message || "Unlock failed." };
  }
};

export const disableDeviceLock = async (uid?: string | null): Promise<LockResult> => {
  try {
    await unlockDevice(uid);
    localStorage.removeItem(getCredentialKey(uid));
    return { status: "ok" };
  } catch (err: any) {
    localStorage.removeItem(getCredentialKey(uid));
    return { status: "ok" };
  }
};

export const hasStoredDeviceLock = (uid?: string | null): boolean => {
  if (typeof window === "undefined") return false;
  return !!localStorage.getItem(getCredentialKey(uid));
};

export const isSupported = isDeviceLockSupported;
export const enableLock = enableDeviceLock;
export const unlock = unlockDevice;
export const disableLock = disableDeviceLock;
