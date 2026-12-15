import { Router } from 'express';
import {
  createRoomHandler,
  createRoomTokenHandler,
  getRoomHandler,
} from '../controllers/room.controller';

const roomRouter = Router();

roomRouter.post('/', createRoomHandler);
roomRouter.get('/:roomCode', getRoomHandler);
roomRouter.post('/:roomCode/token', createRoomTokenHandler);

export default roomRouter;