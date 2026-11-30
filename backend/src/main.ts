import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  const origenesEnv = (process.env.FRONTEND_URL ?? '')
    .split(',')
    .map(o => o.trim().replace(/^["']|["']$/g, '').replace(/\/+$/, ''))
    .filter(o => !!o);

  const origenes = [...new Set([
    'http://localhost:4200',
    'https://crearte-proyecto-g4tu.vercel.app',
    ...origenesEnv,
  ])];

  Logger.log(`CORS habilitado para: ${origenes.join(', ')}`, 'Bootstrap');

  app.enableCors({
    origin: origenes,
    methods: 'GET,HEAD,PUT,PATCH,POST,DELETE',
    credentials: true,
  });

  await app.listen(process.env.PORT ?? 3000);
}
bootstrap();
