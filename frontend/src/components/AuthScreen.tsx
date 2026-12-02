import { useState, FormEvent } from 'react';

interface AuthScreenProps {
  onAuth: (username: string) => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onAuth }) => {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({ username: '', password: '' });
  const [loading, setLoading] = useState(false);

  const validate = () => {
    let valid = true;
    const errors = { username: '', password: '' };
    if (username.length < 3) {
      errors.username = 'Enter at least 3 characters.';
      valid = false;
    }
    if (password.length < 6) {
      errors.password = 'Enter at least 6 characters.';
      valid = false;
    }
    setFieldErrors(errors);
    return valid;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);
    setError('');

    // Simulated auth delay
    await new Promise(resolve => setTimeout(resolve, 600));

    setLoading(false);
    onAuth(username);
  };

  const switchMode = () => {
    setMode(mode === 'login' ? 'register' : 'login');
    setError('');
    setFieldErrors({ username: '', password: '' });
  };

  return (
    <div className="max-w-md mx-auto">
      <div className="bg-white dark:bg-gray-800 rounded-xl shadow-sm border border-gray-200 dark:border-gray-700 p-6">
        <div className="flex mb-6 border-b border-gray-200 dark:border-gray-700">
          <button
            type="button"
            onClick={switchMode}
            className={`flex-1 py-2 px-4 font-medium text-sm ${
              mode === 'login'
                ? 'text-blue-600 dark:text-blue-400 border-b-2 border-blue-600'
                : 'text-gray-500 dark:text-gray-400'
            }`}
          >
            Log in
          </button>
          <button
            type="button"
            onClick={switchMode}
            className={`flex-1 py-2 px-4 font-medium text-sm ${
              mode === 'register'
                ? 'text-blue-600 dark:text-blue-400 border-b-2 border-blue-600'
                : 'text-gray-500 dark:text-gray-400'
            }`}
          >
            Register
          </button>
        </div>

        <h1 className="text-xl font-semibold mb-2">{mode === 'login' ? 'Log in' : 'Create your account'}</h1>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">
          Prototype: register any username (min 3 chars) and password (min 6 chars). Data resets on reload.
        </p>

        {error && (
          <div className="mb-4 p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg text-red-600 dark:text-red-400 text-sm" role="alert">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="mb-4">
            <label htmlFor="username" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Username
            </label>
            <input
              id="username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className={`w-full px-3 py-2 border rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 ${
                fieldErrors.username ? 'border-red-500' : 'border-gray-300 dark:border-gray-600'
              }`}
              aria-invalid={fieldErrors.username ? 'true' : 'false'}
              aria-describedby={fieldErrors.username ? 'username-error' : undefined}
              disabled={loading}
            />
            {fieldErrors.username && (
              <p id="username-error" className="mt-1 text-sm text-red-600 dark:text-red-400" role="alert">
                {fieldErrors.username}
              </p>
            )}
          </div>

          <div className="mb-6">
            <label htmlFor="password" className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Password
            </label>
            <input
              id="password"
              type="password"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`w-full px-3 py-2 border rounded-lg bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 ${
                fieldErrors.password ? 'border-red-500' : 'border-gray-300 dark:border-gray-600'
              }`}
              aria-invalid={fieldErrors.password ? 'true' : 'false'}
              aria-describedby={fieldErrors.password ? 'password-error' : undefined}
              disabled={loading}
            />
            {fieldErrors.password && (
              <p id="password-error" className="mt-1 text-sm text-red-600 dark:text-red-400" role="alert">
                {fieldErrors.password}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2 px-4 bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:ring-offset-2 dark:focus:ring-offset-gray-900 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {loading ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}
          </button>
        </form>
      </div>
    </div>
  );
};