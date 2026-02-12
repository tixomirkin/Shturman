# Security & Auth

## Схема авторизации

- Базовый вход: `email + пароль`
- Access JWT хранится в `HttpOnly` cookie
- Refresh token хранится в `HttpOnly` cookie и в БД в hash-виде
- Для пользователей с включенным TOTP вход завершается на шаге `/auth/2fa`
- Passkeys можно использовать как отдельный безопасный способ входа

## JWT lifecycle

1. `POST /api/auth/sign-in` или passkey login
2. Выдача `access` + `refresh`
3. При истечении access — `POST /api/auth/refresh`
4. При logout — revoke refresh и очистка cookies

## 2FA (TOTP)

- `POST /api/auth/2fa/setup` — создание секрета, QR, backup codes
- `POST /api/auth/2fa/confirm` — подтверждение кода и активация 2FA
- `POST /api/auth/2fa/verify` — второй шаг входа
- `POST /api/auth/2fa/disable` — отключение 2FA после повторной проверки пароля

## Passkeys (WebAuthn)

- `POST /api/auth/passkeys/register/options`
- `POST /api/auth/passkeys/register/verify`
- `POST /api/auth/passkeys/login/options`
- `POST /api/auth/passkeys/login/verify`
- `GET /api/auth/passkeys`
- `DELETE /api/auth/passkeys/:id`

## Threat model (минимум v1)

- Защита cookie: `HttpOnly`, `SameSite=Lax`, `Secure` в non-dev
- Нормализация email (`trim + lower`)
- Rate limiting по email/IP (таблица `login_attempts`)
- Одноразовые challenge для WebAuthn с TTL
- Шифрование TOTP-секрета в БД

## Ограничения текущей версии

- Нет email verification
- Нет OAuth/Social login
- Нет SMS/email OTP
