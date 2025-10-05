import React, { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { auth, db } from "../firebase";
import { ref, onValue } from "firebase/database";
import "../styles/dashboard.css";

// import the component
import ThreatGenerator from "../components/ThreatGenerator";

const Dashboard = () => {
  const [profile, setProfile] = useState(null);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (u) => {
      if (!u) return;
      const profRef = ref(db, `users/${u.uid}`);
      onValue(profRef, (snap) => setProfile(snap.val()));
    });
    return () => unsub();
  }, []);

  return (
    <>
      {/* Full-width gradient welcome strip */}
      <div className="welcome-banner">
        <div className="welcome-inner">
          <h2>Welcome</h2>
          {profile ? (
            <>
              <div className="profile-row">
                <span className="label">Name:</span>
                <span>{profile.name || "-"}</span>
              </div>
              <div className="profile-row">
                <span className="label">Email:</span>
                <span>{profile.email}</span>
              </div>
            </>
          ) : (
            <div>Loading profile…</div>
          )}
        </div>
      </div>

      {/* Content area below the banner */}
      <div className="content-wrap">
        <ThreatGenerator />
      </div>
    </>
  );
};

export default Dashboard;
