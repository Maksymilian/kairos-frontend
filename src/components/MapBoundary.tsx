import { Component, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import ui from './ui.module.css';

function MapUnavailable() {
  const { t } = useTranslation();
  return <p className={ui.hint}>{t('common.mapUnavailable')}</p>;
}

/**
 * Keeps a screen working when its map fails: the map's code downloads on demand and can fail when the connection
 * drops meanwhile (the browser then keeps that failure until a reload). Without it, the whole screen became an error page.
 */
export class MapBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  override render(): ReactNode {
    return this.state.failed ? <MapUnavailable /> : this.props.children;
  }
}
