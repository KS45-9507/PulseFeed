/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Feedback {
  id: string;
  rating: number;
  sentiment: string;
  comment?: string;
  timestamp: number;
  userName: string;
  userAvatar: string;
  userId: string;
}

export type SentimentType = 'Buggy' | 'Fast' | 'Confusing' | 'Elegant' | 'Clunky' | 'Smooth';

export interface SentimentStats {
  tag: SentimentType;
  count: number;
}
