import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import type {
  AuthenticationResponseJSON,
  RegistrationResponseJSON,
} from "@simplewebauthn/server";

import { authEnv } from "@/lib/auth/env";

export async function generatePasskeyRegistrationOptions(input: {
  userId: string;
  email: string;
  existingCredentialIds: string[];
}) {
  return generateRegistrationOptions({
    rpID: authEnv.rpId,
    rpName: "Shturman",
    userName: input.email,
    userID: new TextEncoder().encode(input.userId),
    timeout: 60_000,
    attestationType: "none",
    excludeCredentials: input.existingCredentialIds.map((id) => ({
      id,
    })),
    authenticatorSelection: {
      residentKey: "preferred",
      userVerification: "preferred",
    },
  });
}

export async function generatePasskeyAuthenticationOptions(input: {
  credentialIds: string[];
}) {
  return generateAuthenticationOptions({
    rpID: authEnv.rpId,
    timeout: 60_000,
    userVerification: "preferred",
    allowCredentials: input.credentialIds.map((id) => ({
      id,
    })),
  });
}

export async function verifyPasskeyRegistration(input: {
  response: RegistrationResponseJSON;
  expectedChallenge: string;
}) {
  return verifyRegistrationResponse({
    response: input.response,
    expectedChallenge: input.expectedChallenge,
    expectedRPID: authEnv.rpId,
    expectedOrigin: authEnv.rpOrigin,
    requireUserVerification: false,
  });
}

export async function verifyPasskeyAuthentication(input: {
  response: AuthenticationResponseJSON;
  expectedChallenge: string;
  credentialId: string;
  credentialPublicKey: string;
  counter: number;
}) {
  return verifyAuthenticationResponse({
    response: input.response,
    expectedChallenge: input.expectedChallenge,
    expectedRPID: authEnv.rpId,
    expectedOrigin: authEnv.rpOrigin,
    credential: {
      id: input.credentialId,
      publicKey: Buffer.from(input.credentialPublicKey, "base64"),
      counter: input.counter,
      transports: [],
    },
  });
}
