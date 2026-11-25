import { Module } from '@nestjs/common';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { MongooseModule } from '@nestjs/mongoose';
import { PacienteModule } from './paciente/paciente.module.js';
import { MedicoModule } from './medico/medico.module.js';
import { ConsultaModule } from './consulta/consulta.module.js';

@Module({
  imports: [
    MongooseModule.forRoot(
      process.env.MONGODB_URI ?? 'mongodb://127.0.0.1:27017/clinica',
    ),
    PacienteModule,
    MedicoModule,
    ConsultaModule,
  ],
  controllers: [AppController],
  providers: [AppService],
})
export class AppModule {}
