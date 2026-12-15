import {
    createContext,
    useCallback,
    useContext,
    useMemo,
    useState,
    type ReactNode,
  } from 'react';
  import type { MediaSettings } from '../types/room.types';
  
  interface MediaSettingsContextValue {
    settings: MediaSettings;
    updateSettings: (partial: Partial<MediaSettings>) => void;
    resetSettings: () => void;
  }
  
  const DEFAULT_SETTINGS: MediaSettings = {
    displayName: '',
    camEnabled: true,
    micEnabled: true,
    videoDeviceId: '',
    audioInputDeviceId: '',
    audioOutputDeviceId: '',
  };
  
  const MediaSettingsContext = createContext<MediaSettingsContextValue | null>(null);
  
  export function MediaSettingsProvider({ children }: { children: ReactNode }) {
    const [settings, setSettings] = useState<MediaSettings>(DEFAULT_SETTINGS);
  
    const updateSettings = useCallback((partial: Partial<MediaSettings>) => {
      setSettings((prev) => ({ ...prev, ...partial }));
    }, []);
  
    const resetSettings = useCallback(() => {
      setSettings(DEFAULT_SETTINGS);
    }, []);
  
    const value = useMemo(
      () => ({ settings, updateSettings, resetSettings }),
      [settings, updateSettings, resetSettings],
    );
  
    return (
      <MediaSettingsContext.Provider value={value}>
        {children}
      </MediaSettingsContext.Provider>
    );
  }
  
  export function useMediaSettings(): MediaSettingsContextValue {
    const context = useContext(MediaSettingsContext);
    if (!context) {
      throw new Error('useMediaSettings must be used inside MediaSettingsProvider.');
    }
    return context;
  }