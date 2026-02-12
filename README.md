# Shturman (Штурман)

Shturman — LMS-платформа для дистанционного обучения с фокусом на автоматизацию учебных процессов и интеграцию ИИ.

## Что уже реализовано

- Модульная схема БД на Drizzle ORM
- Роли: `learner`, `teacher`, `admin`
- Курсы, лекции (Markdown + файлы), тесты и попытки
- Авторизация на JWT (`HttpOnly cookies`)
- 2FA через TOTP
- Passkeys (WebAuthn) для усиленного входа
- Middleware-защита приватных страниц с редиректом на `/auth/sign-in`

## Технологии

- Next.js (App Router)
- TypeScript
- Tailwind CSS + shadcn/ui
- PostgreSQL
- Drizzle ORM
- JWT (`jose`)
- WebAuthn (`@simplewebauthn/server`, `@simplewebauthn/browser`)
- TOTP (`otplib`)

## Быстрый старт

1. Установка зависимостей:

```bash
pnpm install
```

2. Настройка окружения:

```bash
cp .env.example .env
```

3. Миграции:

```bash
pnpm db:generate
pnpm db:migrate
```

4. (Опционально) создать админа:

```bash
pnpm seed:admin
```

5. Запуск:

```bash
pnpm dev
```

## Команды

```bash
pnpm dev
pnpm lint
pnpm db:generate
pnpm db:migrate
pnpm db:studio
pnpm seed:admin
```

## Authentication & Security

- Access token: короткоживущий JWT в `__Host-shturman_access`
- Refresh token: ротация и хранение hash в `auth_refresh_tokens`
- 2FA: setup/confirm/verify через TOTP
- Passkeys: регистрация и вход по WebAuthn
- Неавторизованные пользователи перенаправляются на `/auth/sign-in`

## Структура

```text
src/
  app/
    api/auth/*               # auth endpoints
    auth/sign-in             # страница входа
    auth/2fa                 # подтверждение 2FA
    auth/security            # управление passkeys/2FA
  db/
    schema/
      auth.ts                # таблицы auth
      users.ts               # пользователи и роли
      ...
  lib/auth/                  # JWT/cookies/password/totp/passkeys/session
  hooks/
    use-current-user.ts
```

## Документация

- `/Users/tixomirkin/Documents/New project/new-project/docs/product.md`
- `/Users/tixomirkin/Documents/New project/new-project/docs/learning-flow.md`
- `/Users/tixomirkin/Documents/New project/new-project/docs/architecture.md`
- `/Users/tixomirkin/Documents/New project/new-project/docs/security-auth.md`
