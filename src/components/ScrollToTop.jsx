import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

function ScrollToTop() {
  const { pathname, hash } = useLocation();

  useEffect(() => {
    // Respetar enlaces directos como /#servicios en los recordatorios.
    const destino = hash && document.getElementById(hash.slice(1));
    if (destino) {
      destino.scrollIntoView();
      return;
    }
    window.scrollTo(0, 0);
  }, [pathname, hash]);

  return null;
}

export default ScrollToTop;
