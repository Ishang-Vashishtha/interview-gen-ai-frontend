import {
  getAllInterviewReports,
  generateInterviewReport,
  getInterviewReportById,
  deleteInterviewReport,
  generateResumePdf,
} from "../services/interview.api";
import { useCallback, useContext } from "react";
import { InterviewContext } from "../interview.context";

export const useInterview = () => {
  const context = useContext(InterviewContext);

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
        setError(err.message || "Failed to generate interview report.");
        return null;
      } finally {
        setLoading(false);
      }
    },
    [setError, setLoading, setReport],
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
        setError(err.message || "Failed to fetch interview report.");
        setReport(null);
        return null;
      } finally {
        setLoading(false);
      }
    },
    [setError, setLoading, setReport],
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
      setError(err.message || "Failed to fetch interview reports.");
      return [];
    } finally {
      setLoading(false);
    }
  }, [setError, setLoading, setReports]);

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
        setError(err.message || "Failed to delete interview report.");
        return false;
      }
    },
    [setError, setReport, setReports],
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
        setError(err.message || "Failed to generate resume PDF.");
        return false;
      } finally {
        setDownloading(false);
      }
    },
    [setDownloading, setError],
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
    deleteReport,
    getResumePdf,
  };
};
