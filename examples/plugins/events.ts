import { createOverhead } from 'overhead-js/react';

export const Editor = createOverhead<{
  'draft:saved': string;
  'draft:restore': string;
}>();
