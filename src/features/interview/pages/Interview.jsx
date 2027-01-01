import { useState, useEffect, useRef, useCallback } from "react";
import "../style/interview.scss";
import { useInterview } from "../hooks/useInterview.js";
import { useNavigate, useParams } from "react-router";
import { useAuth } from "../../auth/hooks/useAuth.js";
import { useToast } from "../../../components/toast/useToast.js";

const MAX_USER_ANSWER_CHARS = 2000;
const MAX_COACH_MESSAGE_CHARS = 1000;
const MAX_RESUME_REVISION_CHARS = 500;

function getSpeechRecognitionClass() {
  if (typeof window === "undefined") return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

const DEFAULT_COACH_PROMPTS = [
  "Give me a crisp 30-second pitch for this role.",
  "What are my top 3 priorities before this interview?",
  "What follow-up questions should I ask the interviewer?",
];

const SCORE_NAV_ITEM = {
  id: "score",
  label: "Match Score",
  icon: (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M12 6v6l4 2" />
    </svg>
  ),
};

const NAV_ITEMS = [
  {
    id: "technical",
    label: "Technical Questions",
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <polyline points="16 18 22 12 16 6" />
        <polyline points="8 6 2 12 8 18" />
      </svg>
    ),
  },
  {
    id: "behavioral",
    label: "Behavioral Questions",
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
      </svg>
    ),
  },
  {
    id: "roadmap",
    label: "Road Map",
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <polygon points="3 11 22 2 13 21 11 13 3 11" />
      </svg>
    ),
  },
];

const MAPPED_TYPE_LABELS = {
  gap: "Gap",
  resume_claim: "Resume Claim",
  jd_requirement: "JD Requirement",
};

const BREAKDOWN_LABELS = [
  { key: "skillsMatch", label: "Skills" },
  { key: "experienceMatch", label: "Experience" },
  { key: "projectRelevance", label: "Projects" },
  { key: "domainFit", label: "Domain Fit" },
];

const ChevronIcon = ({ open }) => (
  <svg
    className={`collapsible-chevron ${open ? "collapsible-chevron--open" : ""}`}
    xmlns="http://www.w3.org/2000/svg"
    width="15"
    height="15"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <polyline points="6 9 12 15 18 9" />
  </svg>
);

const INLINE_TOKEN_REGEX = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*)/g;

function renderInlineMarkdown(text) {
  if (!text) return null;
  const parts = text.split(INLINE_TOKEN_REGEX);
  return parts.map((part, idx) => {
    if (!part) return null;
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return <code key={idx}>{part.slice(1, -1)}</code>;
    }
    if (part.startsWith("*") && part.endsWith("*") && part.length > 2) {
      return <em key={idx}>{part.slice(1, -1)}</em>;
    }
    return part;
  });
}

