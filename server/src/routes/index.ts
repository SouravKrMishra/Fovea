import { Router } from 'express';
import roomRouter from './room.routes';

const apiRouter = Router();

apiRouter.get('/health', (_req, res) => {
  res.json({ ok: true });
});

apiRouter.use('/rooms', roomRouter);

export default apiRouter;