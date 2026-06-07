import { useAuth } from '../auth/AuthContext';

export default function LoginPage() {
  const { login } = useAuth();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-gradient-to-br from-brand-50 via-white to-orange-50 px-4">
      <div className="w-full max-w-md text-center">
        <div className="mb-6 text-7xl">🍔</div>
        <h1 className="text-4xl font-extrabold tracking-tight text-gray-900">
          Quick<span className="text-brand-500">Bite</span>
        </h1>
        <p className="mt-3 text-lg text-gray-500">
          Food delivery at the speed of light.
        </p>

        <div className="mt-10 card p-8">
          <h2 className="text-xl font-bold text-gray-900">Welcome back</h2>
          <p className="mt-1.5 text-sm text-gray-500">
            Sign in with your QuickBite account to start ordering.
          </p>

          <button onClick={login} className="btn-primary mt-6 w-full justify-center py-3 text-base">
            Sign in with Keycloak
          </button>

          <p className="mt-4 text-xs text-gray-400">
            Demo credentials: <strong>raul</strong> / <strong>password</strong>
          </p>
        </div>

        <div className="mt-8 flex justify-center gap-8 text-sm text-gray-400">
          <span>🚀 Instant ordering</span>
          <span>💳 Secure payments</span>
          <span>🛵 Live tracking</span>
        </div>
      </div>
    </div>
  );
}
