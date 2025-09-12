import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import LoadingOverlay from './LoadingOverlay';
import { useAuth } from '../context/AuthContext';

const TwoFactorSetup = ({ userId, onSetupComplete, onBackToLogin }) => {
  const navigate = useNavigate();
  const { hydrateFromToken } = useAuth();
  const [loading, setLoading] = useState(false);
  const [qrCode, setQrCode] = useState('');
  const [secret, setSecret] = useState('');
  const [verificationCode, setVerificationCode] = useState('');
  const [step, setStep] = useState(1); // 1: Setup, 2: Verify

  const API_BASE_URL = import.meta.env.VITE_API_URL || 
    (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1' 
      ? 'http://localhost:3000/api' 
      : 'https://hire-shield-backend.onrender.com/api');

  useEffect(() => {
    initiate2FASetup();
  }, []);

  const initiate2FASetup = async () => {
    try {
      setLoading(true);
      const storedToken = localStorage.getItem('token');
      const authToken = (userId && window?.pendingTwoFAToken) || storedToken;
      
      const response = await fetch(`${API_BASE_URL}/2fa/setup`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(authToken ? { 'Authorization': `Bearer ${authToken}` } : {})
        },
        body: JSON.stringify({ userId })
      });

      const data = await response.json();
      
      if (data.success) {
        setQrCode(data.qrCode);
        setSecret(data.secret);
        setStep(2);
        toast.success('2FA setup initiated. Please scan the QR code with your authenticator app.');
      } else {
        toast.error(data.message || 'Failed to initiate 2FA setup');
      }
    } catch (error) {
      console.error('2FA setup error:', error);
      toast.error('Failed to initiate 2FA setup');
    } finally {
      setLoading(false);
    }
  };

  const verifySetup = async (e) => {
    e.preventDefault();
    
    if (!verificationCode || verificationCode.length !== 6) {
      toast.error('Please enter a valid 6-digit code');
      return;
    }

    try {
      setLoading(true);
      
      const response = await fetch(`${API_BASE_URL}/2fa/verify-setup`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ userId, token: verificationCode })
      });

      const data = await response.json();
      
      if (data.success) {
        toast.success('2FA setup completed successfully!');
        if (data.token) {
          await hydrateFromToken(data.token);
        }
        if (onSetupComplete) {
          onSetupComplete();
        } else {
          navigate('/admin');
        }
      } else {
        toast.error(data.message || 'Invalid verification code');
      }
    } catch (error) {
      console.error('2FA verification error:', error);
      toast.error('Failed to verify 2FA setup');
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
          <h2 className="text-xl font-bold text-gray-800 mb-2">Two-Factor Authentication Setup</h2>
          <p className="text-gray-600 text-sm">
            {step === 1 ? 'Setting up 2FA for your admin account...' : 'Scan the QR code with your authenticator app'}
          </p>
        </div>

        {step === 1 && (
          <div className="text-center">
            <img src="./hire_logo.png" alt="Loading" className="w-12 h-12 mx-auto mb-4" />
            <p className="text-gray-600">Initializing 2FA setup...</p>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div className="text-center">
              <div className="bg-white p-3 rounded-lg inline-block mb-4">
                <img src={qrCode} alt="2FA QR Code" className="w-40 h-40" />
              </div>
              <p className="text-sm text-gray-600 mb-3">
                Scan this QR code with your authenticator app (Google Authenticator, Authy, etc.)
              </p>
              <div className="bg-gray-100 p-2 rounded-lg">
                <p className="text-xs text-gray-700 font-mono break-all">
                  Manual entry code: {secret}
                </p>
              </div>
            </div>

            <form onSubmit={verifySetup} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-gray-700 mb-2">
                  Verification Code
                </label>
                <input
                  type="text"
                  value={verificationCode}
                  onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="w-full rounded-xl border-2 border-gray-200 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-emerald-500 transition-all duration-200 text-center text-lg font-mono tracking-widest"
                  placeholder="000000"
                  maxLength={6}
                  required
                />
                <p className="text-xs text-gray-500 mt-1">
                  Enter the 6-digit code from your authenticator app
                </p>
              </div>

              <button
                type="submit"
                className="w-full px-6 py-4 rounded-xl bg-gradient-to-r from-emerald-600 to-emerald-700 text-white font-semibold hover:from-emerald-700 hover:to-emerald-800 transition-all duration-200 transform hover:scale-[1.02] shadow-lg"
              >
                Verify & Complete Setup
              </button>
            </form>

            <div className="text-center">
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
                className="text-emerald-600 hover:text-emerald-700 text-sm font-medium transition-colors duration-200"
              >
                ← Back to Login
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default TwoFactorSetup;
