import '@testing-library/jest-dom/vitest';
import 'fake-indexeddb/auto';
import { i18n } from '../i18n/i18n';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';

// Tests speak English whatever the machine's time zone (on Poland's, Oryo would start in Polish).
await i18n.changeLanguage('en');

afterEach(() => cleanup());
