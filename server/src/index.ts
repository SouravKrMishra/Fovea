import { env, hasLiveKitConfig } from './config/env';
import app from './app';

app.listen(env.PORT, () => {
  console.log(`Server running on http://localhost:${env.PORT}`);

  if (!hasLiveKitConfig()) {
    console.warn(
      'Warning: LiveKit credentials are not set in server/.env. Room creation works, but token minting will fail until configured.',
    );
  }
});