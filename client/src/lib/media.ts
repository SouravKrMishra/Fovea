export function isRearCameraTrack(track?: MediaStreamTrack | null): boolean {
    if (!track) return false;
  
    const settings = track.getSettings?.();
    if (settings?.facingMode === 'environment') return true;
    if (settings?.facingMode === 'user') return false;
  
    // Fallback for mobile browsers that omit facingMode in getSettings()
    const label = (track.label || '').toLowerCase();
    return /\b(back|rear|environment)\b/.test(label);
  }
  
  export function isScreenShareSupported(): boolean {
    if (typeof navigator === 'undefined') return false;
    if (typeof navigator.mediaDevices?.getDisplayMedia !== 'function') return false;
  
    // Some mobile WebViews expose getDisplayMedia as a stub that always rejects
    const isMobileUa = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    return !isMobileUa;
  }