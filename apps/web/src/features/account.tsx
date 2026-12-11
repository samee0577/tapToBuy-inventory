import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';

import { changePasswordSchema } from '@inventory/shared';

import {
  BigButton,
  BigLink,
  Card,
  ErrorText,
  FieldLabel,
  Option,
  PageTitle,
  Screen,
  TextInput,
} from '@/components/kit';
import { toast } from '@/components/ui/toast';
import { errorMessage, useChangePassword } from '@/hooks/use-api';
import { useAuth, useSignIn } from '@/hooks/use-auth';
import { useTheme, type ThemeChoice } from '@/hooks/use-theme';

const THEMES: { value: ThemeChoice; label: string }[] = [
  { value: 'system', label: 'Auto' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

/** Auto, Light or Dark. On Me for staff, and its own page under More for the owner. */
function ThemePicker() {
  const [theme, setTheme] = useTheme();
  return (
    <>
      <div className="mt-2 grid grid-cols-3 gap-2">
        {THEMES.map((option) => (
          <Option
            key={option.value}
            selected={theme === option.value}
            onClick={() => setTheme(option.value)}
            label={option.label}
          />
        ))}
      </div>
      <p className="mt-1.5 text-sm text-muted-foreground">Auto follows your phone's setting.</p>
    </>
  );
}

export function AppearancePage() {
  return (
    <Screen>
      <PageTitle title="Appearance" back={{ to: '/more', label: 'More' }} />
      <ThemePicker />
    </Screen>
  );
}

/* -------------------------------------------------------------------------- */
/* Me: both roles                                                               */
/* -------------------------------------------------------------------------- */

export function MePage() {
  const { user, isAdmin, signOut } = useAuth();
  const change = useChangePassword();
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [problem, setProblem] = useState<string | null>(null);

  function save() {
    const parsed = changePasswordSchema.safeParse({ currentPassword: current, newPassword: next });
    if (!parsed.success) {
      setProblem(parsed.error.issues[0]?.message ?? 'Check the password.');
      return;
    }
    setProblem(null);
    change.mutate(parsed.data, {
      onSuccess: () => {
        setCurrent('');
        setNext('');
        toast.add({ title: 'Password changed', type: 'success', timeout: 2500 });
      },
    });
  }

  if (!user) return null;

  return (
    <Screen>
      <PageTitle
        title={isAdmin ? 'My account' : 'Me'}
        back={isAdmin ? { to: '/more', label: 'More' } : undefined}
      />
      <Card>
        <p className="text-[17px] font-semibold">{user.name}</p>
        <p className="text-[15px] text-muted-foreground">
          {user.email} · {isAdmin ? 'Owner' : 'Staff'}
        </p>
      </Card>

      {/* The owner finds this under More; staff have no More tab, so it lives here. */}
      {isAdmin ? null : (
        <>
          <h2 className="mt-6 text-lg font-bold">Appearance</h2>
          <ThemePicker />
        </>
      )}

      <h2 className="mt-6 text-lg font-bold">Change password</h2>
      {user.mustChangePassword ? (
        <p className="mt-1 text-[15px] text-muted-foreground">
          You are using a temporary password. Pick your own now.
        </p>
      ) : null}
      <FieldLabel htmlFor="current-password">Current password</FieldLabel>
      <TextInput
        id="current-password"
        type="password"
        autoComplete="current-password"
        value={current}
        onChange={(event) => setCurrent(event.target.value)}
      />
      <FieldLabel htmlFor="new-password">New password</FieldLabel>
      <TextInput
        id="new-password"
        type="password"
        autoComplete="new-password"
        value={next}
        onChange={(event) => setNext(event.target.value)}
      />
      <p className="mt-1.5 text-sm text-muted-foreground">
        At least 10 letters, with a capital letter and a number.
      </p>
      <ErrorText>{problem ?? (change.isError ? errorMessage(change.error) : null)}</ErrorText>
      <BigButton
        className="mt-4"
        busy={change.isPending}
        disabled={!current || !next}
        onClick={save}
      >
        Change password
      </BigButton>

      <BigButton variant="outline" className="mt-10" onClick={() => void signOut()}>
        Sign out
      </BigButton>
    </Screen>
  );
}

/* -------------------------------------------------------------------------- */
/* Sign in                                                                      */
/* -------------------------------------------------------------------------- */

const OAUTH_ERRORS: Record<string, string> = {
  oauth_cancelled: 'Google sign-in was cancelled. Nothing has changed.',
  oauth_failed: 'Google sign-in failed. Try again, or sign in with your password.',
};

/**
 * The Google callback sends the browser back to /login?error=..., so this page has
 * to read that and show it once, then clear it from the address bar.
 */
export function LoginPage() {
  const { user, isLoading } = useAuth();
  const signIn = useSignIn();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const from = (location.state as { from?: string } | null)?.from ?? '/';
  const [oauthError] = useState(() => searchParams.get('error'));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  useEffect(() => {
    if (searchParams.has('error')) setSearchParams({}, { replace: true });
  }, [searchParams, setSearchParams]);

  useEffect(() => {
    if (!isLoading && user) navigate(from, { replace: true });
  }, [from, isLoading, navigate, user]);

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center px-5 py-10">
      <h1 className="text-[32px] font-extrabold tracking-tight">tapToBuy</h1>
      <p className="mb-6 text-[17px] text-muted-foreground">Sign in to the shop</p>

      {oauthError && signIn.isIdle ? (
        <ErrorText>
          {OAUTH_ERRORS[oauthError] ?? 'Google sign-in did not finish. Please try again.'}
        </ErrorText>
      ) : null}

      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          signIn.mutate(
            { email: email.trim(), password },
            { onSuccess: () => navigate(from, { replace: true }) },
          );
        }}
      >
        <FieldLabel htmlFor="email">Email</FieldLabel>
        <TextInput
          id="email"
          type="email"
          inputMode="email"
          autoComplete="username"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
        />
        <FieldLabel htmlFor="password">Password</FieldLabel>
        <TextInput
          id="password"
          type="password"
          autoComplete="current-password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
        />
        <ErrorText>{signIn.isError ? errorMessage(signIn.error) : null}</ErrorText>
        <BigButton
          type="submit"
          className="mt-6"
          busy={signIn.isPending}
          disabled={!email || !password}
        >
          Sign in
        </BigButton>
      </form>

      <div className="my-6 flex items-center gap-3 text-sm text-muted-foreground">
        <span className="h-px flex-1 bg-border" /> or <span className="h-px flex-1 bg-border" />
      </div>
      {/* A plain link: the API sets the session cookie on the redirect back. */}
      <a
        href="/api/auth/google"
        className="flex h-14 w-full items-center justify-center rounded-2xl border-[1.5px] text-[17px] font-semibold"
      >
        Continue with Google
      </a>
      <p className="mt-6 text-center text-sm text-muted-foreground">
        Forgot your password? Ask the owner to reset it.
      </p>
    </main>
  );
}

export function NotFoundPage() {
  return (
    <Screen className="pt-16 text-center">
      <h1 className="text-[28px] font-extrabold">Page not found</h1>
      <p className="mt-1 text-muted-foreground">This link does not go anywhere.</p>
      <div className="mx-auto mt-6 max-w-xs">
        <BigLink to="/">Go home</BigLink>
      </div>
    </Screen>
  );
}
