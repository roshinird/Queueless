
import { BrowserRouter, Routes, Route } from "react-router-dom";

import MainLayout from "./layouts/MainLayout";
import AdminLayout from "./layouts/AdminLayout";

import ProtectedRoute from "./components/common/ProtectedRoute";

import Home from "./pages/Home";
import Features from "./pages/Features";
import About from "./pages/About";
import Login from "./pages/Login";
import Register from "./pages/Register";

import CustomerDashboard from "./pages/CustomerDashboard";
import TokenTracking from "./pages/TokenTracking";
import TokenHistory from "./pages/TokenHistory";

import AdminDashboard from "./pages/AdminDashboard";
import AdminQueues from "./pages/AdminQueues";
import AdminLiveMonitoring from "./pages/AdminLiveMonitoring";

function App() {
  return (
    <BrowserRouter>
      <Routes>

        {/* Public Pages */}
        <Route element={<MainLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/features" element={<Features />} />
          <Route path="/about" element={<About />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

          {/* Customer Routes */}
          <Route element={<ProtectedRoute allowedRoles={["user"]} />}>
            <Route
              path="/customer/dashboard"
              element={<CustomerDashboard />}
            />

            <Route
              path="/customer/track/:tokenId"
              element={<TokenTracking />}
            />

            <Route
              path="/customer/history"
              element={<TokenHistory />}
            />
          </Route>
        </Route>

        {/* Admin Routes */}
        <Route element={<ProtectedRoute allowedRoles={["admin"]} />}>
          <Route element={<AdminLayout />}>
            <Route
              path="/admin/dashboard"
              element={<AdminDashboard />}
            />

            <Route
              path="/admin/queues"
              element={<AdminQueues />}
            />

            <Route
              path="/admin/monitoring"
              element={<AdminLiveMonitoring />}
            />
          </Route>
        </Route>

      </Routes>
    </BrowserRouter>
  );
}

export default App;
