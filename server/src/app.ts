import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth.routes';
import abilitiesRoutes from './routes/abilities.routes';
import heroesRoutes from './routes/heroes.routes';
import missionsRoutes from './routes/missions.routes';
import assignmentsRoutes from './routes/assignments.routes';
import dashboardRoutes from './routes/dashboard.routes';
import notificationsRoutes from './routes/notifications.routes';
import adminRoutes from './routes/admin.routes';

const app = express();

app.use(
  cors({
    origin: process.env.CLIENT_URL || 'http://localhost:5173',
    credentials: true,
  })
);
app.use(express.json());

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'Baxter Building: Fantastic Force API' });
});

app.use('/api/auth', authRoutes);
app.use('/api/abilities', abilitiesRoutes);
app.use('/api/heroes', heroesRoutes);
app.use('/api/missions', missionsRoutes);
app.use('/api/assignments', assignmentsRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/notifications', notificationsRoutes);
app.use('/api/admin', adminRoutes);

app.use((_req, res) => {
  res.status(404).json({ error: 'API endpoint not found.' });
});

export default app;
