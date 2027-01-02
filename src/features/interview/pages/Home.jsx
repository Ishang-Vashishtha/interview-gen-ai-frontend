import { useEffect, useState, useRef } from "react";
import "../style/home.scss";
import { useInterview } from "../hooks/useInterview.js";
import { useNavigate } from "react-router";
import { useAuth } from "../../auth/hooks/useAuth.js";

const MAX_JOB_DESCRIPTION_CHARS = 5000;
const MAX_SELF_DESCRIPTION_CHARS = 2500;
const MAX_RESUME_BYTES = 3 * 1024 * 1024; // 3MB
const MAX_RESUME_PAGES = 10;

const GENERATION_STEPS = [
  "Sanitizing inputs & parsing PDF resume...",
  "Scoring JD alignment & grounding skill gaps...",
  "Tailoring questions & 7-day preparation plan...",
];

const formatReportDate = (dateValue) => {
  const date = new Date(dateValue);
  const day = String(date.getDate()).padStart(2, "0");
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const year = date.getFullYear();

  return `${day}/${month}/${year}`;
};

const Home = () => {
  const {
    loading: interviewLoading,
    setError: setInterviewError,
    generateReport,
    getReports,
    loadSampleInput,
    reports,
  } = useInterview();
  const { user, loading: authLoading, handleLogout } = useAuth();
  const [jobDescription, setJobDescription] = useState("");
  const [selfDescription, setSelfDescription] = useState("");
  const [selectedResumeName, setSelectedResumeName] = useState("");
  const [selectedResumeFile, setSelectedResumeFile] = useState(null);
  const [validationError, setValidationError] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [isSampleLoading, setIsSampleLoading] = useState(false);
  const [generationStep, setGenerationStep] = useState(0);
  const [isRecentOpen, setIsRecentOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const resumeInputRef = useRef();

  const navigate = useNavigate();

  useEffect(() => {
    setInterviewError(null);
    getReports();
  }, [getReports, setInterviewError]);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const media = window.matchMedia("(max-width: 768px)");
    const handleViewportChange = (event) => {
      if (!event.matches) {
        setMobileMenuOpen(false);
      }
    };
    media.addEventListener("change", handleViewportChange);
    return () => media.removeEventListener("change", handleViewportChange);
  }, []);

  useEffect(() => {
    if (!isGenerating) {
      return;
    }

    const timer1 = setTimeout(() => setGenerationStep(1), 2500);
    const timer2 = setTimeout(() => setGenerationStep(2), 7000);
    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
    };
  }, [isGenerating]);

  const handleResumeSelection = (event) => {
    const file = event.target.files?.[0];
    setValidationError("");
    setInterviewError(null);

    if (!file) {
      setSelectedResumeName("");
      setSelectedResumeFile(null);
      return;
    }

    const isPdf =
      file.type === "application/pdf" ||
      file.name.toLowerCase().endsWith(".pdf");

    if (!isPdf) {
      setValidationError("Only PDF resume files are supported.");
      event.target.value = "";
      setSelectedResumeName("");
      setSelectedResumeFile(null);
      return;
    }

    if (file.size > MAX_RESUME_BYTES) {
      setValidationError("Resume file size must be 3MB or less.");
      event.target.value = "";
      setSelectedResumeName("");
      setSelectedResumeFile(null);
      return;
    }

    setSelectedResumeName(file.name);
    setSelectedResumeFile(file);
  };

  const handleClearResume = () => {
    if (resumeInputRef.current) {
      resumeInputRef.current.value = "";
    }
    setSelectedResumeName("");
    setSelectedResumeFile(null);
  };

  const handleGenerateReport = async () => {
    setValidationError("");
    setInterviewError(null);

    const trimmedJobDescription = jobDescription.trim();
    const trimmedSelfDescription = selfDescription.trim();
    const resumeFile =
      selectedResumeFile || resumeInputRef.current?.files?.[0] || null;

    if (!trimmedJobDescription) {
      setValidationError("Please enter the target job description.");
      return;
    }

    if (trimmedJobDescription.length > MAX_JOB_DESCRIPTION_CHARS) {
      setValidationError(
        `Job description must be ${MAX_JOB_DESCRIPTION_CHARS} characters or fewer.`,
      );
      return;
    }

    if (trimmedSelfDescription.length > MAX_SELF_DESCRIPTION_CHARS) {
      setValidationError(
        `Self-description must be ${MAX_SELF_DESCRIPTION_CHARS} characters or fewer.`,
      );
      return;
    }

    if (!resumeFile && !trimmedSelfDescription) {
      setValidationError(
        "Please upload a resume PDF or enter a quick self-description.",
      );
      return;
    }

    setGenerationStep(0);
    setIsGenerating(true);
    try {
      const data = await generateReport({
        jobDescription: trimmedJobDescription,
        selfDescription: trimmedSelfDescription,
        resumeFile,
      });

      if (data?._id) {
        navigate(`/interview/${data._id}`);
      }
    } finally {
      setIsGenerating(false);
      setGenerationStep(0);
    }
  };

  const handleLogoutClick = async () => {
    await handleLogout();
    navigate("/login", { replace: true });
  };

  const activeError = validationError;

  const renderRecentReports = (extraClass = "") => {
    if (interviewLoading && reports.length === 0) {
      return (
        <section className={`recent-reports ${extraClass}`}>
          <p className="reports-loading">
            Loading your recent interview plans...
          </p>
        </section>
      );
    }

    if (reports.length === 0) {
      return null;
    }

    return (
      <section className={`recent-reports ${extraClass}`}>
        <button
          type="button"
          className="recent-reports__toggle"
          onClick={() => setIsRecentOpen((prev) => !prev)}
          aria-expanded={isRecentOpen}
        >
          <span className="recent-reports__heading">
            <h2>My Recent Interview Plans</h2>
            <span className="recent-reports__count">{reports.length}</span>
          </span>
          <span
            className={`recent-reports__chevron ${isRecentOpen ? "recent-reports__chevron--open" : ""}`}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </span>
        </button>
        {isRecentOpen && (
          <ul className="reports-list">
            {reports.map((report) => (
              <li
                key={report._id}
                className="report-item"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate(`/interview/${report._id}`);
                }}
              >
                <h3>
                  {report.title || "Untitled Position"}
                  {report.isSampleSeed && (
                    <span className="report-sample-badge">Sample</span>
                  )}
                </h3>
                <p className="report-meta">
                  Generated on {formatReportDate(report.createdAt)}
                </p>
                <p
                  className={`match-score ${report.matchScore >= 80 ? "score--high" : report.matchScore >= 60 ? "score--mid" : "score--low"}`}
                >
                  Match Score: {report.matchScore}%
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    );
  };

  if (isGenerating) {
    return (
      <main className="loading-screen">
        <div className="progress-card">
          <div className="progress-spinner" aria-hidden="true" />
          <h1>Building Your Interview Strategy</h1>
          <p className="progress-card__subtitle">
            Please keep this tab open while we analyze your profile against the
            job description.
          </p>
          <ul className="progress-steps">
            {GENERATION_STEPS.map((label, index) => {
              const status =
                index < generationStep
                  ? "done"
                  : index === generationStep
                    ? "active"
                    : "pending";
              return (
                <li key={label} className={`progress-step progress-step--${status}`}>
                  <span className="progress-step__dot" />
                  <span>{label}</span>
                </li>
              );
            })}
          </ul>
        </div>
      </main>
    );
  }

  return (
    <div className="home-page">
      {/* Page Header */}
      <header className="page-header">
        <div className="page-header__mobile-bar">
          <button
            type="button"
            className="mobile-menu-btn"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open menu"
            aria-expanded={mobileMenuOpen}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          </button>
          <span className="page-header__mobile-brand">Interview Master</span>
        </div>

        <div className="page-header__content">
          <h1>
            Create Your Custom <span className="highlight">Interview Plan</span>
          </h1>
          <p>
            Let our AI analyze the job requirements and your unique profile to
            build a grounded 7-day strategy.
          </p>
        </div>

        <div className="page-header__actions">
          {user?.username ? (
            <span className="page-header__user">
              Signed in as {user.username}
              {user.isDemo ? <em className="demo-pill">Demo</em> : null}
            </span>
          ) : null}
          <button
            type="button"
            className="logout-btn"
            onClick={handleLogoutClick}
            disabled={authLoading}
          >
            Logout
          </button>
        </div>
      </header>

      {mobileMenuOpen && (
        <div
          className="mobile-drawer-backdrop"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="mobile-drawer"
            role="dialog"
            aria-modal="true"
            aria-label="Navigation Menu"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="mobile-drawer__header">
              <h3>Menu</h3>
              <button
                type="button"
                className="mobile-drawer__close"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Close menu"
              >
                &times;
              </button>
            </div>

            <div className="mobile-drawer__account">
              {user?.username ? (
                <span className="page-header__user">
                  Signed in as {user.username}
                  {user.isDemo ? <em className="demo-pill">Demo</em> : null}
                </span>
              ) : null}
              <button
                type="button"
                className="logout-btn"
                onClick={handleLogoutClick}
                disabled={authLoading}
              >
                Logout
              </button>
            </div>

            <div className="mobile-drawer__body">
              {renderRecentReports("recent-reports--drawer")}
            </div>
          </aside>
        </div>
      )}

      {user?.isDemo && (
        <div className="demo-banner">
          <strong>Demo Mode Active:</strong> Restricted Mode
        </div>
      )}

      {/* Main Card */}
      <div className="interview-card">
        <div className="interview-card__body">
          {/* Left Panel - Job Description */}
          <div className="panel panel--left">
            <div className="panel__header">
              <span className="panel__icon">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <rect x="2" y="7" width="20" height="14" rx="2" ry="2" />
                  <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
                </svg>
              </span>
              <h2>Target Job Description</h2>
              <span className="badge badge--required">Required</span>
            </div>
            <textarea
              value={jobDescription}
              onChange={(e) => {
                setJobDescription(e.target.value);
                if (validationError) setValidationError("");
              }}
              className="panel__textarea"
              placeholder={`Paste the full job description here...\ne.g. 'Senior Frontend Engineer at Google requires proficiency in React, TypeScript, and large-scale system design...'`}
              maxLength={MAX_JOB_DESCRIPTION_CHARS}
            />
            <div className="char-counter">
              {jobDescription.length} / {MAX_JOB_DESCRIPTION_CHARS} chars
            </div>
          </div>

          {/* Vertical Divider */}
          <div className="panel-divider" />

          {/* Right Panel - Profile */}
          <div className="panel panel--right">
            <div className="panel__header">
              <span className="panel__icon">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
              </span>
              <h2>Your Profile</h2>
            </div>

            {/* Upload Resume */}
            <div className="upload-section">
              <div className="section-label-row">
                <label className="section-label">
                  Upload Resume
                  <span className="badge badge--best">Best Results</span>
                </label>
                {selectedResumeName && (
                  <button
                    type="button"
                    className="clear-file-btn"
                    onClick={handleClearResume}
                  >
                    Clear file
                  </button>
                )}
              </div>
              <label
                className={`dropzone ${selectedResumeName ? "dropzone--selected" : ""}`}
                htmlFor="resume"
              >
                <span className="dropzone__icon">
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    width="22"
                    height="22"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <polyline points="16 16 12 12 8 16" />
                    <line x1="12" y1="12" x2="12" y2="21" />
                    <path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3" />
                  </svg>
                </span>
                {selectedResumeName ? (
                  <p className="dropzone__filename" title={selectedResumeName}>
                    {selectedResumeName}
                  </p>
                ) : (
                  <div className="dropzone__text">
                    <p className="dropzone__title">
                      Click to upload or drag &amp; drop
                    </p>
                    <p className="dropzone__subtitle">
                      PDF only (Max 3MB, {MAX_RESUME_PAGES} pages)
                    </p>
                  </div>
                )}
                <input
                  ref={resumeInputRef}
                  hidden
                  type="file"
                  id="resume"
                  name="resume"
                  accept=".pdf,application/pdf"
                  onChange={handleResumeSelection}
                />
              </label>
            </div>

            {/* OR Divider */}
            <div className="or-divider">
              <span>OR</span>
            </div>

            {/* Quick Self-Description */}
            <div className="self-description">
              <div className="section-label-row">
                <label className="section-label" htmlFor="selfDescription">
                  Quick Self-Description
                </label>
                <span className="inline-counter">
                  {selfDescription.length} / {MAX_SELF_DESCRIPTION_CHARS}
                </span>
              </div>
              <textarea
                value={selfDescription}
                onChange={(e) => {
                  setSelfDescription(e.target.value);
                  if (validationError) setValidationError("");
                }}
                id="selfDescription"
                name="selfDescription"
                maxLength={MAX_SELF_DESCRIPTION_CHARS}
                className="panel__textarea panel__textarea--short"
                placeholder="Briefly describe your experience, key skills, and years of experience if you don't have a resume handy..."
              />
            </div>

            {/* Privacy & Retention Notice */}
            <div className="info-box">
              <span className="info-box__icon">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="currentColor"
                >
                  <circle cx="12" cy="12" r="10" />
                  <line
                    x1="12"
                    y1="8"
                    x2="12"
                    y2="12"
                    stroke="#1a1f27"
                    strokeWidth="2"
                  />
                  <line
                    x1="12"
                    y1="16"
                    x2="12.01"
                    y2="16"
                    stroke="#1a1f27"
                    strokeWidth="2"
                  />
                </svg>
              </span>
              <p>
                <strong>Privacy:</strong> Inputs are processed by Gemini and
                saved to your account; delete anytime.
              </p>
            </div>
          </div>
        </div>

        {activeError && <div className="card-error">{activeError}</div>}

        {/* Card Footer */}
        <div className="interview-card__footer">
          <div className="footer-left">
            <span className="footer-info">
              AI-Powered Grounded Analysis &bull; 7-Day Plan
            </span>
            {user?.isDemo && (
              <button
                type="button"
                className="sample-btn"
                disabled={isSampleLoading || interviewLoading}
                onClick={async () => {
                  setValidationError("");
                  setInterviewError(null);
                  setIsSampleLoading(true);
                  const sample = await loadSampleInput();
                  setIsSampleLoading(false);
                  if (sample) {
                    setJobDescription(sample.jobDescription || "");
                    setSelfDescription(sample.selfDescription || "");
                    handleClearResume();
                  }
                }}
              >
                {isSampleLoading
                  ? "Loading Sample..."
                  : "Load Sample JD & Profile"}
              </button>
            )}
          </div>
          <button
            type="button"
            onClick={handleGenerateReport}
            className="generate-btn"
            disabled={interviewLoading}
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="currentColor"
            >
              <path d="M12 2l2.4 7.4H22l-6.2 4.5 2.4 7.4L12 17l-6.2 4.3 2.4-7.4L2 9.4h7.6z" />
            </svg>
            Generate My Interview Strategy
          </button>
        </div>
      </div>

      {/* Recent Reports List (Desktop) */}
      {renderRecentReports("recent-reports--desktop")}

      {/* Page Footer */}
      <footer className="page-footer">
        <a href="#">Privacy Policy</a>
        <a href="#">Terms of Service</a>
        <a href="#">Help Center</a>
      </footer>
    </div>
  );
};

export default Home;
