import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { EmailStatus } from '../api/types';

/** The backend session of the logged-in login (`subject`), recorded once per login. */
export interface SessionState {
  readonly subject?: string;
  readonly userAccountId?: string;
  readonly emailStatus?: EmailStatus;
}

const initialState: SessionState = {};

/** Who is logged in, as the backend knows them. */
export const sessionSlice = createSlice({
  name: 'session',
  initialState,
  reducers: {
    sessionStarted(_state, action: PayloadAction<Required<SessionState>>) {
      return action.payload;
    },
    emailNotVerified(state) {
      return { ...state, emailStatus: state.emailStatus === 'VERIFIED' ? 'PROVIDED' : state.emailStatus };
    },
    sessionEnded() {
      return {};
    },
  },
});

export const { sessionStarted, emailNotVerified, sessionEnded } = sessionSlice.actions;
