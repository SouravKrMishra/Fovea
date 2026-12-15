export interface CreateRoomResponse {
  roomCode: string;
  maxParticipants: number;
}

export interface RoomExistsResponse {
  exists: true;
  roomCode: string;
  maxParticipants: number;
}

export interface TokenResponse {
  token: string;
  livekitUrl: string;
  roomCode: string;
  participantId: string;
  displayName: string;
}

export interface MediaSettings {
  displayName: string;
  camEnabled: boolean;
  micEnabled: boolean;
  videoDeviceId: string;
  audioInputDeviceId: string;
  audioOutputDeviceId: string;
}