import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import type { Nickname } from '../api/types';

/** Nicknames by account id. A nickname never changes, so they are kept for good. */
export interface NicknamesState {
  readonly byAccount: Readonly<Record<string, { readonly nicknameKey: string; readonly nickname: string }>>;
}

const initialState: NicknamesState = { byAccount: {} };

/** Known nicknames of other users. */
export const nicknamesSlice = createSlice({
  name: 'nicknames',
  initialState,
  reducers: {
    nicknamesLoaded(state, action: PayloadAction<readonly Nickname[]>) {
      const byAccount = { ...state.byAccount };
      for (const { accountId, nicknameKey, nickname } of action.payload) byAccount[accountId] = { nicknameKey, nickname };
      return { byAccount };
    },
  },
});

export const { nicknamesLoaded } = nicknamesSlice.actions;
