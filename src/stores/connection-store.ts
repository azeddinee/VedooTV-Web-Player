import { create } from 'zustand';
import { ApiError, connectPlaylist, deleteConnection, postConnection, postVedooTVConnection } from '../lib/api';
import type {
  AccountInfo,
  ApiErrorCode,
  ConnectionCredentials,
  ConnectionStatus,
} from '../types/models';

interface ConnectionState {
  status: ConnectionStatus;
  connectionId: string | null;
  account: AccountInfo | null;
  errorCode: ApiErrorCode | null;
  errorMessage: string | null;
  /** Set when the active session came from a saved playlist. */
  lastPlaylistId: string | null;
}

interface ConnectionActions {
  connect: (credentials: ConnectionCredentials) => Promise<void>;
  connectVedooTV: () => Promise<boolean>;
  connectSaved: (playlistId: string) => Promise<void>;
  disconnect: () => Promise<void>;
  reset: () => void;
}

type ConnectionStore = ConnectionState & ConnectionActions;

const initialState: ConnectionState = {
  status: 'disconnected',
  connectionId: null,
  account: null,
  errorCode: null,
  errorMessage: null,
  lastPlaylistId: null,
};

export const useConnectionStore = create<ConnectionStore>()((set, get) => ({
  ...initialState,

  connect: async (credentials) => {
    set({ status: 'connecting', errorCode: null, errorMessage: null });
    try {
      const result = await postConnection(credentials);
      set({
        status: 'connected',
        connectionId: result.connectionId,
        account: result.account,
        errorCode: null,
        errorMessage: null,
        lastPlaylistId: null,
      });
    } catch (error) {
      set({
        status: 'error',
        errorCode: error instanceof ApiError ? error.code : 'NETWORK_ERROR',
        errorMessage: error instanceof Error ? error.message : 'Unable to connect to the provider.',
      });
    }
  },

  connectVedooTV: async () => {
    set({ status: 'connecting', errorCode: null, errorMessage: null });
    try {
      const result = await postVedooTVConnection();
      set({
        status: 'connected',
        connectionId: result.connectionId,
        account: result.account,
        errorCode: null,
        errorMessage: null,
        lastPlaylistId: null,
      });
      return true;
    } catch (error) {
      const code = error instanceof ApiError ? error.code : 'NETWORK_ERROR';
      set({
        status: code === 'AUTH_FAILED' ? 'disconnected' : 'error',
        connectionId: null,
        account: null,
        errorCode: code,
        errorMessage: error instanceof Error ? error.message : 'Unable to connect to VedooTV.',
        lastPlaylistId: null,
      });
      return false;
    }
  },

  connectSaved: async (playlistId) => {
    set({ status: 'connecting', errorCode: null, errorMessage: null });
    try {
      const result = await connectPlaylist(playlistId);
      set({
        status: 'connected',
        connectionId: result.connectionId,
        account: result.account,
        errorCode: null,
        errorMessage: null,
        lastPlaylistId: result.playlistId ?? playlistId,
      });
    } catch (error) {
      set({
        status: 'error',
        errorCode: error instanceof ApiError ? error.code : 'NETWORK_ERROR',
        errorMessage: error instanceof Error ? error.message : 'Unable to connect to the provider.',
      });
    }
  },

  disconnect: async () => {
    const { connectionId } = get();
    if (connectionId !== null) {
      try {
        await deleteConnection(connectionId);
      } catch {
        // The session may already be gone server-side; nothing to recover.
      }
    }
    get().reset();
  },

  reset: () => set({ ...initialState }),
}));
