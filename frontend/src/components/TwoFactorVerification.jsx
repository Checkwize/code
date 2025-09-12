import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import toast from 'react-hot-toast';
import LoadingOverlay from './LoadingOverlay';

const TwoFactorVerification = ({ userId, onVerificationComplete, onBackToLogin }) => {
  const navigate = useNavigate();
  const { hydrateFromToken } = useAuth();
  const [loading, setLoading] = useState(false);
  const [verificationCode, setVerificationCode] = useState('');

  const API_BASE_URL = import.meta.env.VITE_API_URL || 
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' 
      ? 'http://localhost:3000/api' 
      : 'https://hire-shield-backend.onrender.com/api');

  const verify2FA = async (e) => {
    e.preventDefault();
    
    if (!verificationCode || verificationCode.length !== 6) {
      toast.error('Please enter a valid 6-digit code');
      return;
    }

    try {
      setLoading(true);
      
      const response = await fetch(`${API_BASE_URL}/2fa/verify`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ userId, token: verificationCode })
      });

      const data = await response.json();
      
      if (data.success) {
        toast.success('2FA verification successful!');
        if (data.token) {
          await hydrateFromToken(data.token);
        }
        if (onVerificationComplete) {
          onVerificationComplete();
        } else {
          // Redirect to admin dashboard
          navigate('/admin');
        }
      } else {
        toast.error(data.message || 'Invalid verification code');
      }
    } catch (error) {
      console.error('2FA verification error:', error);
      toast.error('Failed to verify 2FA code');
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <LoadingOverlay />;
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-emerald-900 to-slate-900 flex items-center justify-center px-4 py-8">
      <div className="max-w-md w-full bg-white/95 backdrop-blur-sm border border-white/20 rounded-2xl p-6 shadow-2xl my-8">
        <div className="text-center mb-6">
          <div className="w-12 h-12 bg-emerald-100 rounded-full flex items-center justify-center mx-auto mb-3">
            <svg className="w-6 h-6 text-emerald-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-gray-800 mb-2">Two-Factor Authentication</h2>
          <p className="text-gray-600 text-sm">
            Enter the 6-digit code from your authenticator app to continue
          </p>
        </div>

        <form onSubmit={verify2FA} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-2">
              Verification Code
            </label>
            <input
              type="text"
              value={verificationCode}
              onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="w-full rounded-xl border-2 border-gray-200 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all duration-200 text-center text-2xl font-mono tracking-widest"
              placeholder="000000"
              maxLength={6}
              required
              autoFocus
            />
            <p className="text-xs text-gray-500 mt-2 text-center">
              Open your authenticator app and enter the current 6-digit code
            </p>
          </div>

          <button
            type="submit"
            className="w-full px-6 py-4 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-700 text-white font-semibold hover:from-emerald-700 hover:to-emerald-800 transition-all duration-200 transform hover:scale-[1.02] shadow-lg cursor-pointer"
          >
            Verify & Continue
          </button>
        </form>

        <div className="mt-4 text-center space-y-2">
          <button
            onClick={() => {
              if (onBackToLogin) {
                onBackToLogin();
              } else {
                // Fallback: Clear any pending tokens and go back to login
                window.pendingTwoFAToken = null;
                navigate('/login', { replace: true });
              }
            }}
            className="text-emerald-600 hover:text-emerald-700 text-sm font-medium transition-colors duration-200 cursor-pointer"
          >
            ← Back to Login
          </button>
          <p className="text-sm text-gray-500">
            Having trouble? Contact your super admin for assistance.
          </p>
        </div>
      </div>
    </div>
  );
};

export default TwoFactorVerification;
