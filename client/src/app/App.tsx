import { RouterProvider } from 'react-router-dom';
import { MediaSettingsProvider } from '../context/MediaSettingsContext';
import { router } from './router';

export function App() {
  return (
    <MediaSettingsProvider>
      <RouterProvider router={router} />
    </MediaSettingsProvider>
  );
}