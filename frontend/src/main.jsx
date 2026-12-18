import React from 'react';
import { createRoot } from 'react-dom/client';
import Store from './store.jsx';
import Admin from './admin.jsx';
import Account from './account.jsx';
import './style.css';

const path = location.pathname.replace(/\/$/, '');
const Page = path === '/admin' ? Admin : path === '/login' ? Account : Store;
createRoot(document.getElementById('root')).render(<Page />);
