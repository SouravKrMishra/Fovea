import { createBrowserRouter, Navigate } from 'react-router-dom';
import { HomePage } from '../features/home/HomePage';
import { PrepRoomPage } from '../features/prep-room/PrepRoomPage';
import { ConferenceRoomPage } from '../features/conference-room/ConferenceRoomPage';

export const router = createBrowserRouter([
  { path: '/', element: <HomePage /> },
  { path: '/prep/:roomCode', element: <PrepRoomPage /> },
  { path: '/room/:roomCode', element: <ConferenceRoomPage /> },
  { path: '*', element: <Navigate to="/" replace /> },
],{
  basename: '/fovea/',
});