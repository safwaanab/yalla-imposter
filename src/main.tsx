import { render } from 'preact';
import { useEffect } from 'preact/hooks';
import '@fontsource-variable/baloo-bhaijaan-2/wght.css';
import './style.css';
import { TRIAL } from './device';
import { startNav, useRoute } from './nav';
import { useStore } from './store';
import { Cats, Home, How, Names, Setup } from './ui/menu';
import { Game } from './ui/play';
import { About, Settings } from './ui/settings';
import { Bank, MyCategory, Teacher } from './ui/teacher';

function App() {
  const s = useStore(), [r, arg = ''] = useRoute().split(':');
  useEffect(() => { document.documentElement.classList.toggle('calm', s.settings.reduced); }, [s.settings.reduced]);
  switch (r) {
    case 'game': return <Game />;
    case 'setup': return <Setup />;
    case 'names': return <Names />;
    case 'cats': return <Cats />;
    case 'how': return <How />;
    case 'settings': return <Settings />;
    case 'teacher': return <Teacher />;
    case 'bank': return <Bank />;
    case 'mycat': return <MyCategory key={arg} id={arg} />;
    case 'about': return <About page={arg || 'privacy'} />;
    default: return <Home />;
  }
}
startNav();
render(<App />, document.getElementById('app')!);

if (import.meta.env.PROD && 'serviceWorker' in navigator && !TRIAL) {
  addEventListener('load', () => { navigator.serviceWorker.register('./sw.js').catch(() => { /* still plays online */ }); });
}
