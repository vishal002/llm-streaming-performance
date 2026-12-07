import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles.css';
// No StrictMode on purpose: it double-renders in dev and would distort the render counters.
createRoot(document.getElementById('root')).render(<App />);
