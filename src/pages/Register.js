import React, { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import {
  createUserWithEmailAndPassword,
  updateProfile
} from "firebase/auth";
import { ref, set, push, serverTimestamp } from "firebase/database";
import { auth, db } from "../firebase";
import "../styles/auth.css";

const Register = () => {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "", domain: "" });
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");

  const onChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const onSubmit = async (e) => {
    e.preventDefault();
    setErr("");
    setLoading(true);
    try {
      const { user } = await createUserWithEmailAndPassword(
        auth,
        form.email.trim(),
        form.password
      );
      // Optional displayName
      await updateProfile(user, { displayName: form.name });

      // Save profile to Realtime DB
      await set(ref(db, `users/${user.uid}`), {
        uid: user.uid,
        name: form.name || "",
        email: user.email,
        createdAt: serverTimestamp(),
        lastLoginAt: serverTimestamp()
      });

      // Add default domain if provided
      if (form.domain && form.domain.trim()) {
        const domainKey = push(ref(db, `users/${user.uid}/domains`)).key;
        await set(ref(db, `users/${user.uid}/domains/${domainKey}`), {
          id: domainKey,
          name: form.domain.trim(),
          createdAt: serverTimestamp(),
        });
      }

      navigate("/dashboard");
    } catch (e2) {
      setErr(e2.message || "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <form className="auth-card" onSubmit={onSubmit}>
        <h2>Create Account</h2>
        {err && <div className="error">{err}</div>}

        <label htmlFor="name">Name</label>
        <input id="name" name="name" onChange={onChange} value={form.name} placeholder="Your name" />

        <label htmlFor="email">Email</label>
        <input id="email" name="email" type="email" onChange={onChange} value={form.email} placeholder="you@example.com" required />

        <label htmlFor="password">Password</label>
        <input id="password" name="password" type="password" onChange={onChange} value={form.password} placeholder="Min 6 characters" required />

        <label htmlFor="domain">Primary Domain (Optional)</label>
        <input id="domain" name="domain" onChange={onChange} value={form.domain} placeholder="e.g., example.com" />
        <small style={{color: '#94a3b8', fontSize: '0.8rem', marginTop: '4px', display: 'block'}}>
          Add your main domain for threat testing. You can add more domains later.
        </small>

        <button className="btn" type="submit" disabled={loading}>
          {loading ? "Creating..." : "Register"}
        </button>

        <p className="switch">
          Already have an account? <Link to="/login">Login</Link>
        </p>
      </form>
    </div>
  );
};

export default Register;
