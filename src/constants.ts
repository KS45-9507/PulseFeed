/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { SentimentType } from './types';

export const COLORS = {
  1: 'from-rose-600/20 via-black to-black',
  2: 'from-orange-500/20 via-black to-black',
  3: 'from-purple-600/20 via-black to-black',
  4: 'from-cyan-500/20 via-black to-black',
  5: 'from-fuchsia-500/20 via-black to-black',
};

export const ACCENTS = {
  1: '#ff4b4b', // Neon Red
  2: '#ff8a3d', // Vibrant Orange/Coral
  3: '#bf5af2', // Neon Purple
  4: '#00d2ff', // Electric Cyan
  5: '#ff007a', // Neon Pink/Fuchsia
};

export const SENTIMENT_TAGS: SentimentType[] = [
  'Buggy',
  'Fast',
  'Confusing',
  'Elegant',
  'Clunky',
  'Smooth',
];

export const ANIMAL_NAMES = [
  'Radiant Rhino',
  'Neon Numbat',
  'Electric Eagle',
  'Cosmic Cat',
  'Vibrant Viper',
  'Glowing Gecko',
  'Pulsing Panther',
  'Lunar Lynx',
];

export const INITIAL_FEEDBACK = [
  {
    id: '1',
    rating: 5,
    sentiment: 'Elegant',
    comment: 'The responsiveness of the dashboard is incredible. Best in class UX.',
    timestamp: Date.now() - 1000 * 60 * 5,
    userName: 'Neon Numbat',
    userAvatar: '🦎',
    userId: 'system',
  },
  {
    id: '2',
    rating: 4,
    sentiment: 'Fast',
    comment: 'Significant speed improvements since the last build. Transition animations are buttery smooth.',
    timestamp: Date.now() - 1000 * 60 * 12,
    userName: 'Electric Eagle',
    userAvatar: '🦅',
    userId: 'system',
  },
  {
    id: '3',
    rating: 2,
    sentiment: 'Confusing',
    comment: 'Finding the advanced settings menu took way longer than expected.',
    timestamp: Date.now() - 1000 * 60 * 25,
    userName: 'Clunky Crab',
    userAvatar: '🦀',
    userId: 'system',
  },
];
