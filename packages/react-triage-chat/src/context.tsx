import { createContext, useContext } from 'react';
import type { TriageMessages } from './i18n/messages';
import { enMessages } from './i18n/messages';
import type { TriageClassNames } from './theme/classNames';

export interface UIContextValue {
  readonly t: TriageMessages;
  readonly classNames: TriageClassNames;
  /** Element inside the themed root that Radix portals render into. */
  readonly portalContainer: HTMLElement | null;
  readonly dir: 'ltr' | 'rtl';
}

export const UIContext = createContext<UIContextValue>({
  t: enMessages,
  classNames: {},
  portalContainer: null,
  dir: 'ltr',
});

export function useUI(): UIContextValue {
  return useContext(UIContext);
}
