import { useState } from "react";
import { InterviewContext } from "./interviewContext";

export const InterviewProvider = ({ children }) => {
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState(null);
  const [reports, setReports] = useState([]);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState(null);

  return (
    <InterviewContext.Provider
      value={{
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
      }}
    >
      {children}
    </InterviewContext.Provider>
  );
};