const CoachMessageContent = ({ content, showCursor = false }) => {
  const lines = (content || "").replace(/\r\n?/g, "\n").split("\n");
  const blocks = [];
  let listType = null;
  let listItems = [];
  let paragraphLines = [];

  const flushList = () => {
    if (listItems.length > 0) {
      blocks.push({ type: listType, items: listItems });
      listType = null;
      listItems = [];
    }
  };

  const flushParagraph = () => {
    if (paragraphLines.length > 0) {
      blocks.push({ type: "p", lines: paragraphLines });
      paragraphLines = [];
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    const trimmed = line.trim();

    if (!trimmed) {
      flushList();
      flushParagraph();
      continue;
    }

    const headingMatch = trimmed.match(/^#{1,4}\s+(.*)$/);
    if (headingMatch) {
      flushList();
      flushParagraph();
      blocks.push({ type: "h4", text: headingMatch[1] });
      continue;
    }

    const ulMatch = trimmed.match(/^(?:\*|-|•)\s+(.*)$/);
    if (ulMatch) {
      flushParagraph();
      if (listType && listType !== "ul") flushList();
      listType = "ul";
      listItems.push(ulMatch[1]);
      continue;
    }

    const olMatch = trimmed.match(/^\d+\.\s+(.*)$/);
    if (olMatch) {
      flushParagraph();
      if (listType && listType !== "ol") flushList();
      listType = "ol";
      listItems.push(olMatch[1]);
      continue;
    }

    flushList();
    paragraphLines.push(trimmed);
  }

  flushList();
  flushParagraph();

  if (blocks.length === 0) {
    return (
      <div className="coach-msg__body">
        <p>
          {content}
          {showCursor && (
            <span className="coach-typing-cursor" aria-hidden="true" />
          )}
        </p>
      </div>
    );
  }

  return (
    <div className="coach-msg__body">
      {blocks.map((block, blockIdx) => {
        const isLastBlock = blockIdx === blocks.length - 1;
        const cursorNode =
          showCursor && isLastBlock ? (
            <span className="coach-typing-cursor" aria-hidden="true" />
          ) : null;

        if (block.type === "h4") {
          return (
            <h4 key={blockIdx}>
              {renderInlineMarkdown(block.text)}
              {cursorNode}
            </h4>
          );
        }

        if (block.type === "ul" || block.type === "ol") {
          const ListTag = block.type;
          return (
            <ListTag key={blockIdx}>
              {block.items.map((itemText, itemIdx) => (
                <li key={itemIdx}>
                  {renderInlineMarkdown(itemText)}
                  {itemIdx === block.items.length - 1 ? cursorNode : null}
                </li>
              ))}
            </ListTag>
          );
        }

        return (
          <p key={blockIdx}>
            {block.lines.map((pLine, lineIdx) => (
              <span key={lineIdx}>
                {lineIdx > 0 && <br />}
                {renderInlineMarkdown(pLine)}
              </span>
            ))}
            {cursorNode}
          </p>
        );
      })}
    </div>
  );
};

// ── Sub-components ────────────────────────────────────────────────────────────
const QuestionCard = ({
  item,
  index,
  questionType,
  isEvaluating,
  onEvaluate,
  onAskCoach,
}) => {
  const [open, setOpen] = useState(false);
  const [draftAnswer, setDraftAnswer] = useState(item.userAnswer || "");
  const [showOriginal, setShowOriginal] = useState(false);
  const [localError, setLocalError] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [interimSpeech, setInterimSpeech] = useState("");
  const cardRef = useRef(null);
  const recognitionRef = useRef(null);
  const speechSupported = Boolean(getSpeechRecognitionClass());
  const mappedLabel = MAPPED_TYPE_LABELS[item.mappedToType];
  const score = item.evaluation?.score;

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
    };
  }, []);

  const stopVoiceInput = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore if already stopped
      }
      recognitionRef.current = null;
    }
    setIsListening(false);
    setInterimSpeech("");
  };

  const handleToggleMic = () => {
    if (isListening) {
      stopVoiceInput();
      return;
    }

    const SpeechRecognition = getSpeechRecognitionClass();
    if (!SpeechRecognition) {
      setLocalError("Voice input is not supported in this browser.");
      return;
    }

    setLocalError("");
    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = "en-US";

    recognition.onresult = (event) => {
      let finalTranscript = "";
      let interimTranscript = "";

      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const transcript = event.results[i][0]?.transcript || "";
        if (event.results[i].isFinal) {
          finalTranscript += transcript;
        } else {
          interimTranscript += transcript;
        }
      }

      if (finalTranscript.trim()) {
        setDraftAnswer((prev) => {
          const separator =
            prev && !prev.endsWith(" ") && !prev.endsWith("\n") ? " " : "";
          return `${prev}${separator}${finalTranscript.trim()}`.slice(
            0,
            MAX_USER_ANSWER_CHARS,
          );
        });
      }
      setInterimSpeech(interimTranscript.trim());
    };

    recognition.onerror = (event) => {
      if (event.error === "not-allowed") {
        setLocalError("Microphone permission was denied.");
      } else if (event.error !== "aborted") {
        setLocalError("Voice recognition error—please try again.");
      }
      stopVoiceInput();
    };

    recognition.onend = () => {
      recognitionRef.current = null;
      setIsListening(false);
      setInterimSpeech("");
    };

    try {
      recognition.start();
      recognitionRef.current = recognition;
      setIsListening(true);
    } catch {
      setLocalError("Could not start microphone input.");
      stopVoiceInput();
    }
  };

  const displayedModelAnswer =
    showOriginal && item.originalAnswer ? item.originalAnswer : item.answer;

  const handleEvaluateClick = async () => {
    stopVoiceInput();
    const trimmed = draftAnswer.trim();
    if (!trimmed) {
      setLocalError("Write your answer before evaluating.");
      return;
    }
    setLocalError("");
    const result = await onEvaluate({
      questionType,
      questionIndex: index,
      userAnswer: trimmed,
    });
    if (result?.success) {
      setShowOriginal(false);
      requestAnimationFrame(() => {
        cardRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      });
    }
  };

  return (
    <div className="q-card" ref={cardRef}>
      <div
        className="q-card__header"
        onClick={() =>
          setOpen((prev) => {
            if (prev) stopVoiceInput();
            return !prev;
          })
        }
      >
        <span className="q-card__index">Q{index + 1}</span>
        <div className="q-card__title-wrap">
          <p className="q-card__question">{item.question}</p>
          <div className="q-card__badges">
            {item.mappedReference && (
              <span
                className={`q-card__mapped q-card__mapped--${item.mappedToType || "jd_requirement"}`}
              >
                {mappedLabel ? `${mappedLabel}: ` : ""}
                {item.mappedReference}
              </span>
            )}
            {typeof score === "number" && (
              <span
                className={`q-card__score-pill ${score >= 8 ? "q-card__score-pill--high" : score >= 5 ? "q-card__score-pill--mid" : "q-card__score-pill--low"}`}
              >
                Score: {score}/10
              </span>
            )}
          </div>
        </div>
        <span
          className={`q-card__chevron ${open ? "q-card__chevron--open" : ""}`}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="16"
            height="16"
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
      </div>

      {open && (
        <div className="q-card__body">
          <div className="q-card__section">
            <span className="q-card__tag q-card__tag--intention">
              Intention
            </span>
            <p>{item.intention}</p>
          </div>

          <div className="q-card__section">
            <div className="q-card__answer-head">
              <span className="q-card__tag q-card__tag--answer">
                {item.originalAnswer && !showOriginal
                  ? `Model Answer (Tailored to You${typeof score === "number" ? ` · ${score}/10` : ""})`
                  : item.originalAnswer
                    ? "Original Model Answer"
                    : "Model Answer"}
              </span>
              {item.originalAnswer && (
                <button
                  type="button"
                  className="q-card__toggle-btn"
                  onClick={() => setShowOriginal((prev) => !prev)}
                >
                  {showOriginal
                    ? "View Tailored Answer"
                    : "View Original Baseline"}
                </button>
              )}
            </div>
            <p>{displayedModelAnswer}</p>
          </div>

          {/* Practice My Answer Box */}
          <div className="q-card__practice">
            <div className="q-card__practice-head">
              <span className="q-card__tag q-card__tag--practice">
                My Answer
              </span>
              <div className="q-card__practice-meta">
                {speechSupported && (
                  <button
                    type="button"
                    className={`q-card__mic-btn ${isListening ? "q-card__mic-btn--active" : ""}`}
                    onClick={handleToggleMic}
                    disabled={isEvaluating}
                    title={
                      isListening
                        ? "Stop voice dictation"
                        : "Speak your answer using microphone"
                    }
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="13"
                      height="13"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" />
                      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                      <line x1="12" y1="19" x2="12" y2="23" />
                      <line x1="8" y1="23" x2="16" y2="23" />
                    </svg>
                    {isListening ? "Listening... Stop" : "Speak"}
                  </button>
                )}
                <span className="q-card__counter">
                  {draftAnswer.length} / {MAX_USER_ANSWER_CHARS}
                </span>
              </div>
            </div>
            {interimSpeech && (
              <p className="q-card__interim">Hearing: {interimSpeech}</p>
            )}
            <textarea
              value={draftAnswer}
              onChange={(e) => {
                setDraftAnswer(e.target.value);
                if (localError) setLocalError("");
              }}
              maxLength={MAX_USER_ANSWER_CHARS}
              className="q-card__textarea"
              placeholder="Write how you would answer this question in the interview..."
              rows={4}
            />
            {localError && <p className="q-card__error">{localError}</p>}
            <div className="q-card__practice-actions">
              <button
                type="button"
                className="q-card__eval-btn"
                onClick={handleEvaluateClick}
                disabled={isEvaluating}
              >
                {isEvaluating
                  ? "Evaluating..."
                  : item.evaluation
                    ? "Re-Evaluate My Answer"
                    : "Evaluate My Answer"}
              </button>
              <button
                type="button"
                className="q-card__coach-btn"
                onClick={() =>
                  onAskCoach({
                    type: questionType,
                    index,
                    label: `${questionType === "technical" ? "Technical" : "Behavioral"} Q${index + 1}`,
                    preview: item.question,
                  })
                }
              >
                Ask Coach
              </button>
            </div>

            {item.evaluation && (
              <div className="q-card__feedback">
                <div className="q-card__feedback-header">
                  <span>AI Evaluation Feedback</span>
                  <strong>{item.evaluation.score} / 10</strong>
                </div>
                {item.evaluation.strengths?.length > 0 && (
                  <div className="q-card__feedback-group">
                    <p className="q-card__feedback-label q-card__feedback-label--good">
                      What worked well
                    </p>
                    <ul>
                      {item.evaluation.strengths.map((point, idx) => (
                        <li key={idx}>{point}</li>
                      ))}
                    </ul>
                  </div>
                )}
                {item.evaluation.missingPoints?.length > 0 && (
                  <div className="q-card__feedback-group">
                    <p className="q-card__feedback-label q-card__feedback-label--miss">
                      What to add / strengthen
                    </p>
                    <ul>
                      {item.evaluation.missingPoints.map((point, idx) => (
                        <li key={idx}>{point}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

const RoadMapDay = ({ day, dayIndex, onToggleTask, onAskCoach }) => {
  const completedSet = new Set(day.completedTasks || []);
  const tasks = day.tasks || [];
  const isDayComplete =
    tasks.length > 0 && tasks.every((_, idx) => completedSet.has(idx));

  return (
    <div className={`roadmap-day ${isDayComplete ? "roadmap-day--done" : ""}`}>
      <span className="roadmap-day__dot" aria-hidden="true">
        {isDayComplete && (
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="11"
            height="11"
            viewBox="0 0 24 24"
            fill="none"
            stroke="#ffffff"
            strokeWidth="3.2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <polyline points="20 6 9 17 4 12" />
          </svg>
        )}
      </span>
      <div className="roadmap-day__header">
        <span className="roadmap-day__badge">
          Day {day.day}
          {isDayComplete ? " ✓" : ""}
        </span>
        <h3 className="roadmap-day__focus">{day.focus}</h3>
        {day.timeBudget && (
          <span className="roadmap-day__time">{day.timeBudget}</span>
        )}
        <button
          type="button"
          className="roadmap-day__coach-btn"
          onClick={() =>
            onAskCoach({
              type: "roadmap",
              index: dayIndex,
              label: `Day ${day.day}`,
              preview: day.focus,
            })
          }
        >
          Ask Coach
        </button>
      </div>
      {day.deliverable && (
        <p className="roadmap-day__deliverable">
          <strong>Deliverable:</strong> {day.deliverable}
        </p>
      )}
      <ul className="roadmap-day__tasks">
        {(day.tasks || []).map((task, i) => {
          const isChecked = completedSet.has(i);
          return (
            <li key={i}>
              <label
                className={`roadmap-task ${isChecked ? "roadmap-task--done" : ""}`}
              >
                <input
                  type="checkbox"
                  checked={isChecked}
                  onChange={(e) =>
                    onToggleTask({
                      day: day.day,
                      taskIndex: i,
                      completed: e.target.checked,
                    })
                  }
                />
                <span>{task}</span>
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

const MOBILE_MEDIA_QUERY = "(max-width: 900px)";

// ── Main Component ────────────────────────────────────────────────────────────
const Interview = () => {
  const [activeNav, setActiveNav] = useState(() =>
    typeof window !== "undefined" &&
    window.matchMedia(MOBILE_MEDIA_QUERY).matches
      ? "score"
      : "technical",
  );
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [selectedGap, setSelectedGap] = useState({ id: null, index: null });
  const [isBreakdownOpen, setIsBreakdownOpen] = useState(false);
  const [isSkillGapsOpen, setIsSkillGapsOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [evaluatingKey, setEvaluatingKey] = useState(null);
  const [coachOpen, setCoachOpen] = useState(false);
  const [pinnedCoachItem, setPinnedCoachItem] = useState(null);
  const [coachInput, setCoachInput] = useState("");
  const [coachLoading, setCoachLoading] = useState(false);
  const [streamingReply, setStreamingReply] = useState("");
  const [streamingContextLabel, setStreamingContextLabel] = useState("");
  const [coachSuggestions, setCoachSuggestions] = useState(
    DEFAULT_COACH_PROMPTS,
  );
  const [isSuggestionsOpen, setIsSuggestionsOpen] = useState(false);
  const [resumeModalOpen, setResumeModalOpen] = useState(false);
  const [resumeViewMode, setResumeViewMode] = useState("preview"); // "preview" | "latex"
  const [tailoredState, setTailoredState] = useState({
    id: null,
    data: null,
    latex: "",
  });
  const [resumeLoading, setResumeLoading] = useState(false);
  const [copiedLatex, setCopiedLatex] = useState(false);
  const [showRegenerateBox, setShowRegenerateBox] = useState(false);
  const [revisionInstructions, setRevisionInstructions] = useState("");
  const { showToast } = useToast();

  const coachEndRef = useRef(null);
  const streamBufferRef = useRef("");
  const streamTimerRef = useRef(null);
  const streamDonePayloadRef = useRef(null);
  const streamFinishedRef = useRef(false);

  const {
    report,
    getReportById,
    deleteReport,
    submitAnswerEvaluation,
    toggleRoadmapTask,
    streamCoachMessage,
    syncCoachMessages,
    resetCoachHistory,
    getTailoredResume,
    loading,
    error,
    getResumePdf,
    downloading,
  } = useInterview();
  const { loading: authLoading, user, handleLogout } = useAuth();
  const { interviewId } = useParams();
  const navigate = useNavigate();

  const stopTypewriterTimer = useCallback(() => {
    if (streamTimerRef.current) {
      clearInterval(streamTimerRef.current);
      streamTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    const media = window.matchMedia(MOBILE_MEDIA_QUERY);
    const handleViewportChange = (event) => {
      if (event.matches) {
        setActiveNav("score");
      } else {
        setMobileMenuOpen(false);
        setActiveNav((prev) => (prev === "score" ? "technical" : prev));
      }
    };
    media.addEventListener("change", handleViewportChange);
    return () => media.removeEventListener("change", handleViewportChange);
  }, []);

  useEffect(() => {
    if (interviewId) {
      getReportById(interviewId);
    }
  }, [getReportById, interviewId]);

  useEffect(() => {
    return () => stopTypewriterTimer();
  }, [stopTypewriterTimer]);

  useEffect(() => {
    if (coachOpen) {
      coachEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [coachOpen, report?.coachMessages?.length, streamingReply]);

  const selectedGapIndex =
    selectedGap.id === interviewId ? selectedGap.index : null;
  const tailoredData =
    tailoredState.id === interviewId ? tailoredState.data : null;
  const tailoredLatex =
    tailoredState.id === interviewId ? tailoredState.latex : "";

  const finalizeStreamIfReady = useCallback(() => {
    if (!streamFinishedRef.current || streamBufferRef.current.length > 0) {
      return;
    }

    stopTypewriterTimer();
    const donePayload = streamDonePayloadRef.current;
    streamDonePayloadRef.current = null;
    streamFinishedRef.current = false;

    setStreamingReply("");
    setStreamingContextLabel("");
    setCoachLoading(false);

    if (donePayload?.coachMessages) {
      syncCoachMessages(donePayload.coachMessages);
    }
    if (donePayload?.suggestedPrompts?.length > 0) {
      setCoachSuggestions(donePayload.suggestedPrompts);
    }
  }, [stopTypewriterTimer, syncCoachMessages]);

  const ensureTypewriterRunning = useCallback(() => {
    if (streamTimerRef.current) return;

    streamTimerRef.current = setInterval(() => {
      if (streamBufferRef.current.length > 0) {
        const match = streamBufferRef.current.match(/^\S+\s*/);
        const step = match ? match[0] : streamBufferRef.current.slice(0, 4);
        streamBufferRef.current = streamBufferRef.current.slice(step.length);
        setStreamingReply((prev) => prev + step);
      } else {
        finalizeStreamIfReady();
      }
    }, 22);
  }, [finalizeStreamIfReady]);

  const handleLogoutClick = async () => {
    await handleLogout();
    navigate("/login", { replace: true });
  };

  const handleDeleteReport = async () => {
    if (!interviewId) return;
    setIsDeleting(true);
    const deleted = await deleteReport(interviewId);
    setIsDeleting(false);
    if (deleted) {
      navigate("/", { replace: true });
    }
  };

  const handleEvaluateAnswer = async ({
    questionType,
    questionIndex,
    userAnswer,
  }) => {
    const key = `${questionType}-${questionIndex}`;
    setEvaluatingKey(key);
    const result = await submitAnswerEvaluation({
      interviewId,
      questionType,
      questionIndex,
      userAnswer,
    });
    setEvaluatingKey(null);
    return result;
  };

  const handleToggleRoadmapTask = ({ day, taskIndex, completed }) => {
    if (!interviewId) return;
    toggleRoadmapTask({ interviewId, day, taskIndex, completed });
  };

  const handleOpenCoachWithItem = (itemInfo) => {
    setPinnedCoachItem(itemInfo);
    setCoachOpen(true);
  };

  const handleSendCoach = async (promptOverride) => {
    const text = (
      typeof promptOverride === "string" ? promptOverride : coachInput
    ).trim();

    if (!text) {
      showToast("Please type a question for the coach.", { type: "info" });
      return;
    }

    const activeSectionLabel =
      activeNav === "behavioral"
        ? "Behavioral tab"
        : activeNav === "roadmap"
          ? "Roadmap tab"
          : "Technical tab";
    const optimisticContextLabel = pinnedCoachItem
      ? pinnedCoachItem.label
      : `Full Report (${activeSectionLabel})`;

    stopTypewriterTimer();
    streamBufferRef.current = "";
    streamDonePayloadRef.current = null;
    streamFinishedRef.current = false;

    setCoachLoading(true);
    setStreamingReply("");
    setStreamingContextLabel(optimisticContextLabel);
    setIsSuggestionsOpen(false);
    if (typeof promptOverride !== "string") {
      setCoachInput("");
    }

    const result = await streamCoachMessage({
      interviewId,
      message: text,
      activeSection: activeNav,
      pinnedItem: pinnedCoachItem
        ? { type: pinnedCoachItem.type, index: pinnedCoachItem.index }
        : null,
      optimisticContextLabel,
      onDelta: (chunk) => {
        streamBufferRef.current += chunk;
        ensureTypewriterRunning();
      },
    });

    if (result.success) {
      streamDonePayloadRef.current = result.donePayload;
      streamFinishedRef.current = true;
      if (streamBufferRef.current.length === 0) {
        finalizeStreamIfReady();
      } else {
        ensureTypewriterRunning();
      }
    } else {
      stopTypewriterTimer();
      streamBufferRef.current = "";
      streamDonePayloadRef.current = null;
      streamFinishedRef.current = false;
      setStreamingReply("");
      setStreamingContextLabel("");
      setCoachLoading(false);
    }
  };

  const handleClearCoach = async () => {
    if (!interviewId) return;
    stopTypewriterTimer();
    streamBufferRef.current = "";
    streamDonePayloadRef.current = null;
    streamFinishedRef.current = false;
    setStreamingReply("");
    setStreamingContextLabel("");
    await resetCoachHistory(interviewId);
    setCoachSuggestions(DEFAULT_COACH_PROMPTS);
  };

  const handleOpenTailoredResume = async (
    regenerate = false,
    changeInstructions = "",
  ) => {
    if (user?.isDemo) return;
    setResumeModalOpen(true);

    if (!regenerate && tailoredData && tailoredLatex) {
      return;
    }

    setResumeLoading(true);
    const result = await getTailoredResume({
      interviewId,
      regenerate,
      changeInstructions,
    });
    setResumeLoading(false);

    if (result.success) {
      setTailoredState({
        id: interviewId,
        data: result.tailoredResume,
        latex: result.latexCode,
      });
      if (regenerate) {
        setShowRegenerateBox(false);
        setRevisionInstructions("");
      }
    }
  };

  const handleCopyLatex = async () => {
    if (!tailoredLatex) return;
    try {
      await navigator.clipboard.writeText(tailoredLatex);
      setCopiedLatex(true);
      setTimeout(() => setCopiedLatex(false), 2000);
    } catch {
      showToast("Could not copy LaTeX code to clipboard.", { type: "error" });
    }
  };

  const handleDownloadLatexFile = () => {
    if (!tailoredLatex) return;
    const blob = new Blob([tailoredLatex], {
      type: "application/x-tex;charset=utf-8",
    });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `resume_${interviewId}.tex`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <main className="loading-screen">
        <div className="interview-loader">
          <div className="interview-loader__spinner" aria-hidden="true" />
          <h1>Loading your interview plan...</h1>
        </div>
      </main>
    );
  }

  if (!report) {
    return (
      <main className="loading-screen">
        <div className="interview-empty">
          <h1>{error || "Interview report not found."}</h1>
          <button
            type="button"
            className="button primary-button"
            onClick={() => navigate("/")}
          >
            Back to Home
          </button>
        </div>
      </main>
    );
  }

  const scoreColor =
    report.matchScore >= 80
      ? "score--high"
      : report.matchScore >= 60
        ? "score--mid"
        : "score--low";

  const scoreSummary =
    report.matchScore >= 80
      ? "Strong match for this role"
      : report.matchScore >= 60
        ? "Moderate match for this role"
        : "Needs targeted preparation";

  const technicalQuestions = report.technicalQuestions || [];
  const behavioralQuestions = report.behavioralQuestions || [];
  const preparationPlan = report.preparationPlan || [];
  const skillGaps = report.skillGaps || [];
  const coachMessages = report.coachMessages || [];

  const totalRoadmapTasks = preparationPlan.reduce(
    (sum, day) => sum + (day.tasks?.length || 0),
    0,
  );
  const completedRoadmapTasks = preparationPlan.reduce(
    (sum, day) =>
      sum +
      (day.completedTasks || []).filter(
        (idx) => idx >= 0 && idx < (day.tasks?.length || 0),
      ).length,
    0,
  );
  const roadmapPct =
    totalRoadmapTasks > 0
      ? Math.round((completedRoadmapTasks / totalRoadmapTasks) * 100)
      : 0;

  const breakdownItems = BREAKDOWN_LABELS.map((item) => ({
    ...item,
    data: report.scoreBreakdown?.[item.key],
  })).filter((item) => item.data && typeof item.data.score === "number");

  const activeGap =
    selectedGapIndex !== null ? skillGaps[selectedGapIndex] : null;

  const activeNavTitle =
    activeNav === "score"
      ? "Match Score"
      : NAV_ITEMS.find((item) => item.id === activeNav)?.label ||
        "Interview Plan";

  const renderScorePanels = ({ alwaysExpanded = false } = {}) => {
    const breakdownExpanded = alwaysExpanded || isBreakdownOpen;
    const skillGapsExpanded = alwaysExpanded || isSkillGapsOpen;

    return (
      <>
        {/* Match Score */}
        <div className="match-score">
          <p className="match-score__label">Match Score</p>
          <div className={`match-score__ring ${scoreColor}`}>
            <span className="match-score__value">{report.matchScore}</span>
            <span className="match-score__pct">%</span>
          </div>
          <p className={`match-score__sub ${scoreColor}`}>{scoreSummary}</p>
        </div>

        {breakdownItems.length > 0 && (
          <>
            <div className="sidebar-divider" />
            <div className="score-breakdown">
              {alwaysExpanded ? (
                <div className="sidebar-static-heading">
                  <span className="sidebar-toggle__title">
                    Grounded Breakdown
                    <span className="sidebar-toggle__count">
                      {breakdownItems.length}
                    </span>
                  </span>
                </div>
              ) : (
                <button
                  type="button"
                  className="sidebar-toggle"
                  onClick={() => setIsBreakdownOpen((prev) => !prev)}
                  aria-expanded={isBreakdownOpen}
                >
                  <span className="sidebar-toggle__title">
                    Grounded Breakdown
                    <span className="sidebar-toggle__count">
                      {breakdownItems.length}
                    </span>
                  </span>
                  <ChevronIcon open={isBreakdownOpen} />
                </button>
              )}
              {breakdownExpanded && (
                <div className="score-breakdown__list">
                  {breakdownItems.map(({ key, label, data }) => (
                    <div key={key} className="score-breakdown__item">
                      <div className="score-breakdown__row">
                        <span>{label}</span>
                        <span>{data.score}%</span>
                      </div>
                      <div className="score-breakdown__bar">
                        <div
                          className="score-breakdown__fill"
                          style={{
                            width: `${Math.min(100, Math.max(0, data.score))}%`,
                          }}
                        />
                      </div>
                      <p className="score-breakdown__evidence">
                        {data.evidence}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        <div className="sidebar-divider" />

        {/* Skill Gaps */}
        <div className="skill-gaps">
          {alwaysExpanded ? (
            <div className="sidebar-static-heading">
              <span className="sidebar-toggle__title">
                Skill Gaps
                <span className="sidebar-toggle__count">{skillGaps.length}</span>
              </span>
            </div>
          ) : (
            <button
              type="button"
              className="sidebar-toggle"
              onClick={() => setIsSkillGapsOpen((prev) => !prev)}
              aria-expanded={isSkillGapsOpen}
            >
              <span className="sidebar-toggle__title">
                Skill Gaps
                <span className="sidebar-toggle__count">{skillGaps.length}</span>
              </span>
              <ChevronIcon open={isSkillGapsOpen} />
            </button>
          )}

          {skillGapsExpanded && (
            <>
              {skillGaps.some((g) => g.jdQuote || g.howToBridge) && (
                <span className="skill-gaps__hint">
                  Click any skill for JD / Profile / Bridge details
                </span>
              )}
              <div className="skill-gaps__list">
                {skillGaps.map((gap, i) => (
                  <button
                    type="button"
                    key={i}
                    onClick={() =>
                      setSelectedGap((prev) => ({
                        id: interviewId,
                        index:
                          prev.id === interviewId && prev.index === i
                            ? null
                            : i,
                      }))
                    }
                    className={`skill-tag skill-tag--${gap.severity} ${selectedGapIndex === i ? "skill-tag--selected" : ""}`}
                  >
                    {gap.skill}
                  </button>
                ))}
              </div>

              {activeGap &&
                (activeGap.jdQuote ||
                  activeGap.resumeEvidence ||
                  activeGap.howToBridge) && (
                  <div className="skill-gap-detail">
                    <p className="skill-gap-detail__title">{activeGap.skill}</p>
                    {activeGap.jdQuote && (
                      <p>
                        <strong>JD:</strong> {activeGap.jdQuote}
                      </p>
                    )}
                    {activeGap.resumeEvidence && (
                      <p>
                        <strong>Profile:</strong> {activeGap.resumeEvidence}
                      </p>
                    )}
                    {activeGap.howToBridge && (
                      <p>
                        <strong>Bridge:</strong> {activeGap.howToBridge}
                      </p>
                    )}
                  </div>
                )}
            </>
          )}
        </div>
      </>
    );
  };

  const renderNavBody = ({ includeScoreOption = false, closeDrawer } = {}) => {
    const items = includeScoreOption
      ? [SCORE_NAV_ITEM, ...NAV_ITEMS]
      : NAV_ITEMS;

    return (
      <>
        <div className="nav-content">
          <button
            type="button"
            className="interview-nav__back"
            onClick={() => {
              closeDrawer?.();
              navigate("/");
            }}
          >
            &larr; All Reports
          </button>
          <p className="interview-nav__label">Sections</p>
          {items.map((item) => (
            <button
              key={item.id}
              className={`interview-nav__item ${activeNav === item.id ? "interview-nav__item--active" : ""}`}
              onClick={() => {
                setActiveNav(item.id);
                closeDrawer?.();
              }}
            >
              <span className="interview-nav__icon">{item.icon}</span>
              {item.label}
            </button>
          ))}

          <button
            type="button"
            className={`interview-nav__coach-trigger ${coachOpen ? "interview-nav__coach-trigger--active" : ""}`}
            onClick={() => {
              setCoachOpen((prev) => !prev);
              closeDrawer?.();
            }}
          >
            <span>Interview Coach</span>
            {coachMessages.length > 0 && (
              <span className="interview-nav__coach-badge">
                {coachMessages.length}
              </span>
            )}
          </button>

          <div className="interview-nav__account">
            {user?.username ? (
              <span className="interview-nav__user">
                Signed in as {user.username}
                {user.isDemo ? " (Demo)" : ""}
              </span>
            ) : null}
            <button
              type="button"
              className="interview-nav__logout"
              onClick={handleLogoutClick}
              disabled={authLoading}
            >
              Logout
            </button>
            <button
              type="button"
              className="interview-nav__delete"
              onClick={handleDeleteReport}
              disabled={isDeleting || (user?.isDemo && report.isSampleSeed)}
              title={
                user?.isDemo && report.isSampleSeed
                  ? "Sample demo report cannot be deleted"
                  : "Delete report and stored resume data"
              }
            >
              {isDeleting
                ? "Deleting..."
                : user?.isDemo && report.isSampleSeed
                  ? "Sample Protected"
                  : "Delete Report"}
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            closeDrawer?.();
            handleOpenTailoredResume(false);
          }}
          disabled={Boolean(user?.isDemo)}
          title={
            user?.isDemo
              ? "Tailored resume & PDF export require a free verified account"
              : "Preview Jake's LaTeX resume & export PDF"
          }
          className="button primary-button"
        >
          <svg
            height={"0.8rem"}
            style={{ marginRight: "0.8rem" }}
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="currentColor"
          >
            <path d="M10.6144 17.7956 11.492 15.7854C12.2731 13.9966 13.6789 12.5726 15.4325 11.7942L17.8482 10.7219C18.6162 10.381 18.6162 9.26368 17.8482 8.92277L15.5079 7.88394C13.7092 7.08552 12.2782 5.60881 11.5105 3.75894L10.6215 1.61673C10.2916.821765 9.19319.821767 8.8633 1.61673L7.97427 3.75892C7.20657 5.60881 5.77553 7.08552 3.97685 7.88394L1.63658 8.92277C.868537 9.26368.868536 10.381 1.63658 10.7219L4.0523 11.7942C5.80589 12.5726 7.21171 13.9966 7.99275 15.7854L8.8704 17.7956C9.20776 18.5682 10.277 18.5682 10.6144 17.7956ZM19.4014 22.6899 19.6482 22.1242C20.0882 21.1156 20.8807 20.3125 21.8695 19.8732L22.6299 19.5353C23.0412 19.3526 23.0412 18.7549 22.6299 18.5722L21.9121 18.2532C20.8978 17.8026 20.0911 16.9698 19.6586 15.9269L19.4052 15.3156C19.2285 14.8896 18.6395 14.8896 18.4628 15.3156L18.2094 15.9269C17.777 16.9698 16.9703 17.8026 15.956 18.2532L15.2381 18.5722C14.8269 18.7549 14.8269 19.3526 15.2381 19.5353L15.9985 19.8732C16.9874 20.3125 17.7798 21.1156 18.2198 22.1242L18.4667 22.6899C18.6473 23.104 19.2207 23.104 19.4014 22.6899Z"></path>
          </svg>
          {user?.isDemo ? "PDF (Verified Only)" : "Tailored Resume"}
        </button>
      </>
    );
  };

  const displayedSuggestions =
    coachMessages.length === 0 && pinnedCoachItem
      ? [
          `Explain ${pinnedCoachItem.label} in simpler terms.`,
          `What follow-up might an interviewer ask on ${pinnedCoachItem.label}?`,
          `How can I tailor ${pinnedCoachItem.label} to my resume?`,
        ]
      : coachSuggestions;

  return (
    <div className="interview-page">
      <div className="interview-layout">
        {/* ── Mobile Top Bar ── */}
        <div className="interview-mobile-bar">
          <button
            type="button"
            className="interview-mobile-bar__menu-btn"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open interview menu"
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
          <span className="interview-mobile-bar__title">{activeNavTitle}</span>
          <button
            type="button"
            className={`interview-mobile-bar__coach ${coachOpen ? "interview-mobile-bar__coach--active" : ""}`}
            onClick={() => setCoachOpen((prev) => !prev)}
          >
            Coach
            {coachMessages.length > 0 && (
              <span className="interview-nav__coach-badge">
                {coachMessages.length}
              </span>
            )}
          </button>
        </div>

        {/* ── Mobile Three-Line Menu Drawer ── */}
        {mobileMenuOpen && (
          <div
            className="interview-mobile-backdrop"
            onClick={() => setMobileMenuOpen(false)}
          >
            <aside
              className="interview-mobile-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="Interview Menu"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="interview-mobile-drawer__header">
                <h3>Report Menu</h3>
                <button
                  type="button"
                  className="interview-mobile-drawer__close"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close menu"
                >
                  &times;
                </button>
              </div>
              <div className="interview-mobile-drawer__body">
                {renderNavBody({
                  includeScoreOption: true,
                  closeDrawer: () => setMobileMenuOpen(false),
                })}
              </div>
            </aside>
          </div>
        )}

        {/* ── Left Nav (Desktop) ── */}
        <nav className="interview-nav">
          {renderNavBody({ includeScoreOption: false })}
        </nav>

        <div className="interview-divider" />

        {/* ── Center Content ── */}
        <main
          className={`interview-content ${activeNav === "roadmap" ? "interview-content--roadmap" : ""}`}
        >
          {activeNav === "score" && (
            <section className="mobile-score-section">
              {renderScorePanels({ alwaysExpanded: true })}
            </section>
          )}

          {activeNav === "technical" && (
            <section>
              <div className="content-header">
                <h2>Technical Questions</h2>
                <span className="content-header__count">
                  {technicalQuestions.length} questions
                </span>
              </div>
              <div className="q-list">
                {technicalQuestions.map((q, i) => (
                  <QuestionCard
                    key={`tech-${i}`}
                    item={q}
                    index={i}
                    questionType="technical"
                    isEvaluating={evaluatingKey === `technical-${i}`}
                    onEvaluate={handleEvaluateAnswer}
                    onAskCoach={handleOpenCoachWithItem}
                  />
                ))}
              </div>
            </section>
          )}

          {activeNav === "behavioral" && (
            <section>
              <div className="content-header">
                <h2>Behavioral Questions</h2>
                <span className="content-header__count">
                  {behavioralQuestions.length} questions
                </span>
              </div>
              <div className="q-list">
                {behavioralQuestions.map((q, i) => (
                  <QuestionCard
                    key={`behav-${i}`}
                    item={q}
                    index={i}
                    questionType="behavioral"
                    isEvaluating={evaluatingKey === `behavioral-${i}`}
                    onEvaluate={handleEvaluateAnswer}
                    onAskCoach={handleOpenCoachWithItem}
                  />
                ))}
              </div>
            </section>
          )}

          {activeNav === "roadmap" && (
            <section className="roadmap-section">
              <div className="content-header">
                <h2>Preparation Road Map</h2>
                <span className="content-header__count">
                  {preparationPlan.length}-day plan
                </span>
              </div>

              {totalRoadmapTasks > 0 && (
                <div className="roadmap-progress">
                  <div className="roadmap-progress__row">
                    <span>Study Progress</span>
                    <span>
                      {completedRoadmapTasks} / {totalRoadmapTasks} tasks (
                      {roadmapPct}%)
                    </span>
                  </div>
                  <div className="roadmap-progress__bar">
                    <div
                      className="roadmap-progress__fill"
                      style={{ width: `${roadmapPct}%` }}
                    />
                  </div>
                </div>
              )}

              <div className="roadmap-list">
                {preparationPlan.map((day, idx) => (
                  <RoadMapDay
                    key={day.day}
                    day={day}
                    dayIndex={idx}
                    onToggleTask={handleToggleRoadmapTask}
                    onAskCoach={handleOpenCoachWithItem}
                  />
                ))}
              </div>
            </section>
          )}
        </main>

        <div className="interview-divider" />

        {/* ── Right Sidebar (Desktop) ── */}
        <aside className="interview-sidebar">
          {renderScorePanels({ alwaysExpanded: false })}
        </aside>
      </div>

      {/* ── Follow-Up Interview Coach Drawer ── */}
      {coachOpen && (
        <aside className="coach-drawer" aria-label="Interview Coach">
          <div className="coach-drawer__header">
            <div>
              <h3>Interview Coach</h3>
              <p className="coach-drawer__sub">
                Grounded in your resume, JD &amp; report
              </p>
            </div>
            <div className="coach-drawer__header-actions">
              {coachMessages.length > 0 && (
                <button
                  type="button"
                  className="coach-drawer__clear"
                  onClick={handleClearCoach}
                  disabled={coachLoading}
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                className="coach-drawer__close"
                onClick={() => setCoachOpen(false)}
                aria-label="Close Interview Coach"
              >
                &times;
              </button>
            </div>
          </div>

          <div className="coach-drawer__context">
            {pinnedCoachItem ? (
              <div className="coach-context-pill coach-context-pill--pinned">
                <span>
                  Pinned: <strong>{pinnedCoachItem.label}</strong> &mdash;{" "}
                  {pinnedCoachItem.preview.slice(0, 55)}
                  {pinnedCoachItem.preview.length > 55 ? "..." : ""}
                </span>
                <button
                  type="button"
                  onClick={() => setPinnedCoachItem(null)}
                  title="Unpin and use full report context"
                >
                  &times;
                </button>
              </div>
            ) : (
              <div className="coach-context-pill">
                <span>
                  Context:{" "}
                  <strong>
                    Full Report (
                    {activeNav === "behavioral"
                      ? "Behavioral"
                      : activeNav === "roadmap"
                        ? "Roadmap"
                        : "Technical"}{" "}
                    tab)
                  </strong>{" "}
                  &bull; Tip: click <em>Ask Coach</em> on any question or mention{" "}
                  <code>Q1</code> / <code>Day 2</code>
                </span>
              </div>
            )}
          </div>

          <div className="coach-drawer__messages">
            {coachMessages.length === 0 && !coachLoading && !streamingReply ? (
              <div className="coach-drawer__empty">
                <p>
                  Ask anything about this interview plan—clarify a concept,
                  tighten an answer, or prep for follow-up probes.
                </p>
              </div>
            ) : (
              <>
                {coachMessages.map((msg, idx) => (
                  <div
                    key={idx}
                    className={`coach-msg coach-msg--${msg.role}`}
                  >
                    {msg.contextLabel && (
                      <span className="coach-msg__ctx">{msg.contextLabel}</span>
                    )}
                    <CoachMessageContent content={msg.content} />
                  </div>
                ))}

                {(coachLoading || streamingReply) && (
                  <div
                    className={`coach-msg coach-msg--assistant ${!streamingReply ? "coach-msg--loading" : ""}`}
                  >
                    {streamingContextLabel && (
                      <span className="coach-msg__ctx">
                        {streamingContextLabel}
                      </span>
                    )}
                    {streamingReply ? (
                      <CoachMessageContent content={streamingReply} showCursor />
                    ) : (
                      <p>Thinking...</p>
                    )}
                  </div>
                )}
              </>
            )}
            <div ref={coachEndRef} />
          </div>

          {displayedSuggestions.length > 0 && (
            <div className="coach-suggestions-box">
              <button
                type="button"
                className="coach-suggestions-toggle"
                onClick={() => setIsSuggestionsOpen((prev) => !prev)}
                aria-expanded={isSuggestionsOpen}
              >
                <span>
                  Suggested questions ({displayedSuggestions.length})
                </span>
                <ChevronIcon open={isSuggestionsOpen} />
              </button>
              {isSuggestionsOpen && (
                <div className="coach-drawer__suggestions">
                  {displayedSuggestions.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      className="coach-suggestion-chip"
                      onClick={() => handleSendCoach(prompt)}
                      disabled={coachLoading}
                    >
                      {prompt}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <form
            className="coach-drawer__form"
            onSubmit={(e) => {
              e.preventDefault();
              handleSendCoach();
            }}
          >
            <input
              type="text"
              value={coachInput}
              onChange={(e) => setCoachInput(e.target.value)}
              maxLength={MAX_COACH_MESSAGE_CHARS}
              placeholder="Ask a follow-up question..."
              disabled={coachLoading}
            />
            <button
              type="submit"
              className="button primary-button"
              disabled={coachLoading || !coachInput.trim()}
            >
              Send
            </button>
          </form>
        </aside>
      )}

      {/* ── Tailored Resume Modal (Jake's Resume LaTeX + PDF) ── */}
      {resumeModalOpen && (
        <div
          className="resume-modal-backdrop"
          onClick={() => setResumeModalOpen(false)}
        >
          <div
            className="resume-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Tailored Resume Preview"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="resume-modal__header">
              <div>
                <h3>Tailored Resume (Jake&apos;s LaTeX Layout)</h3>
                <p>
                  Authentic profile tailored to this JD &mdash; missing sections
                  omitted automatically.
                </p>
              </div>
              <button
                type="button"
                className="resume-modal__close"
                onClick={() => setResumeModalOpen(false)}
                aria-label="Close Tailored Resume Modal"
              >
                &times;
              </button>
            </div>

            {resumeLoading ? (
              <div className="resume-modal__loading">
                <div className="interview-loader__spinner" aria-hidden="true" />
                <p>
                  Structuring your authentic experience &amp; generating Jake&apos;s
                  LaTeX resume...
                </p>
              </div>
            ) : (
              tailoredData && (
                <>
                  {(tailoredData.atsKeywordsMatched?.length > 0 ||
                    tailoredData.improvementsMade?.length > 0) && (
                    <div className="resume-modal__insights">
                      {tailoredData.atsKeywordsMatched?.length > 0 && (
                        <div className="resume-modal__keywords">
                          <span className="resume-modal__label">
                            ATS Keywords Matched:
                          </span>
                          <div className="resume-modal__chips">
                            {tailoredData.atsKeywordsMatched.map((kw, idx) => (
                              <span key={idx} className="resume-keyword-chip">
                                {kw}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                      {tailoredData.improvementsMade?.length > 0 && (
                        <ul className="resume-modal__notes">
                          {tailoredData.improvementsMade.map((note, idx) => (
                            <li key={idx}>{note}</li>
                          ))}
                        </ul>
                      )}
                    </div>
                  )}

                  <div className="resume-modal__tabs">
                    <button
                      type="button"
                      className={`resume-tab-btn ${resumeViewMode === "preview" ? "resume-tab-btn--active" : ""}`}
                      onClick={() => setResumeViewMode("preview")}
                    >
                      Resume Preview
                    </button>
                    <button
                      type="button"
                      className={`resume-tab-btn ${resumeViewMode === "latex" ? "resume-tab-btn--active" : ""}`}
                      onClick={() => setResumeViewMode("latex")}
                    >
                      LaTeX Source (.tex)
                    </button>
                  </div>

                  <div className="resume-modal__body">
                    {resumeViewMode === "preview" ? (
                      <div className="jake-sheet">
                        <header className="jake-sheet__header">
                          <h1>
                            {tailoredData.header?.fullName || "Candidate Resume"}
                          </h1>
                          <p className="jake-sheet__contacts">
                            {[
                              tailoredData.header?.phone,
                              tailoredData.header?.email,
                              tailoredData.header?.linkedin,
                              tailoredData.header?.github,
                              tailoredData.header?.portfolio,
                            ]
                              .filter((v) => v && v.trim())
                              .join(" | ")}
                          </p>
                        </header>

                        {tailoredData.summary && (
                          <section className="jake-sheet__section">
                            <h2>Summary</h2>
                            <p className="jake-sheet__summary">
                              {tailoredData.summary}
                            </p>
                          </section>
                        )}

                        {tailoredData.education?.length > 0 && (
                          <section className="jake-sheet__section">
                            <h2>Education</h2>
                            {tailoredData.education.map((edu, idx) => (
                              <div key={idx} className="jake-sheet__entry">
                                <div className="jake-sheet__row jake-sheet__row--primary">
                                  <strong>{edu.institution}</strong>
                                  <span>{edu.location}</span>
                                </div>
                                <div className="jake-sheet__row jake-sheet__row--secondary">
                                  <em>{edu.degree}</em>
                                  <em>{edu.dates}</em>
                                </div>
                              </div>
                            ))}
                          </section>
                        )}

                        {tailoredData.experience?.length > 0 && (
                          <section className="jake-sheet__section">
                            <h2>Experience</h2>
                            {tailoredData.experience.map((exp, idx) => (
                              <div key={idx} className="jake-sheet__entry">
                                <div className="jake-sheet__row jake-sheet__row--primary">
                                  <strong>{exp.title}</strong>
                                  <span>{exp.dates}</span>
                                </div>
                                <div className="jake-sheet__row jake-sheet__row--secondary">
                                  <em>{exp.company}</em>
                                  <em>{exp.location}</em>
                                </div>
                                {exp.bullets?.length > 0 && (
                                  <ul>
                                    {exp.bullets.map((b, bIdx) => (
                                      <li key={bIdx}>{b}</li>
                                    ))}
                                  </ul>
                                )}
                              </div>
                            ))}
                          </section>
                        )}

                        {tailoredData.projects?.length > 0 && (
                          <section className="jake-sheet__section">
                            <h2>Projects</h2>
                            {tailoredData.projects.map((proj, idx) => (
                              <div key={idx} className="jake-sheet__entry">
                                <div className="jake-sheet__row jake-sheet__row--primary">
                                  <span>
                                    <strong>{proj.name}</strong>
                                    {proj.techStack ? (
                                      <>
                                        {" | "}
                                        <em>{proj.techStack}</em>
                                      </>
                                    ) : null}
                                  </span>
                                  <span>{proj.dates}</span>
                                </div>
                                {proj.bullets?.length > 0 && (
                                  <ul>
                                    {proj.bullets.map((b, bIdx) => (
                                      <li key={bIdx}>{b}</li>
                                    ))}
                                  </ul>
                                )}
                              </div>
                            ))}
                          </section>
                        )}

                        {tailoredData.skillGroups?.length > 0 && (
                          <section className="jake-sheet__section">
                            <h2>Technical Skills</h2>
                            <div className="jake-sheet__skills">
                              {tailoredData.skillGroups.map((grp, idx) => (
                                <div key={idx}>
                                  <strong>{grp.category}:</strong>{" "}
                                  {(grp.skills || []).join(", ")}
                                </div>
                              ))}
                            </div>
                          </section>
                        )}

                        {tailoredData.certifications?.length > 0 && (
                          <section className="jake-sheet__section">
                            <h2>Certifications</h2>
                            <ul>
                              {tailoredData.certifications.map((cert, idx) => (
                                <li key={idx}>{cert}</li>
                              ))}
                            </ul>
                          </section>
                        )}
                      </div>
                    ) : (
                      <pre className="latex-code-box">
                        <code>{tailoredLatex}</code>
                      </pre>
                    )}
                  </div>

                  {showRegenerateBox && (
                    <form
                      className="resume-revision-box"
                      onSubmit={(e) => {
                        e.preventDefault();
                        handleOpenTailoredResume(true, revisionInstructions);
                      }}
                    >
                      <div className="resume-revision-box__head">
                        <label htmlFor="resume-revision-input">
                          What changes do you need in the resume?
                        </label>
                        <span>
                          {revisionInstructions.length} /{" "}
                          {MAX_RESUME_REVISION_CHARS}
                        </span>
                      </div>
                      <textarea
                        id="resume-revision-input"
                        value={revisionInstructions}
                        onChange={(e) =>
                          setRevisionInstructions(e.target.value)
                        }
                        maxLength={MAX_RESUME_REVISION_CHARS}
                        rows={2}
                        placeholder="e.g., Make bullets more concise to fit 1 page, emphasize backend Node/Redis work, or omit summary..."
                        disabled={resumeLoading}
                      />
                      <div className="resume-revision-box__actions">
                        <button
                          type="button"
                          className="resume-sec-btn"
                          onClick={() => {
                            setShowRegenerateBox(false);
                            setRevisionInstructions("");
                          }}
                          disabled={resumeLoading}
                        >
                          Cancel
                        </button>
                        <button
                          type="submit"
                          className="button primary-button"
                          disabled={resumeLoading}
                        >
                          {resumeLoading
                            ? "Regenerating..."
                            : "Apply & Regenerate"}
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="resume-modal__footer">
                    <div className="resume-modal__footer-left">
                      <button
                        type="button"
                        className="resume-sec-btn"
                        onClick={handleCopyLatex}
                        disabled={!tailoredLatex}
                      >
                        {copiedLatex ? "Copied .tex!" : "Copy .tex"}
                      </button>
                      <button
                        type="button"
                        className="resume-sec-btn"
                        onClick={handleDownloadLatexFile}
                        disabled={!tailoredLatex}
                      >
                        Download .tex
                      </button>
                      <button
                        type="button"
                        className="resume-sec-btn"
                        onClick={() => setShowRegenerateBox((prev) => !prev)}
                        disabled={resumeLoading || downloading}
                      >
                        Regenerate
                      </button>
                    </div>
                    <button
                      type="button"
                      className="button primary-button"
                      onClick={() => getResumePdf(interviewId)}
                      disabled={downloading}
                    >
                      {downloading ? "Generating PDF..." : "Download PDF"}
                    </button>
                  </div>
                </>
              )
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default Interview;
