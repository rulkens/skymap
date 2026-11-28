/**
 * Eye bench — entry point. Imports the shared design tokens so the Panel and Slider wear the
 * app's look, then mounts the React shell.
 */
import '../../shared/src/styles/global.css';
import { createRoot } from 'react-dom/client';
import App from './ui/App/App';

const root = document.getElementById('root');
if (!root) throw new Error('Eye bench: #root element not found');

createRoot(root).render(<App />);
