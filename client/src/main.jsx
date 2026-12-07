import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';
import './theme.css';
import './trip-otp.css';
import './components/bihar-route-picker.css';
import './production-polish.css';
createRoot(document.getElementById('root')).render(<React.StrictMode><App /></React.StrictMode>);
