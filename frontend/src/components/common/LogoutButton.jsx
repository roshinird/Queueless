
import { useNavigate } from "react-router-dom";
import { LogOut } from "lucide-react";

function LogoutButton() {
  const navigate = useNavigate();

  const handleLogout = () => {
    // Clear login information from both storage locations.
    localStorage.removeItem("token");
    localStorage.removeItem("user");

    sessionStorage.removeItem("token");
    sessionStorage.removeItem("user");

    // Return to the login page.
    navigate("/login", {
      replace: true,
      state: {
        message: "You have been logged out successfully.",
      },
    });
  };

  return (
    <button
      onClick={handleLogout}
      className="flex items-center gap-2 px-4 py-2 rounded-lg text-red-600 hover:bg-red-50 transition font-medium"
    >
      <LogOut size={18} />
      Logout
    </button>
  );
}

export default LogoutButton;
