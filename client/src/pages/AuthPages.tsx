import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { useAuth } from "../auth/auth-context";
import { Button } from "../components/Button";
import { Alert, ErrorAlert } from "../components/Feedback";
import { PasswordField, TextField } from "../components/Fields";
import { SampleResume } from "../components/SampleResume";

/** Where to go after logging in: the page the user asked for, if it is one of ours. */
function returnPath(state: unknown): string {
  const from = (state as { from?: unknown } | null)?.from;
  return typeof from === "string" && from.startsWith("/") && !from.startsWith("//")
    ? from
    : "/dashboard";
}

function AuthCard({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto grid max-w-5xl overflow-hidden rounded-4xl bg-white lg:grid-cols-2">
      <div className="p-6 sm:p-10 lg:p-12">
        <h1 className="text-3xl leading-tight font-semibold sm:text-4xl">{title}</h1>
        <div className="mt-8">{children}</div>
      </div>
      <div className="hidden overflow-hidden bg-panel px-12 pt-12 lg:block">
        <p className="text-2xl leading-snug font-semibold text-on-panel">
          Your resumes, job matches and saved AI writing are kept in your account.
        </p>
        <div className="mt-10 h-72">
          <SampleResume size="text-[14px]" />
        </div>
      </div>
    </div>
  );
}

function useSubmit(action: () => Promise<void>) {
  const [error, setError] = useState<unknown>();
  const [busy, setBusy] = useState(false);
  const submit = async (event: { preventDefault: () => void }) => {
    event.preventDefault();
    setBusy(true);
    setError(undefined);
    try {
      await action();
    } catch (failure) {
      setError(failure);
      setBusy(false);
    }
  };
  const alert = error !== undefined && <ErrorAlert error={error} />;
  return { submit, busy, alert };
}

export function LoginPage() {
  const { login, sessionExpired } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { submit, busy, alert } = useSubmit(async () => {
    await login(email, password);
    void navigate(returnPath(location.state), { replace: true });
  });

  return (
    <AuthCard title="Log in">
      <form onSubmit={submit} className="space-y-4" noValidate>
        {sessionExpired && !alert && (
          <Alert tone="info" title="Your session has ended. Please log in again." />
        )}
        {alert}
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
          }}
        />
        <PasswordField
          label="Password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
          }}
        />
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? "Logging in…" : "Log in"}
        </Button>
      </form>
      <p className="mt-6 text-slate-600">
        New here?{" "}
        <Link to="/register" className="font-semibold text-brand-700 underline">
          Create an account
        </Link>
      </p>
    </AuthCard>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const { submit, busy, alert } = useSubmit(async () => {
    await register(name, email, password);
    void navigate("/dashboard", { replace: true });
  });

  return (
    <AuthCard title="Create your account">
      <form onSubmit={submit} className="space-y-4" noValidate>
        {alert}
        <TextField
          label="Full name"
          autoComplete="name"
          required
          maxLength={80}
          value={name}
          onChange={(event) => {
            setName(event.target.value);
          }}
        />
        <TextField
          label="Email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => {
            setEmail(event.target.value);
          }}
        />
        <PasswordField
          label="Password"
          autoComplete="new-password"
          required
          hint="At least 8 characters. Avoid common passwords and your name or email."
          value={password}
          onChange={(event) => {
            setPassword(event.target.value);
          }}
        />
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? "Creating account…" : "Create account"}
        </Button>
      </form>
      <p className="mt-6 text-slate-600">
        Already have an account?{" "}
        <Link to="/login" className="font-semibold text-brand-700 underline">
          Log in
        </Link>
      </p>
    </AuthCard>
  );
}

export function NotFoundPage() {
  return (
    <div className="py-16 text-center">
      <h1 className="text-4xl font-semibold">Page not found</h1>
      <p className="mt-2 text-slate-600">The page you are looking for does not exist.</p>
      <Link to="/" className="mt-6 inline-block font-semibold text-brand-700 underline">
        Go to the home page
      </Link>
    </div>
  );
}
