import axios from "axios";

const API_BASE_URL =
  import.meta.env.VITE_API_URL || "https://interview-gen-ai-backend.onrender.com";

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
});

async function extractErrorMessage(error, fallback) {
  const data = error?.response?.data;
  if (data instanceof Blob) {
    try {
      const text = await data.text();
      const parsed = JSON.parse(text);
      if (parsed?.message) return parsed.message;
    } catch {
      return fallback;
    }
  }
  return data?.message || error?.message || fallback;
}

/**
 * @description Service to generate interview report based on user self description, resume and job description.
 */
export const generateInterviewReport = async ({
  jobDescription,
  selfDescription,
  resumeFile,
}) => {
  try {
    const formData = new FormData();
    formData.append("jobDescription", jobDescription);
    formData.append("selfDescription", selfDescription);
    if (resumeFile) {
      formData.append("resume", resumeFile);
    }

    const response = await api.post("/api/interview/", formData);
    return response.data;
  } catch (error) {
    throw new Error(
      await extractErrorMessage(error, "Failed to generate interview report."),
      { cause: error },
    );
  }
};

/**
 * @description Service to get interview report by interviewId.
 */
export const getInterviewReportById = async (interviewId) => {
  try {
    const response = await api.get(`/api/interview/report/${interviewId}`);
    return response.data;
  } catch (error) {
    throw new Error(
      await extractErrorMessage(error, "Failed to fetch interview report."),
      { cause: error },
    );
  }
};

/**
 * @description Service to delete an interview report and its stored resume data by interviewId.
 */
export const deleteInterviewReport = async (interviewId) => {
  try {
    const response = await api.delete(`/api/interview/report/${interviewId}`);
    return response.data;
  } catch (error) {
    throw new Error(
      await extractErrorMessage(error, "Failed to delete interview report."),
      { cause: error },
    );
  }
};

/**
 * @description Service to get all interview reports of logged in user.
 */
export const getAllInterviewReports = async () => {
  try {
    const response = await api.get("/api/interview/");
    return response.data;
  } catch (error) {
    throw new Error(
      await extractErrorMessage(error, "Failed to fetch interview reports."),
      { cause: error },
    );
  }
};

/**
 * @description Service to evaluate user's practice answer and update the question's tailored model answer.
 */
export const evaluateAnswer = async ({
  interviewId,
  questionType,
  questionIndex,
  userAnswer,
}) => {
  try {
    const response = await api.post(
      `/api/interview/report/${interviewId}/evaluate-answer`,
      { questionType, questionIndex, userAnswer },
    );
    return response.data;
  } catch (error) {
    throw new Error(
      await extractErrorMessage(error, "Failed to evaluate your answer."),
      { cause: error },
    );
  }
};

/**
 * @description Service to toggle completion status of a task in the 7-day roadmap.
 */
export const updateRoadmapProgress = async ({
  interviewId,
  day,
  taskIndex,
  completed,
}) => {
  try {
    const response = await api.patch(
      `/api/interview/report/${interviewId}/roadmap-progress`,
      { day, taskIndex, completed },
    );
    return response.data;
  } catch (error) {
    throw new Error(
      await extractErrorMessage(error, "Failed to update roadmap progress."),
      { cause: error },
    );
  }
};

/**
 * @description Service to send a follow-up question to the grounded interview coach.
 */
export const askInterviewCoach = async ({
  interviewId,
  message,
  activeSection,
  pinnedItem,
}) => {
  try {
    const response = await api.post(
      `/api/interview/report/${interviewId}/coach`,
      { message, activeSection, pinnedItem },
    );
    return response.data;
  } catch (error) {
    throw new Error(
      await extractErrorMessage(error, "Failed to reach the interview coach."),
      { cause: error },
    );
  }
};

/**
 * @description Service to clear follow-up coach conversation history.
 */
export const clearCoachHistory = async (interviewId) => {
  try {
    const response = await api.delete(
      `/api/interview/report/${interviewId}/coach`,
    );
    return response.data;
  } catch (error) {
    throw new Error(
      await extractErrorMessage(error, "Failed to clear coach history."),
      { cause: error },
    );
  }
};

/**
 * @description Service to generate resume pdf based on user self description, resume content and job description.
 */
export const generateResumePdf = async ({ interviewReportId }) => {
  try {
    const response = await api.post(
      `/api/interview/resume/pdf/${interviewReportId}`,
      null,
      {
        responseType: "blob",
      },
    );
    return response.data;
  } catch (error) {
    throw new Error(
      await extractErrorMessage(error, "Failed to generate resume PDF."),
      { cause: error },
    );
  }
};
