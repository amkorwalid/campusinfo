import 'reflect-metadata';
import path from 'node:path';
import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { config as chargerEnv } from 'dotenv';
import { configurerApp } from './app.ts';
import { AppModule } from './app.module.ts';
import { CONFIG, type Config } from './config/config.ts';

// .env à la racine du monorepo (src/ et dist/ sont au même niveau).
chargerEnv({ path: path.resolve(import.meta.dirname, '../../../.env'), quiet: true });

const app = await NestFactory.create(AppModule);
const config = app.get<Config>(CONFIG);
configurerApp(app, config);
await app.listen(config.API_PORT);
new Logger('Api').log(`API prête sur http://localhost:${config.API_PORT}/api`);
