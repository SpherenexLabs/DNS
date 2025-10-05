import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  signInWithEmailAndPassword
} from "firebase/auth";
import { ref, update, serverTimestamp } from "firebase/database";
import { auth, db } from "../firebase";
import "../styles/auth.css";

const Login = () => {
  const navigate = useNavigate();
  const [form, setForm] = useState({ email: "", password: "" });
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setErr("");
    setLoading(true);
    try {
      const { user } = await signInWithEmailAndPassword(
        auth,
        form.email.trim(),
        form.password
      );

      // Update lastLoginAt in DB
      await update(ref(db, `users/${user.uid}`), {
        lastLoginAt: serverTimestamp()
      });

      navigate("/dashboard");
    } catch (e2) {
      setErr(e2.message || "Login failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <form className="auth-card" onSubmit={onSubmit}>
        <h2>Login</h2>
        {err && <div className="error">{err}</div>}

        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" onChange={onChange} value={form.email} placeholder="you@example.com" required />

        <label htmlFor="password">Password</label>
        <input id="password" name="password" type="password" onChange={onChange} value={form.password} placeholder="Your password" required />

        <button className="btn" type="submit" disabled={loading}>
          {loading ? "Signing in..." : "Login"}
        </button>

        <p className="switch">
          New here? <Link to="/register">Create an account</Link>
        </p>
      </form>
    </div>
  );
};

export default Login;
