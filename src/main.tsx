import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import './styles/tokens.css';
import './styles/base.css';
import './styles/layout.css';
import './styles/overlays.css';
import './styles/dashboard.css';
import './styles/routine.css';
import './styles/products.css';
import './styles/journal.css';
import './styles/progress.css';
import './styles/settings.css';
import './styles/onboarding.css';
import './styles/polish.css';
import App from './App';

createRoot(document.getElementById('root')!).render(<App />);
