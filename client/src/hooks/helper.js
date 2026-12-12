/**
 * Backend API URL Configuration
 * Automatically selects the correct API URL based on environment
 */

const isProduction = import.meta.env.PROD;
const devUrl = import.meta.env.VITE_API_BASE_URL;
const prodUrl = import.meta.env.VITE_PRODUCTION_API_URL;

// In production prefer VITE_PRODUCTION_API_URL, falling back to VITE_API_BASE_URL, then localhost
const backEndURL = isProduction ? prodUrl || devUrl : devUrl;

const cleanBackEndURL = backEndURL?.replace(/\/$/, '') || 'http://localhost:5000';

if (import.meta.env.DEV) {
  console.log(`Environment: ${isProduction ? 'Production' : 'Development'}`);
  console.log(`Backend URL: ${cleanBackEndURL}`);
}

try {
  new URL(cleanBackEndURL);
} catch {
  console.error('Invalid backend URL format:', cleanBackEndURL);
}

export default cleanBackEndURL;
