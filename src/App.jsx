import { RouterProvider } from "react-router";
import { Analytics } from "@vercel/analytics/react";
import { router } from "./app.routes.jsx";
import { AuthProvider } from "./features/auth/auth.context.jsx";
import { InterviewProvider } from "./features/interview/interview.context.jsx";
import { ToastProvider } from "./components/toast/ToastProvider.jsx";

function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <InterviewProvider>
          <RouterProvider router={router} />
          <Analytics />
        </InterviewProvider>
      </AuthProvider>
    </ToastProvider>
  );
}

export default App;
