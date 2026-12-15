export interface RoomRecord {
    code: string;
    createdAt: number;
    maxParticipants: number;
  }
  
  export interface CreateRoomResponse {
    roomCode: string;
    maxParticipants: number;
  }
  
  export interface RoomExistsResponse {
    exists: true;
    roomCode: string;
    maxParticipants: number;
  }
  
  export interface TokenRequestBody {
    displayName?: string;
  }
  
  export interface TokenResponse {
    token: string;
    livekitUrl: string;
    roomCode: string;
    participantId: string;
    displayName: string;
  }