export type AuthMethod = "pwd" | "totp" | "passkey";

export type AuthSessionClaims = {
  sub: string;
  email: string;
  roles: string[];
  amr: AuthMethod[];
  jti: string;
};

export type TwoFactorClaims = {
  sub: string;
  email: string;
  roles: string[];
  amr: ["pwd"];
};

export type AuthUser = {
  id: string;
  email: string;
  fullName: string;
  avatarUrl: string | null;
  roles: string[];
  security: {
    twoFactorEnabled: boolean;
    passkeysCount: number;
  };
};

export type ApiError = {
  ok: false;
  code: string;
  message: string;
};

export type ApiSuccess<T> = {
  ok: true;
  data: T;
};
