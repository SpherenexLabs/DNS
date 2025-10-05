import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { signOut } from "firebase/auth";
import { auth } from "../firebase";
import "./../styles/globals.css";

const Navbar = ({ user }) => {
  const navigate = useNavigate();

  const handleLogout = async () => {
    await signOut(auth);
    navigate("/login");
  };

  return (
    <nav className="nav">
      <div className="nav-left">
        <span className="brand">Dual-Axis Dashboard</span>
      </div>
      <div className="nav-right">
        {user ? (
          <>
            <span className="user-email">{user.email}</span>
            <button className="btn btn-outline" onClick={handleLogout}>Logout</button>
          </>
        ) : (
          <>
            <Link className="link" to="/login">Login</Link>
            <Link className="link" to="/register">Register</Link>
          </>
        )}
      </div>
    </nav>
  );
};

export default Navbar;
