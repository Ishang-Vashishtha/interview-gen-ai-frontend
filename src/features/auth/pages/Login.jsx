import { useEffect, useState } from "react";
import "../auth.form.scss";
import { useNavigate, Link } from "react-router";
import { useAuth } from "../hooks/useAuth";
import { wakeBackend } from "../services/auth.api";

const Login = () => {
  const { loading, error, setError, handleLogin, handleDemoLogin } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);

  useEffect(() => {
    setError(null);
    wakeBackend();
  }, [setError]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    const result = await handleLogin({ email, password });
    setSubmitting(false);
    if (result.success) {
      navigate("/");
    }
  };

  const handleDemoClick = async () => {
    setDemoLoading(true);
    const result = await handleDemoLogin();
    setDemoLoading(false);
    if (result.success) {
      navigate("/");
    }
  };

  if (loading) {
    return (
      <main>
        <h1>Loading.......</h1>
      </main>
    );
  }

  return (
    <main>
      <div className="form-container">
        <h1>Login</h1>
        {error && <div className="form-error">{error}</div>}
        <form onSubmit={handleSubmit}>
          <div className="input-group">
            <label htmlFor="email">Email</label>
            <input
              onChange={(e) => {
                setEmail(e.target.value);
              }}
              type="email"
              id="email"
              name="email"
              value={email}
              required
              placeholder="Enter an email address"
            />
          </div>
          <div className="input-group">
            <label htmlFor="password">Password</label>
            <input
              onChange={(e) => {
                setPassword(e.target.value);
              }}
              type="password"
              id="password"
              name="password"
              value={password}
              required
              placeholder="Password"
            />
          </div>
          <button
            className="button primary-button"
            disabled={submitting || demoLoading || loading}
          >
            {submitting ? "Signing in..." : "Login"}
          </button>
        </form>

        <div className="auth-divider">
          <span>OR</span>
        </div>

        <button
          type="button"
          className="demo-login-btn"
          onClick={handleDemoClick}
          disabled={submitting || demoLoading || loading}
        >
          {demoLoading ? (
            <span className="demo-login-btn__loading">
              <span className="btn-spinner" aria-hidden="true" />
              Loading Demo...
            </span>
          ) : (
            "Try Demo Account (No Signup)"
          )}
        </button>
        <p className="demo-hint">
          Explore in Restricted Mode without signing up.
        </p>

        <p>
          Don&apos;t have account ? <Link to={"/register"}>Register</Link>
        </p>
      </div>
    </main>
  );
};

export default Login;
