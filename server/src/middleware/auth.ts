import { Request, Response, NextFunction } from 'express';
import { sessionQueries } from '../database/db';

export function requireStudentAuth(req: Request, res: Response, next: NextFunction) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  const userId = parseInt(req.params.id);
  const session = token ? (sessionQueries.get.get(token) as { token: string; user_id: number } | undefined) : undefined;

  if (!session || session.user_id !== userId) {
    return res.status(401).json({ error: 'Please enter the PIN again' });
  }

  next();
}
