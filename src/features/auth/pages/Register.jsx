import { useEffect, useState } from "react";
import "../auth.form.scss";
import { Link, useNavigate } from "react-router";
import { useAuth } from "../hooks/useAuth";
import { wakeBackend } from "../services/auth.api";

const Register = () => {
  const {
    loading,
    error,
    setError,
    handleRegister,
    handleVerifyOtp,
    handleResendOtp,
  } = useAuth();
  const navigate = useNavigate();

  const [step, setStep] = useState("form"); // "form" | "otp"
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otpEmail, setOtpEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [infoMessage, setInfoMessage] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setError(null);
    wakeBackend();
  }, [setError]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((prev) => prev - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleSubmitDetails = async (e) => {
    e.preventDefault();
    setInfoMessage("");
    setSubmitting(true);
    const result = await handleRegister({ username, email, password });
    setSubmitting(false);

    if (!result.success) return;

    if (result.requiresVerification) {
      setOtpEmail(result.email || email.trim().toLowerCase());
      setOtp("");
      setCooldown(result.cooldownSeconds || 60);
      setInfoMessage(
        result.message || "We sent a 6-digit verification code to your email.",
      );
      setStep("otp");
    } else if (result.user) {
      navigate("/");
    }
  };

  const handleSubmitOtp = async (e) => {
    e.preventDefault();
    setInfoMessage("");
    setSubmitting(true);
    const result = await handleVerifyOtp({ email: otpEmail, otp });
    setSubmitting(false);
    if (result.success) {
      navigate("/");
    }
  };

  const handleResendClick = async () => {
    if (cooldown > 0 || submitting) return;
    setInfoMessage("");
    setSubmitting(true);
    const result = await handleResendOtp({ email: otpEmail });
    setSubmitting(false);
    if (result.success) {
      setCooldown(result.cooldownSeconds || 60);
      setInfoMessage(
        result.message || "A new verification code has been sent.",
      );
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
        <h1>{step === "otp" ? "Verify Email" : "Register"}</h1>
        {error && <div className="form-error">{error}</div>}
        {infoMessage && <div className="form-info">{infoMessage}</div>}

        {step === "form" ? (
          <form onSubmit={handleSubmitDetails}>
            <div className="input-group">
              <label htmlFor="username">Username</label>
              <input
                onChange={(e) => setUsername(e.target.value)}
                type="text"
                id="username"
                name="username"
                value={username}
                required
                placeholder="Enter a username"
              />
            </div>
            <div className="input-group">
              <label htmlFor="email">Email</label>
              <input
                onChange={(e) => setEmail(e.target.value)}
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
                onChange={(e) => setPassword(e.target.value)}
                type="password"
                id="password"
                name="password"
                value={password}
                minLength={6}
                required
                placeholder="Password (min 6 chars)"
              />
            </div>
            <button
              className="button primary-button"
              disabled={submitting || loading}
            >
              {submitting ? "Sending verification code..." : "Register"}
            </button>
          </form>
        ) : (
          <form onSubmit={handleSubmitOtp}>
            <p className="otp-subtitle">
              Enter the 6-digit code sent to <strong>{otpEmail}</strong>
            </p>
            <div className="input-group">
              <label htmlFor="otp">Verification Code</label>
              <input
                onChange={(e) =>
                  setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))
                }
                type="text"
                inputMode="numeric"
                pattern="\d{6}"
                maxLength={6}
                id="otp"
                name="otp"
                value={otp}
                required
                placeholder="6-digit OTP"
              />
            </div>
            <button
              className="button primary-button"
              disabled={submitting || otp.length !== 6}
            >
              {submitting ? "Verifying..." : "Verify & Create Account"}
            </button>
            <div className="otp-actions">
              <button
                type="button"
                className="otp-link-btn"
                onClick={handleResendClick}
                disabled={cooldown > 0 || submitting}
              >
                {cooldown > 0 ? `Resend code in ${cooldown}s` : "Resend OTP"}
              </button>
              <button
                type="button"
                className="otp-link-btn"
                onClick={() => {
                  setStep("form");
                  setError(null);
                  setInfoMessage("");
                }}
                disabled={submitting}
              >
                Change email
              </button>
            </div>
          </form>
        )}

        <p>
          Already have an account? <Link to={"/login"}>Login</Link>
        </p>
      </div>
    </main>
  );
};

export default Register;
