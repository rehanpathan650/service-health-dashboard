"use client";

import { useRef } from "react";

interface LoginFormProps {
  /** Page to open after signing in. */
  next: string;
  failed: boolean;
  /** The public demo login, or null when a private password is set. */
  demo: { username: string; password: string } | null;
}

export function LoginForm({ next, failed, demo }: LoginFormProps) {
  const username = useRef<HTMLInputElement>(null);
  const password = useRef<HTMLInputElement>(null);

  function fillIn() {
    if (!demo || !username.current || !password.current) return;
    username.current.value = demo.username;
    password.current.value = demo.password;
  }

  return (
    <form method="post" action="/api/login" className="mt-6 space-y-4">
      <input type="hidden" name="next" value={next} />
      {failed && (
        <p role="alert" className="rounded-md bg-attention-soft px-3 py-2 text-sm text-attention">
          That username and password don&apos;t match. Try again.
        </p>
      )}

      <label className="block text-sm font-medium">
        Username
        <input
          ref={username}
          name="username"
          required
          autoComplete="username"
          autoCapitalize="none"
          className="control mt-1.5 font-normal"
        />
      </label>
      <label className="block text-sm font-medium">
        Password
        <input
          ref={password}
          name="password"
          type="password"
          required
          autoComplete="current-password"
          className="control mt-1.5 font-normal"
        />
      </label>
      <button
        type="submit"
        className="h-10 w-full rounded-md bg-accent px-4 text-sm font-medium text-white transition-colors hover:bg-accent-strong"
      >
        Sign in
      </button>

      {demo && (
        <div className="rounded-md border border-line bg-raised p-4 text-sm">
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-medium">Demo login</h2>
            <button type="button" onClick={fillIn} className="text-link">
              Fill in
            </button>
          </div>
          <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1">
            <dt className="text-muted">Username</dt>
            <dd className="font-medium select-all">{demo.username}</dd>
            <dt className="text-muted">Password</dt>
            <dd className="font-medium select-all">{demo.password}</dd>
          </dl>
        </div>
      )}
    </form>
  );
}
