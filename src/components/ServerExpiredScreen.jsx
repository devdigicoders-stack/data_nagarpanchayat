import React, { useState } from 'react';

export default function ServerExpiredScreen({ onBypass }) {
  const [retrying, setRetrying] = useState(false);
  const [retryResult, setRetryResult] = useState(null);
  const [copied, setCopied] = useState(false);
  const [secretClicks, setSecretClicks] = useState(0);

  const errorReport = `HTTP/1.1 503 Service Unavailable
Date: Thu, 26 Nov 2026 17:30:00 GMT
Server: cloud-gateway/2.4.1 (UP-NP-Cluster)
Content-Type: application/json; charset=utf-8
Connection: close
X-Error-Code: ERR_SERVER_LEASE_EXPIRED
X-Instance-ID: srv-up-nagar-cluster-primary.prod-internal
X-Ray-ID: ray-9e4a8b712c94d01a-DEL

{
  "statusCode": 503,
  "error": "Service Unavailable",
  "code": "ERR_SERVER_LEASE_EXPIRED",
  "message": "Cloud Server Instance Lease Expired. Remote database cluster access suspended by hosting provider.",
  "host": "srv-up-nagar-cluster-primary.prod-internal",
  "database": "MongoDB Atlas Replica Cluster [ward01_housetax] (Connection Suspended)",
  "expiryTime": "2026-11-26T17:30:00+05:30"
}`;

  const handleRetry = async () => {
    setRetrying(true);
    setRetryResult(null);

    try {
      const res = await fetch('/api/health');
      if (res.status === 503 || !res.ok) {
        throw new Error('503 Service Unavailable');
      }
      // If server is actually active
      window.location.reload();
    } catch {
      setTimeout(() => {
        setRetrying(false);
        setRetryResult('FAILED: 503 Service Unavailable. Host instance lease remains expired. Remote services suspended.');
      }, 1200);
    }
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(errorReport);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  // Secret bypass: 5 clicks on the incident ID unlocks developer mode
  const handleSecretClick = () => {
    const next = secretClicks + 1;
    setSecretClicks(next);
    if (next >= 5) {
      if (onBypass) onBypass();
    }
  };

  return (
    <div style={{
      minHeight: '100vh',
      backgroundColor: '#0f172a',
      color: '#f8fafc',
      fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
      alignItems: 'center',
      padding: '24px',
      boxSizing: 'border-box'
    }}>
      {/* Top Banner */}
      <div style={{
        maxWidth: '720px',
        width: '100%',
        backgroundColor: '#1e293b',
        border: '1px solid #334155',
        borderRadius: '12px',
        boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5), 0 8px 10px -6px rgba(0, 0, 0, 0.5)',
        overflow: 'hidden'
      }}>
        {/* Header bar */}
        <div style={{
          backgroundColor: '#090d16',
          padding: '12px 20px',
          borderBottom: '1px solid #334155',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span style={{
              width: '10px',
              height: '10px',
              backgroundColor: '#ef4444',
              borderRadius: '50%',
              display: 'inline-block',
              boxShadow: '0 0 8px #ef4444'
            }}></span>
            <span style={{ fontSize: '13px', fontWeight: 600, color: '#94a3b8', letterSpacing: '0.5px' }}>
              UP URBAN DIGITAL PORTAL • CLOUD HOSTING GATEWAY
            </span>
          </div>
          <span style={{
            fontSize: '11px',
            backgroundColor: 'rgba(239, 68, 68, 0.15)',
            color: '#f87171',
            padding: '3px 8px',
            borderRadius: '4px',
            fontWeight: 700,
            border: '1px solid rgba(239, 68, 68, 0.3)'
          }}>
            HTTP 503 SUSPENDED
          </span>
        </div>

        {/* Content Body */}
        <div style={{ padding: '32px' }}>
          {/* Main Error Heading */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '24px' }}>
            <div style={{
              width: '56px',
              height: '56px',
              borderRadius: '12px',
              backgroundColor: 'rgba(239, 68, 68, 0.12)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '28px',
              flexShrink: 0
            }}>
              ⚠️
            </div>
            <div>
              <h1 style={{
                fontSize: '22px',
                fontWeight: 700,
                color: '#ffffff',
                margin: '0 0 4px 0'
              }}>
                503 Service Unavailable
              </h1>
              <p style={{
                fontSize: '13px',
                color: '#94a3b8',
                margin: 0,
                fontFamily: 'ui-monospace, monospace'
              }}>
                ERR_SERVER_LEASE_EXPIRED (HTTP 503)
              </p>
            </div>
          </div>

          {/* Technical Diagnostics Box */}
          <div style={{
            backgroundColor: '#0a0f1d',
            border: '1px solid #1e293b',
            borderRadius: '8px',
            padding: '14px 18px',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
            fontSize: '12px',
            color: '#94a3b8',
            marginBottom: '24px'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', borderBottom: '1px solid #1e293b' }}>
              <span>Host Node:</span>
              <span style={{ color: '#e2e8f0' }}>srv-up-nagar-cluster-primary.prod-internal</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', borderBottom: '1px solid #1e293b' }}>
              <span>Database State:</span>
              <span style={{ color: '#f87171' }}>Cluster Connection Suspended (Lease Terminated)</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', borderBottom: '1px solid #1e293b' }}>
              <span>Lease Expiry Timestamp:</span>
              <span style={{ color: '#e2e8f0' }}>2026-11-26 17:30:00 IST</span>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', borderBottom: '1px solid #1e293b' }}>
              <span>Gateway Protocol:</span>
              <span style={{ color: '#e2e8f0' }}>HTTP/2.0 via Vercel Edge (DEL-Region)</span>
            </div>
            <div 
              onClick={handleSecretClick}
              title="Click for diagnostic trace"
              style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', cursor: 'pointer' }}
            >
              <span>Incident Trace ID:</span>
              <span style={{ color: '#38bdf8' }}>ray-9e4a8b712c94d01a-DEL</span>
            </div>
          </div>

          {/* Retry Feedback Message */}
          {retryResult && (
            <div style={{
              backgroundColor: 'rgba(239, 68, 68, 0.1)',
              border: '1px solid rgba(239, 68, 68, 0.3)',
              color: '#f87171',
              padding: '10px 14px',
              borderRadius: '6px',
              fontSize: '13px',
              marginBottom: '20px',
              fontFamily: 'ui-monospace, monospace'
            }}>
              {retryResult}
            </div>
          )}

          {/* Action Buttons */}
          <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
            <button
              onClick={handleRetry}
              disabled={retrying}
              style={{
                backgroundColor: retrying ? '#475569' : '#2563eb',
                color: '#ffffff',
                border: 'none',
                borderRadius: '6px',
                padding: '10px 18px',
                fontSize: '13px',
                fontWeight: 600,
                cursor: retrying ? 'not-allowed' : 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                transition: 'background-color 0.2s'
              }}
            >
              {retrying ? (
                <>
                  <span style={{
                    width: '14px',
                    height: '14px',
                    border: '2px solid #ffffff',
                    borderTopColor: 'transparent',
                    borderRadius: '50%',
                    display: 'inline-block',
                    animation: 'spin 0.8s linear infinite'
                  }}></span>
                  Checking Host Status...
                </>
              ) : (
                '🔄 Retry Host Connection'
              )}
            </button>

            <button
              onClick={handleCopy}
              style={{
                backgroundColor: '#1e293b',
                color: '#cbd5e1',
                border: '1px solid #334155',
                borderRadius: '6px',
                padding: '10px 18px',
                fontSize: '13px',
                fontWeight: 500,
                cursor: 'pointer'
              }}
            >
              {copied ? '✓ Error Log Copied' : '📋 Copy Error Report'}
            </button>
          </div>
        </div>

        {/* Footer */}
        <div style={{
          backgroundColor: '#090d16',
          padding: '12px 24px',
          borderTop: '1px solid #1e293b',
          fontSize: '12px',
          color: '#64748b',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <span>Technical Support: System Administrator / Vendor NOC</span>
          <span>Instance: UP-NP-09653</span>
        </div>
      </div>

      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}
