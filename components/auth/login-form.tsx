"use client";

import { useState, useTransition } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { login } from "@/lib/actions/auth";

interface LoginErrors {
  email?: string;
  password?: string;
}

export function LoginForm({ nextPath }: { nextPath: string }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<LoginErrors>({});
  const [message, setMessage] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage(null);

    const nextErrors: LoginErrors = {};
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      nextErrors.email = "Email wajib diisi.";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErrors.email = "Format email tidak valid.";
    }
    if (!password) {
      nextErrors.password = "Password wajib diisi.";
    }

    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    const formData = new FormData(event.currentTarget);
    startTransition(async () => {
      const result = await login(formData);
      if (result.ok) {
        router.push(nextPath);
        router.refresh();
      } else {
        setMessage(result.message);
        setErrors({
          email: result.fieldErrors?.email,
          password: result.fieldErrors?.password,
        });
      }
    });
  }

  return (
    <div className="relative z-10 flex min-h-dvh items-center justify-center px-4 py-10 sm:px-6">
      <div className="w-full max-w-sm">
        <div className="flex flex-col items-center text-center">
          <Image
            src="/images/ismaya-farm-logo-hi.png"
            alt="Ismaya Farm Bandung"
            width={96}
            height={96}
            priority
            className="size-20 drop-shadow-[0_4px_16px_rgba(0,0,0,0.45)] sm:size-24"
          />
          <h1 className="mt-4 text-xl font-semibold tracking-tight text-white sm:text-2xl">
            Ismaya Farm Bandung
          </h1>
          <p className="mt-1 text-sm text-white/60">Sistem Manajemen</p>
        </div>

        <form
          onSubmit={handleSubmit}
          noValidate
          className="mt-7 flex flex-col gap-4 rounded-lg border border-white/10 bg-white/[0.06] p-5 backdrop-blur-sm sm:p-6"
        >
          {message ? (
            <p
              role="alert"
              className="rounded-md border border-red-400/30 bg-red-500/10 px-3 py-2 text-xs text-red-200"
            >
              {message}
            </p>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="login-email"
              className="text-xs font-medium text-white/80"
            >
              Email
            </label>
            <Input
              id="login-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="nama@ismaya.farm"
              value={email}
              disabled={pending}
              onChange={(event) => {
                setEmail(event.target.value);
                setErrors((current) => ({ ...current, email: undefined }));
              }}
              aria-invalid={errors.email ? true : undefined}
              aria-describedby={errors.email ? "login-email-error" : undefined}
              className={errors.email ? "ring-1 ring-red-400/70" : undefined}
            />
            {errors.email ? (
              <p
                id="login-email-error"
                role="alert"
                className="text-xs text-red-300"
              >
                {errors.email}
              </p>
            ) : null}
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              htmlFor="login-password"
              className="text-xs font-medium text-white/80"
            >
              Password
            </label>
            <Input
              id="login-password"
              name="password"
              type="password"
              autoComplete="current-password"
              placeholder="••••••••"
              value={password}
              disabled={pending}
              onChange={(event) => {
                setPassword(event.target.value);
                setErrors((current) => ({ ...current, password: undefined }));
              }}
              aria-invalid={errors.password ? true : undefined}
              aria-describedby={
                errors.password ? "login-password-error" : undefined
              }
              className={errors.password ? "ring-1 ring-red-400/70" : undefined}
            />
            {errors.password ? (
              <p
                id="login-password-error"
                role="alert"
                className="text-xs text-red-300"
              >
                {errors.password}
              </p>
            ) : null}
          </div>

          <Button type="submit" loading={pending} className="mt-1 w-full">
            Masuk
          </Button>
        </form>

        <p className="mt-5 text-center text-xs text-white/40">
          © 2026 Teknik Komputer · Universitas Pendidikan Indonesia
        </p>
      </div>
    </div>
  );
}
