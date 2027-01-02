import {
  API_BASE_URL,
  apiClient as api,
  refreshSession,
} from "../../../lib/apiClient";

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
  if (data?.message) return data.message;
  if (
    error?.message === "Network Error" ||
    error?.code === "ECONNABORTED" ||
    /failed to fetch/i.test(error?.message || "")
  ) {
    return "Unable to reach server. Check your connection.";
  }
  return error?.message || fallback;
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
 * @description Service to fetch sample JD and profile input for quick demo testing.
 */
export const getSampleInput = async () => {
  try {
    const response = await api.get("/api/interview/sample-input");
    return response.data;
  } catch (error) {
    throw new Error(
      await extractErrorMessage(error, "Failed to load sample input."),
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
 * @description Service to stream a follow-up answer from the interview coach over SSE.
 */
export const streamInterviewCoach = async ({
  interviewId,
  message,
  activeSection,
  pinnedItem,
  onDelta,
  onDone,
}) => {
  const doFetch = async () => {
    try {
      return await fetch(
        `${API_BASE_URL}/api/interview/report/${interviewId}/coach/stream`,
        {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ message, activeSection, pinnedItem }),
        },
      );
    } catch {
      throw new Error("Unable to reach server. Check your connection.");
    }
  };

  let response = await doFetch();
  if (response.status === 401) {
    try {
      await refreshSession();
    } catch (refreshErr) {
      throw new Error(
        refreshErr?.response?.data?.message ||
          "Session expired. Please sign in again.",
        { cause: refreshErr },
      );
    }
    response = await doFetch();
  }

  if (!response.ok) {
    let errMessage = "Coach unavailable. Try again.";
    try {
      const errData = await response.json();
      if (errData?.message) errMessage = errData.message;
    } catch {
      // keep fallback
    }
    throw new Error(errMessage);
  }

  if (!response.body) {
    throw new Error("Streaming is not supported by this browser.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  const processFrame = (frameText) => {
    const lines = frameText.split("\n");
    let eventName = "message";
    const dataLines = [];

    for (const line of lines) {
      if (line.startsWith("event:")) {
        eventName = line.slice(6).trim();
      } else if (line.startsWith("data:")) {
        dataLines.push(line.slice(5).trim());
      }
    }

    if (dataLines.length === 0) return;
    const payload = JSON.parse(dataLines.join("\n"));

    if (eventName === "delta" && payload?.text && onDelta) {
      onDelta(payload.text);
    } else if (eventName === "done" && onDone) {
      onDone(payload);
    } else if (eventName === "error") {
      throw new Error(payload?.message || "Coach streaming failed.");
    }
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, "\n");
    let boundary = buffer.indexOf("\n\n");
    while (boundary !== -1) {
      const frame = buffer.slice(0, boundary).trim();
      buffer = buffer.slice(boundary + 2);
      if (frame) {
        processFrame(frame);
      }
      boundary = buffer.indexOf("\n\n");
    }
  }

  const trailing = buffer.trim();
  if (trailing) {
    processFrame(trailing);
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
 * @description Service to generate or fetch cached tailored resume JSON + Jake's LaTeX code.
 */
export const fetchTailoredResume = async ({
  interviewId,
  regenerate = false,
  changeInstructions = "",
}) => {
  try {
    const response = await api.post(
      `/api/interview/report/${interviewId}/tailored-resume`,
      { regenerate, changeInstructions },
    );
    return response.data;
  } catch (error) {
    throw new Error(
      await extractErrorMessage(error, "Failed to generate tailored resume."),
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
