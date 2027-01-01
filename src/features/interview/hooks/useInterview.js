import {
  getAllInterviewReports,
  getSampleInput,
  generateInterviewReport,
  getInterviewReportById,
  deleteInterviewReport,
  evaluateAnswer,
  updateRoadmapProgress,
  streamInterviewCoach,
  clearCoachHistory,
  fetchTailoredResume,
  generateResumePdf,
} from "../services/interview.api";
import { useCallback, useContext, useRef } from "react";
import { InterviewContext } from "../interviewContext";
import { useToast } from "../../../components/toast/useToast";

export const useInterview = () => {
  const context = useContext(InterviewContext);
  const pendingRoadmapOpsRef = useRef(0);
  const { showToast } = useToast();

  if (!context) {
    throw new Error("useInterview must be used within an InterviewProvider");
  }

  const {
    loading,
    setLoading,
    report,
    setReport,
    reports,
    setReports,
    downloading,
    setDownloading,
    error,
    setError,
  } = context;

  const generateReport = useCallback(
    async ({ jobDescription, selfDescription, resumeFile }) => {
      setLoading(true);
      setError(null);
      try {
        const response = await generateInterviewReport({
          jobDescription,
          selfDescription,
          resumeFile,
        });
        const generated = response?.interviewReport ?? null;
        setReport(generated);
        return generated;
      } catch (err) {
        const message =
          err.message ||
          "Could not build your interview plan right now. Please try again shortly.";
        setError(message);
        showToast(message, { type: "error" });
        return null;
      } finally {
        setLoading(false);
      }
    },
    [setError, setLoading, setReport, showToast],
  );

  const getReportById = useCallback(
    async (interviewId) => {
      if (!interviewId) return null;
      setLoading(true);
      setError(null);
      setReport(null);
      try {
        const response = await getInterviewReportById(interviewId);
        const fetched = response?.interviewReport ?? null;
        setReport(fetched);
        return fetched;
      } catch (err) {
        const message = err.message || "Could not load this interview report.";
        setError(message);
        setReport(null);
        showToast(message, { type: "error" });
        return null;
      } finally {
        setLoading(false);
      }
    },
    [setError, setLoading, setReport, showToast],
  );

  const getReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await getAllInterviewReports();
      const list = response?.interviewReports ?? [];
      setReports(list);
      return list;
    } catch (err) {
      const message = err.message || "Could not load your recent reports.";
      setError(message);
      showToast(message, { type: "error" });
      return [];
    } finally {
      setLoading(false);
    }
  }, [setError, setLoading, setReports, showToast]);

  const loadSampleInput = useCallback(async () => {
    setError(null);
    try {
      return await getSampleInput();
    } catch (err) {
      const message = err.message || "Could not load sample data.";
      setError(message);
      showToast(message, { type: "error" });
      return null;
    }
  }, [setError, showToast]);

  const deleteReport = useCallback(
    async (interviewId) => {
      if (!interviewId) return false;
      setError(null);
      try {
        await deleteInterviewReport(interviewId);
        setReports((prev) => prev.filter((item) => item._id !== interviewId));
        setReport((prev) => (prev?._id === interviewId ? null : prev));
        return true;
      } catch (err) {
        const message = err.message || "Could not delete this report.";
        setError(message);
        showToast(message, { type: "error" });
        return false;
      }
    },
    [setError, setReport, setReports, showToast],
  );

  const submitAnswerEvaluation = useCallback(
    async ({ interviewId, questionType, questionIndex, userAnswer }) => {
      setError(null);
      try {
        const response = await evaluateAnswer({
          interviewId,
          questionType,
          questionIndex,
          userAnswer,
        });
        const listKey =
          questionType === "technical"
            ? "technicalQuestions"
            : "behavioralQuestions";
        const updatedQuestion = response?.updatedQuestion;

        if (updatedQuestion) {
          setReport((prev) => {
            if (!prev) return prev;
            const updatedList = [...(prev[listKey] || [])];
            updatedList[questionIndex] = updatedQuestion;
            return {
              ...prev,
              [listKey]: updatedList,
            };
          });
        }
        return { success: true, updatedQuestion };
      } catch (err) {
        const message =
          err.message ||
          "Could not evaluate your answer right now. Please try again shortly.";
        setError(message);
        showToast(message, { type: "error" });
        return { success: false, error: message };
      }
    },
    [setError, setReport, showToast],
  );

  const toggleRoadmapTask = useCallback(
    async ({ interviewId, day, taskIndex, completed }) => {
      setError(null);
      pendingRoadmapOpsRef.current += 1;

      const applyTaskState = (plan, isCompleted) =>
        (plan || []).map((item) => {
          if (item.day !== day) return item;
          const set = new Set(item.completedTasks || []);
          if (isCompleted) {
            set.add(taskIndex);
          } else {
            set.delete(taskIndex);
          }
          return {
            ...item,
            completedTasks: Array.from(set).sort((a, b) => a - b),
          };
        });

      setReport((prev) =>
        prev
          ? {
              ...prev,
              preparationPlan: applyTaskState(prev.preparationPlan, completed),
            }
          : prev,
      );

      try {
        const response = await updateRoadmapProgress({
          interviewId,
          day,
          taskIndex,
          completed,
        });
        pendingRoadmapOpsRef.current = Math.max(
          0,
          pendingRoadmapOpsRef.current - 1,
        );
        if (pendingRoadmapOpsRef.current === 0 && response?.preparationPlan) {
          setReport((prev) =>
            prev
              ? { ...prev, preparationPlan: response.preparationPlan }
              : prev,
          );
        }
        return true;
      } catch (err) {
        pendingRoadmapOpsRef.current = Math.max(
          0,
          pendingRoadmapOpsRef.current - 1,
        );
        setReport((prev) =>
          prev
            ? {
                ...prev,
                preparationPlan: applyTaskState(
                  prev.preparationPlan,
                  !completed,
                ),
              }
            : prev,
        );
        const message = err.message || "Could not save roadmap progress.";
        setError(message);
        showToast(message, { type: "error" });
        return false;
      }
    },
    [setError, setReport, showToast],
  );

  const streamCoachMessage = useCallback(
    async ({
      interviewId,
      message,
      activeSection,
      pinnedItem,
      optimisticContextLabel,
      onDelta,
    }) => {
      setError(null);
      let previousMessages = [];

      setReport((prev) => {
        if (!prev) return prev;
        previousMessages = prev.coachMessages || [];
        return {
          ...prev,
          coachMessages: [
            ...previousMessages,
            {
              role: "user",
              content: message,
              contextLabel: optimisticContextLabel,
              createdAt: new Date().toISOString(),
            },
          ],
        };
      });

      let donePayload = null;
      try {
        await streamInterviewCoach({
          interviewId,
          message,
          activeSection,
          pinnedItem,
          onDelta,
          onDone: (payload) => {
            donePayload = payload;
          },
        });

        return {
          success: true,
          donePayload,
        };
      } catch (err) {
        const errMessage =
          err.message ||
          "Interview Coach could not respond right now. Please try again in a moment.";
        setReport((prev) =>
          prev ? { ...prev, coachMessages: previousMessages } : prev,
        );
        setError(errMessage);
        showToast(errMessage, { type: "error" });
        return { success: false, error: errMessage };
      }
    },
    [setError, setReport, showToast],
  );

  const syncCoachMessages = useCallback(
    (coachMessages) => {
      if (!coachMessages) return;
      setReport((prev) => (prev ? { ...prev, coachMessages } : prev));
    },
    [setReport],
  );

  const resetCoachHistory = useCallback(
    async (interviewId) => {
      setError(null);
      try {
        await clearCoachHistory(interviewId);
        setReport((prev) => (prev ? { ...prev, coachMessages: [] } : prev));
        return true;
      } catch (err) {
        const message = err.message || "Could not clear coach conversation.";
        setError(message);
        showToast(message, { type: "error" });
        return false;
      }
    },
    [setError, setReport, showToast],
  );

  const getTailoredResume = useCallback(
    async ({ interviewId, regenerate = false, changeInstructions = "" }) => {
      if (!interviewId) return { success: false, error: "Invalid report ID." };
      setError(null);
      try {
        const response = await fetchTailoredResume({
          interviewId,
          regenerate,
          changeInstructions,
        });
        if (response?.tailoredResume) {
          setReport((prev) =>
            prev ? { ...prev, tailoredResume: response.tailoredResume } : prev,
          );
        }
        return {
          success: true,
          tailoredResume: response?.tailoredResume || null,
          latexCode: response?.latexCode || "",
        };
      } catch (err) {
        const errMessage =
          err.message ||
          "Could not prepare your tailored resume right now. Please try again shortly.";
        setError(errMessage);
        showToast(errMessage, { type: "error" });
        return { success: false, error: errMessage };
      }
    },
    [setError, setReport, showToast],
  );

  const getResumePdf = useCallback(
    async (interviewReportId) => {
      setDownloading(true);
      setError(null);
      try {
        const response = await generateResumePdf({ interviewReportId });
        const url = window.URL.createObjectURL(
          new Blob([response], { type: "application/pdf" }),
        );
        const link = document.createElement("a");
        link.href = url;
        link.setAttribute("download", `resume_${interviewReportId}.pdf`);
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.URL.revokeObjectURL(url);
        return true;
      } catch (err) {
        const message =
          err.message ||
          "Could not generate your PDF right now. Please try again shortly.";
        setError(message);
        showToast(message, { type: "error" });
        return false;
      } finally {
        setDownloading(false);
      }
    },
    [setDownloading, setError, showToast],
  );

  return {
    loading,
    report,
    reports,
    downloading,
    error,
    setError,
    generateReport,
    getReportById,
    getReports,
    loadSampleInput,
    deleteReport,
    submitAnswerEvaluation,
    toggleRoadmapTask,
    streamCoachMessage,
    syncCoachMessages,
    resetCoachHistory,
    getTailoredResume,
    getResumePdf,
  };
};
