


import React, { useEffect, useState } from "react";
import { Player } from "@lottiefiles/react-lottie-player";
import "../styles/ThreatGenerator.css";

// Utils
import { generateRandomIP } from "../utils/firewall-utils";

// Firebase (sender app)
import { auth, db } from "../firebase";
import {
  ref,
  push,
  set,
  update,
  serverTimestamp,
  onValue,
  off,
} from "firebase/database";

const TOTAL_FIREWALLS = 4;

const ThreatGenerator = ({ onThreatGenerated }) => {
  const [threatTypes, setThreatTypes] = useState({
    WLAN: { selected: false, level: null },
    TCPIP: { selected: false, level: null },
    HTTP: { selected: false, level: null },
    Firewall: { selected: false, level: null },
    DoS: { selected: false, level: null },
  });

  const [generatedIP, setGeneratedIP] = useState(null);
  const [alertVisible, setAlertVisible] = useState(false); // after generate
  const [sentVisible, setSentVisible] = useState(false);   // after send
  const [threatGenerated, setThreatGenerated] = useState(false);
  const [lastThreatKey, setLastThreatKey] = useState(null);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false); // hide "Send Hacking" once sent

  // 🔎 New: listen for the receiver's result
  const [inboxKey, setInboxKey] = useState(null);
  const [preOptCount, setPreOptCount] = useState(null); // number or null

  // 🌐 Domain-related state
  const [userDomains, setUserDomains] = useState([]);
  const [selectedDomains, setSelectedDomains] = useState([]);
  const [attackMode, setAttackMode] = useState('specific'); // 'specific' or 'all'
  const [newDomain, setNewDomain] = useState('');
  const [showDomainManager, setShowDomainManager] = useState(false);

  const handleCheckboxChange = (type, level) => {
    setThreatTypes((prev) => ({
      ...prev,
      [type]: { ...prev[type], selected: true, level },
    }));
  };

  const selectedThreats = () =>
    Object.entries(threatTypes)
      .filter(([, v]) => v.selected && v.level)
      .map(([k, v]) => ({ type: k, level: v.level }));

  // 🌐 Domain management functions
  const addDomain = async () => {
    if (!newDomain.trim()) {
      alert('Please enter a valid domain');
      return;
    }

    try {
      const user = auth.currentUser;
      if (!user) return;

      const domainKey = push(ref(db, `users/${user.uid}/domains`)).key;
      await set(ref(db, `users/${user.uid}/domains/${domainKey}`), {
        id: domainKey,
        name: newDomain.trim(),
        createdAt: serverTimestamp(),
      });

      setNewDomain('');
    } catch (err) {
      console.error('Failed to add domain:', err);
      alert('Failed to add domain');
    }
  };

  const removeDomain = async (domainId) => {
    try {
      const user = auth.currentUser;
      if (!user) return;

      await set(ref(db, `users/${user.uid}/domains/${domainId}`), null);
      setSelectedDomains(prev => prev.filter(id => id !== domainId));
    } catch (err) {
      console.error('Failed to remove domain:', err);
      alert('Failed to remove domain');
    }
  };

  const handleDomainSelect = (domainId) => {
    setSelectedDomains(prev => {
      if (prev.includes(domainId)) {
        return prev.filter(id => id !== domainId);
      } else {
        return [...prev, domainId];
      }
    });
  };

  const getTargetDomains = () => {
    if (attackMode === 'all') {
      return userDomains;
    } else {
      return userDomains.filter(domain => selectedDomains.includes(domain.id));
    }
  };

  // Attach a listener to /incomingThreats/{inboxKey}/preOptimizationBreachedCount
  useEffect(() => {
    if (!inboxKey) return;

    const countRef = ref(
      db,
      `incomingThreats/${inboxKey}/preOptimizationBreachedCount`
    );

    const unsub = onValue(countRef, (snap) => {
      const val = snap.val();
      if (typeof val === "number") {
        setPreOptCount(val);
      }
    });

    // cleanup when inboxKey changes/unmounts
    return () => off(countRef);
  }, [inboxKey]);

  // 🌐 Load user domains on component mount
  useEffect(() => {
    const loadUserDomains = async () => {
      try {
        const user = auth.currentUser;
        if (!user) return;

        const domainsRef = ref(db, `users/${user.uid}/domains`);
        const unsub = onValue(domainsRef, (snap) => {
          const domainsData = snap.val();
          if (domainsData) {
            const domains = Object.values(domainsData);
            setUserDomains(domains);
          } else {
            setUserDomains([]);
          }
        });

        return () => off(domainsRef);
      } catch (err) {
        console.error('Failed to load user domains:', err);
      }
    };

    loadUserDomains();
  }, []);

  const generateThreat = async () => {
    const hasSelected = Object.values(threatTypes).some((t) => t.selected);
    if (!hasSelected) {
      alert("Please select at least one threat type");
      return;
    }

    // Check domain selection for specific mode
    if (attackMode === 'specific' && selectedDomains.length === 0) {
      alert("Please select at least one domain to target, or switch to 'All Domains' mode");
      return;
    }

    const ip = generateRandomIP();
    const targetDomains = getTargetDomains();
    
    setGeneratedIP(ip);
    setAlertVisible(true);
    setSentVisible(false);
    setSent(false); // reset for a new run
    setPreOptCount(null);
    setInboxKey(null);
    setTimeout(() => setAlertVisible(false), 2500);
    setThreatGenerated(true);

    try {
      const user = auth.currentUser;
      if (!user) {
        console.warn("No authenticated user; cannot store threat.");
        return;
      }
      const key = push(ref(db, `users/${user.uid}/threats`)).key;
      setLastThreatKey(key);

      await set(ref(db, `users/${user.uid}/threats/${key}`), {
        ip,
        types: selectedThreats(),
        targetDomains: targetDomains,
        attackMode,
        status: "generated",
        createdAt: Date.now(),
        createdAtServer: serverTimestamp(),
      });
    } catch (err) {
      console.error("Failed to store generated threat:", err);
    }
  };

  const sendHacking = async () => {
    if (!threatGenerated || !generatedIP) {
      alert("Please generate a threat first");
      return;
    }

    setSending(true);
    try {
      const user = auth.currentUser;

      // 1) Mark per-user record as sent (optional but nice)
      if (user && lastThreatKey) {
        await update(ref(db, `users/${user.uid}/threats/${lastThreatKey}`), {
          status: "sent",
          sentAt: serverTimestamp(),
        });
      }

      // 2) Fan-out to a global inbox so the receiver can read it
      const newInboxKey = push(ref(db, "incomingThreats")).key;
      const targetDomains = getTargetDomains();
      
      await set(ref(db, `incomingThreats/${newInboxKey}`), {
        ip: generatedIP,
        types: selectedThreats(),
        targetDomains: targetDomains,
        attackMode,
        status: "sent",
        sentAt: serverTimestamp(),
        fromUid: user ? user.uid : null,
        sourceKey: lastThreatKey || null,
      });

      setInboxKey(newInboxKey); // start listening for preOptimizationBreachedCount

      // Optional callback to a parent
      onThreatGenerated?.({
        ip: generatedIP,
        types: selectedThreats(),
        targetDomains: targetDomains,
        attackMode,
        threatKey: lastThreatKey,
        inboxKey: newInboxKey,
      });

      // UI: show success + hide button
      setSent(true);
      setSentVisible(true);
      setTimeout(() => setSentVisible(false), 3000);
    } catch (err) {
      console.error("Failed to send threat:", err);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="threat-generator">
      <div className="threat-header">
        <div className="threat-title">
          <h2>Threat Generator</h2>
          <span className="subtitle">Select threat parameters to initiate</span>
        </div>
        <div className="animation-container">
          <Player
            autoplay
            loop
            src="https://assets4.lottiefiles.com/packages/lf20_puciaact.json"
            style={{ height: "150px", width: "100%" }}
          />
        </div>
      </div>

      {alertVisible && (
        <div className="alert-message success">
          <i className="fas fa-check-circle" />
          Threat successfully generated.
        </div>
      )}

      {sentVisible && (
        <div className="alert-message success">
          <i className="fas fa-check-circle" />
          Threat sent successfully.
        </div>
      )}

      {/* 🌐 Domain Management Section */}
      <div className="domain-management">
        <div className="domain-header">
          <h3>
            <i className="fas fa-globe" /> Domain Targeting
          </h3>
          <button 
            className="domain-toggle-btn"
            onClick={() => setShowDomainManager(!showDomainManager)}
          >
            <i className={`fas ${showDomainManager ? 'fa-chevron-up' : 'fa-chevron-down'}`} />
            {showDomainManager ? 'Hide' : 'Manage'} Domains
          </button>
        </div>

        {showDomainManager && (
          <div className="domain-manager">
            <div className="add-domain">
              <input
                type="text"
                placeholder="Enter domain (e.g., example.com)"
                value={newDomain}
                onChange={(e) => setNewDomain(e.target.value)}
                onKeyPress={(e) => e.key === 'Enter' && addDomain()}
              />
              <button onClick={addDomain} className="add-domain-btn">
                <i className="fas fa-plus" /> Add
              </button>
            </div>

            <div className="domain-list">
              {userDomains.length === 0 ? (
                <div className="no-domains">
                  <i className="fas fa-info-circle" />
                  No domains added yet. Add domains to target specific sites.
                </div>
              ) : (
                userDomains.map((domain) => (
                  <div key={domain.id} className="domain-item">
                    <span className="domain-name">{domain.name}</span>
                    <button 
                      onClick={() => removeDomain(domain.id)}
                      className="remove-domain-btn"
                      title="Remove domain"
                    >
                      <i className="fas fa-times" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        )}

        {/* Attack Mode Selection */}
        <div className="attack-mode">
          <div className="mode-selector">
            <label className="mode-option">
              <input
                type="radio"
                name="attackMode"
                value="specific"
                checked={attackMode === 'specific'}
                onChange={(e) => setAttackMode(e.target.value)}
              />
              <span>Target Specific Domains</span>
            </label>
            <label className="mode-option">
              <input
                type="radio"
                name="attackMode"
                value="all"
                checked={attackMode === 'all'}
                onChange={(e) => setAttackMode(e.target.value)}
              />
              <span>Attack All My Domains</span>
            </label>
          </div>

          {/* Domain Selection for Specific Mode */}
          {attackMode === 'specific' && userDomains.length > 0 && (
            <div className="domain-selection">
              <div className="selection-header">
                <span>Select domains to target:</span>
                <button 
                  onClick={() => {
                    if (selectedDomains.length === userDomains.length) {
                      setSelectedDomains([]);
                    } else {
                      setSelectedDomains(userDomains.map(d => d.id));
                    }
                  }}
                  className="select-all-btn"
                >
                  {selectedDomains.length === userDomains.length ? 'Deselect All' : 'Select All'}
                </button>
              </div>
              <div className="domain-checkboxes">
                {userDomains.map((domain) => (
                  <label key={domain.id} className="domain-checkbox">
                    <input
                      type="checkbox"
                      checked={selectedDomains.includes(domain.id)}
                      onChange={() => handleDomainSelect(domain.id)}
                    />
                    <span>{domain.name}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          {/* Target Summary */}
          <div className="target-summary">
            <i className="fas fa-bullseye" />
            <span>
              {attackMode === 'all' 
                ? `Will attack all ${userDomains.length} domain(s)` 
                : `Will attack ${selectedDomains.length} selected domain(s)`
              }
            </span>
          </div>
        </div>
      </div>

      <div className="threat-protocols">
        {Object.keys(threatTypes).map((type) => (
          <div key={type} className="protocol-card">
            <div className="protocol-header">
              <h3>
                {type === "TCPIP" ? "TCP/IP" : type === "DoS" ? "Denial of Service" : type}
              </h3>
              <div className="protocol-icon">
                <i
                  className={`fas ${
                    type === "WLAN"
                      ? "fa-wifi"
                      : type === "TCPIP"
                      ? "fa-network-wired"
                      : type === "HTTP"
                      ? "fa-globe"
                      : type === "DoS"
                      ? "fa-ban"
                      : "fa-shield-alt"
                  }`}
                />
              </div>
            </div>

            <div className="level-selector">
              {["Advisory", "Warning", "Critical"].map((level) => (
                <div key={level} className="level-option">
                  <input
                    type="checkbox"
                    id={`${type}-${level}`}
                    checked={threatTypes[type].level === level}
                    onChange={() => handleCheckboxChange(type, level)}
                  />
                  <label htmlFor={`${type}-${level}`}>{level}</label>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="threat-actions">
        <button className="generate-button" onClick={generateThreat}>
          Generate Threat
        </button>

        {generatedIP && (
          <div className="ip-display">
            <div className="threat-info">
              <div className="info-row">
                <span className="ip-label">Generated Threat IP:</span>
                <span className="ip-value">{generatedIP}</span>
              </div>
              <div className="info-row">
                <span className="ip-label">Target Domains:</span>
                <span className="domain-targets">
                  {attackMode === 'all' 
                    ? `All domains (${userDomains.length})` 
                    : getTargetDomains().length > 0 
                      ? getTargetDomains().map(d => d.name).join(', ')
                      : 'No domains selected'
                  }
                </span>
              </div>
              <div className="info-row">
                <span className="ip-label">Attack Mode:</span>
                <span className="attack-mode-display">
                  {attackMode === 'all' ? 'All Domains' : 'Specific Domains'}
                </span>
              </div>
            </div>

            {!sent && (
              <button
                className="send-hack-button"
                onClick={sendHacking}
                disabled={sending}
                title={sending ? "Sending..." : "Send Hacking"}
              >
                <i className="fas fa-bug" /> {sending ? "Sending..." : "Send Hacking"}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Result panel once receiver posts back preOptimizationBreachedCount */}
      {inboxKey && preOptCount !== null && (
        <div className="result-panel">
          <div className="result-title">
            <i className="fas fa-info-circle" /> Threat Result
          </div>
          <div className="result-row">
            <span>Pre-optimization breached:</span>
            <strong>
              {preOptCount} / {TOTAL_FIREWALLS}
            </strong>
          </div>
          <div className={`result-status ${preOptCount === TOTAL_FIREWALLS ? "ok" : "warn"}`}>
            {preOptCount === TOTAL_FIREWALLS
              ? "Threat fully breached."
              : "Threat not reached completely."}
          </div>
        </div>
      )}
    </div>
  );
};

export default ThreatGenerator;
